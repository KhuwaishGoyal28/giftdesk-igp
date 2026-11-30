-- NOT APPLIED - review before running
-- Migration: 20261103_gst_quote_maths.sql
-- Topic: P0 GST and Quotation maths, Quote->Order parity, Invoice GST split & numbering, Auto-overdue

-- 1. Org settings: seller_state
alter table public.org_settings
  add column if not exists seller_state text;
-- TODO(client): set org_settings.seller_state to the registered seller state (no default is invented here).

-- 2. Quotation items: taxable amount
alter table public.quotation_items
  add column if not exists taxable numeric(14,2) default 0 not null;

-- 3. Order items: discount_percent, tax_percent, taxable
alter table public.order_items
  add column if not exists discount_percent numeric(5,2) default 0 not null,
  add column if not exists tax_percent numeric(5,2) default 18 not null,
  add column if not exists taxable numeric(14,2) default 0 not null;

grant select (discount_percent, tax_percent, taxable) on public.order_items to authenticated;

-- 4. Invoices: GST breakdown, place of supply, overdue flag
alter table public.invoices
  add column if not exists place_of_supply_state text,
  add column if not exists seller_state text,
  add column if not exists taxable_amount numeric(14,2) default 0 not null,
  add column if not exists cgst_amount numeric(14,2) default 0 not null,
  add column if not exists sgst_amount numeric(14,2) default 0 not null,
  add column if not exists igst_amount numeric(14,2) default 0 not null,
  add column if not exists is_overdue boolean default false not null;

-- 5. Invoice items table
create table if not exists public.invoice_items (
  id uuid default gen_random_uuid() primary key,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  order_item_id uuid references public.order_items(id) on delete set null,
  description text not null,
  hsn_code text,
  qty integer not null default 1,
  unit_price numeric(12,2) not null default 0,
  discount numeric(14,2) not null default 0,
  taxable numeric(14,2) not null default 0,
  gst_percent numeric(5,2) not null default 18,
  cgst numeric(14,2) not null default 0,
  sgst numeric(14,2) not null default 0,
  igst numeric(14,2) not null default 0,
  total numeric(14,2) not null default 0,
  created_at timestamptz default now() not null
);

create index if not exists invoice_items_invoice_id_idx on public.invoice_items(invoice_id);

alter table public.invoice_items enable row level security;

do $do$
begin
  if not exists (select 1 from pg_policies where tablename = 'invoice_items' and policyname = 'invoice_items_select') then
    create policy invoice_items_select on public.invoice_items as permissive for select to authenticated
      using (public.can_finance() or public.can_management_read() or exists (
        select 1 from public.invoices i
        where i.id = invoice_items.invoice_id and public.is_client() and i.company_id = public.client_company_id()
      ));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'invoice_items' and policyname = 'invoice_items_write') then
    create policy invoice_items_write on public.invoice_items as permissive for all to authenticated
      using (public.can_finance()) with check (public.can_finance());
  end if;
end
$do$;

grant select, insert, update, delete on public.invoice_items to authenticated, service_role;

-- 6. Concurrency-safe financial-year invoice counter
create table if not exists public.invoice_counters (
  financial_year text primary key,
  last_value integer not null default 0
);

-- Only next_invoice_number() (SECURITY DEFINER) touches the counter; no direct client access.
alter table public.invoice_counters enable row level security;
revoke all on public.invoice_counters from anon, authenticated;
grant select, insert, update on public.invoice_counters to service_role;

-- 7. next_invoice_number(): INV/<FY e.g. 2026-27>/0001 resetting April 1 (Asia/Kolkata)
create or replace function public.next_invoice_number()
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_now timestamp;
  v_year integer;
  v_month integer;
  v_fy_start integer;
  v_fy text;
  v_seq integer;
begin
  v_now := timezone('Asia/Kolkata', now());
  v_year := extract(year from v_now)::integer;
  v_month := extract(month from v_now)::integer;

  if v_month >= 4 then
    v_fy_start := v_year;
  else
    v_fy_start := v_year - 1;
  end if;
  v_fy := v_fy_start::text || '-' || right((v_fy_start + 1)::text, 2);

  insert into public.invoice_counters (financial_year, last_value)
  values (v_fy, 0)
  on conflict (financial_year) do nothing;

  select last_value + 1 into v_seq
  from public.invoice_counters
  where financial_year = v_fy
  for update;

  update public.invoice_counters
  set last_value = v_seq
  where financial_year = v_fy;

  return 'INV/' || v_fy || '/' || lpad(v_seq::text, 4, '0');
end;
$fn$;

revoke all on function public.next_invoice_number() from public, anon;
grant execute on function public.next_invoice_number() to authenticated, service_role;

-- 8. recalc_quotation_totals: per-line discount, post-discount header discount, per-line GST, exact reconciliation
create or replace function public.recalc_quotation_totals(p_quotation_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_header public.quotations%rowtype;
  v_subtotal numeric(14,2) := 0;
  v_discount numeric(14,2) := 0;
  v_tax numeric(14,2) := 0;
  v_total numeric(14,2) := 0;
  r record;
  v_line_raw numeric(14,2);
  v_line_disc numeric(14,2);
  v_post_disc numeric(14,2);
  v_hdr_disc numeric(14,2);
  v_taxable numeric(14,2);
  v_tax_rate numeric(5,2);
  v_line_tax numeric(14,2);
  v_line_total numeric(14,2);
begin
  select * into v_header from public.quotations where id = p_quotation_id;
  if not found then return; end if;

  for r in
    select qi.id, qi.quantity, qi.unit_price, qi.discount_percent, qi.tax_percent
    from public.quotation_items qi
    where qi.quotation_id = p_quotation_id
    order by qi.id
  loop
    v_line_raw := round(r.quantity * r.unit_price, 2);
    v_line_disc := round(v_line_raw * coalesce(r.discount_percent, 0) / 100, 2);
    v_post_disc := v_line_raw - v_line_disc;
    v_hdr_disc := round(v_post_disc * coalesce(v_header.discount_percent, 0) / 100, 2);
    v_taxable := v_post_disc - v_hdr_disc;
    v_tax_rate := coalesce(r.tax_percent, v_header.tax_percent, 18);
    v_line_tax := round(v_taxable * v_tax_rate / 100, 2);
    v_line_total := v_taxable + v_line_tax;

    update public.quotation_items
    set taxable = v_taxable,
        line_total = v_line_total
    where id = r.id;

    v_subtotal := v_subtotal + v_line_raw;
    v_discount := v_discount + v_line_disc + v_hdr_disc;
    v_tax := v_tax + v_line_tax;
    v_total := v_total + v_line_total;
  end loop;

  update public.quotations
  set subtotal = v_subtotal,
      discount_amount = v_discount,
      tax_amount = v_tax,
      total = v_total
  where id = p_quotation_id;
end;
$fn$;

revoke all on function public.recalc_quotation_totals(uuid) from public, anon;
grant execute on function public.recalc_quotation_totals(uuid) to authenticated, service_role;

-- 9. quotation_accepted_total: recomputed total for accepted items only
create or replace function public.quotation_accepted_total(p_quotation_id uuid)
returns numeric
language plpgsql
stable
security invoker
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  r record;
  v_line_raw numeric(14,2);
  v_line_disc numeric(14,2);
  v_post_disc numeric(14,2);
  v_hdr_disc numeric(14,2);
  v_taxable numeric(14,2);
  v_tax_rate numeric(5,2);
  v_line_tax numeric(14,2);
  v_line_total numeric(14,2);
  v_total numeric(14,2) := 0;
begin
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return 0; end if;

  for r in
    select qi.quantity, qi.unit_price, qi.discount_percent, qi.tax_percent
    from public.quotation_accepted_items(p_quotation_id) qi
  loop
    v_line_raw := round(r.quantity * r.unit_price, 2);
    v_line_disc := round(v_line_raw * coalesce(r.discount_percent, 0) / 100, 2);
    v_post_disc := v_line_raw - v_line_disc;
    v_hdr_disc := round(v_post_disc * coalesce(q.discount_percent, 0) / 100, 2);
    v_taxable := v_post_disc - v_hdr_disc;
    v_tax_rate := coalesce(r.tax_percent, q.tax_percent, 18);
    v_line_tax := round(v_taxable * v_tax_rate / 100, 2);
    v_line_total := v_taxable + v_line_tax;

    v_total := v_total + v_line_total;
  end loop;

  return v_total;
end;
$fn$;

revoke all on function public.quotation_accepted_total(uuid) from public, anon;
grant execute on function public.quotation_accepted_total(uuid) to authenticated, service_role;

-- 10. convert_quotation_to_order: order_items keep discount_percent, tax_percent, taxable, line_total; order_value = sum(line_total)
create or replace function public.convert_quotation_to_order(p_quotation_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_order_id uuid;
  v_ops uuid;
  v_cost numeric := 0;
  v_item_count integer := 0;
  v_unknown_cost_lines integer := 0;
  v_value numeric := 0;
begin
  if not public.has_any_role(array['admin','sales','operations']::public.app_role[]) then
    raise exception 'Not permitted to convert quotations';
  end if;
  select * into q from public.quotations where id = p_quotation_id;
  if not found then raise exception 'Quotation not found'; end if;
  if q.status <> 'accepted' then raise exception 'Only accepted quotations can become orders'; end if;
  if exists (select 1 from public.orders where quotation_id = q.id) then
    select id into v_order_id from public.orders where quotation_id = q.id;
    return v_order_id;
  end if;

  select count(*) into v_item_count
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_item_count = 0 then
    raise exception 'Quotation has no accepted active catalogue products to convert';
  end if;

  select id into v_ops from public.departments where slug = 'operations';

  select count(*) filter (where p.supplier_cost is null or p.supplier_cost <= 0),
         coalesce(sum(p.supplier_cost * qi.quantity) filter (where p.supplier_cost > 0), 0)
    into v_unknown_cost_lines, v_cost
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';
  if v_unknown_cost_lines > 0 then v_cost := 0; end if;

  v_value := public.quotation_accepted_total(q.id);

  insert into public.orders (
    order_number, company_id, contact_id, quotation_id, requirement_id, owner_id,
    order_value, expected_delivery_date, status, current_department_id, next_action,
    product_cost, total_cost, gross_profit, campaign_id
  ) values (
    public.next_order_number(), q.company_id, q.contact_id, q.id, q.requirement_id, q.owner_id,
    v_value, current_date + 21, 'created', v_ops, 'Confirm PO and assign operations',
    v_cost, v_cost, 0, q.campaign_id
  ) returning id into v_order_id;

  insert into public.order_items (order_id, product_id, description, quantity, unit_price, discount_percent, tax_percent, taxable, line_total)
  select
    v_order_id,
    qi.product_id,
    coalesce(qi.description, p.name),
    qi.quantity,
    qi.unit_price,
    coalesce(qi.discount_percent, 0),
    coalesce(qi.tax_percent, q.tax_percent, 18),
    round(
      (round(qi.quantity * qi.unit_price, 2) - round(round(qi.quantity * qi.unit_price, 2) * coalesce(qi.discount_percent, 0) / 100, 2))
      * (1 - coalesce(q.discount_percent, 0) / 100),
      2
    ),
    round(
      (round(qi.quantity * qi.unit_price, 2) - round(round(qi.quantity * qi.unit_price, 2) * coalesce(qi.discount_percent, 0) / 100, 2))
      * (1 - coalesce(q.discount_percent, 0) / 100),
      2
    ) + round(
      round(
        (round(qi.quantity * qi.unit_price, 2) - round(round(qi.quantity * qi.unit_price, 2) * coalesce(qi.discount_percent, 0) / 100, 2))
        * (1 - coalesce(q.discount_percent, 0) / 100),
        2
      ) * coalesce(qi.tax_percent, q.tax_percent, 18) / 100,
      2
    )
  from public.quotation_accepted_items(q.id) qi
  join public.products p on p.id = qi.product_id
  where p.status = 'active' and coalesce(p.catalogue_access, 'all') <> 'none';

  insert into public.order_assignments (order_id, department_id, assigned_by, note)
  values (v_order_id, v_ops, auth.uid(), 'Order received from accepted quotation');
  insert into public.tasks (title, order_id, department_id, created_by, due_at, description)
  values ('Confirm order and assign operations', v_order_id, v_ops, auth.uid(), current_date + 1, 'New order from quotation');

  if q.requirement_id is not null then
    update public.requirements set status = 'won' where id = q.requirement_id;
  end if;
  if q.campaign_id is not null then
    update public.campaigns set status = 'order_ready' where id = q.campaign_id;
    perform public.record_campaign_event(q.campaign_id, 'order_created', jsonb_build_object('order_id', v_order_id));
  end if;
  perform public.notify_users('internal', q.company_id, 'New order from accepted quotation', '', '/crm/orders/' || v_order_id::text);
  perform public.notify_users('client', q.company_id, 'Your order is confirmed', 'We have started fulfilment.', '/portal/orders');
  return v_order_id;
end;
$fn$;

revoke all on function public.convert_quotation_to_order(uuid) from public, anon;
grant execute on function public.convert_quotation_to_order(uuid) to authenticated, service_role;

-- 11. refresh_overdue_invoices(): marks past-due unpaid/partially_paid invoices as overdue
create or replace function public.refresh_overdue_invoices()
returns integer
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_count integer := 0;
  v_today date;
begin
  v_today := (timezone('Asia/Kolkata', now()))::date;

  with updated as (
    update public.invoices
    set status = 'overdue',
        is_overdue = true,
        updated_at = now()
    where status in ('unpaid', 'partially_paid')
      and due_date < v_today
    returning id
  )
  select count(*) into v_count from updated;

  update public.invoices
  set is_overdue = false
  where status = 'paid' and is_overdue = true;

  return v_count;
end;
$fn$;

revoke all on function public.refresh_overdue_invoices() from public, anon;
grant execute on function public.refresh_overdue_invoices() to authenticated, service_role;

-- 12. refresh_invoice_status(uuid): updates status and overdue flag, runs refresh_overdue_invoices
create or replace function public.refresh_invoice_status(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_amount numeric(14,2);
  v_paid numeric(14,2);
  v_due date;
  v_status public.invoice_status;
  v_is_overdue boolean := false;
  v_today date;
begin
  perform public.refresh_overdue_invoices();

  v_today := (timezone('Asia/Kolkata', now()))::date;
  select amount, due_date into v_amount, v_due from public.invoices where id = p_invoice_id;
  if not found then return; end if;

  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = p_invoice_id;

  if v_paid >= v_amount then
    v_status := 'paid';
    v_is_overdue := false;
  elsif v_due < v_today then
    v_status := 'overdue';
    v_is_overdue := true;
  elsif v_paid > 0 then
    v_status := 'partially_paid';
    v_is_overdue := false;
  else
    v_status := 'unpaid';
    v_is_overdue := false;
  end if;

  update public.invoices
  set status = v_status,
      is_overdue = v_is_overdue,
      updated_at = now()
  where id = p_invoice_id;
end;
$fn$;

revoke all on function public.refresh_invoice_status(uuid) from public, anon;
grant execute on function public.refresh_invoice_status(uuid) to authenticated, service_role;
