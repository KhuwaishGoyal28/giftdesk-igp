-- Rollback for 20261103_gst_quote_maths.sql
-- NOT APPLIED - review before running

-- 1. Restore previous next_invoice_number
create or replace function public.next_invoice_number()
returns text
language sql
as $function$ select 'INV-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.invoice_seq')::text, 4, '0'); $function$;

-- 2. Restore previous recalc_quotation_totals
create or replace function public.recalc_quotation_totals(p_quotation_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_subtotal numeric(14,2); v_discount numeric(14,2); v_tax numeric(14,2); v_header public.quotations%rowtype;
begin
  select * into v_header from public.quotations where id = p_quotation_id;
  select coalesce(sum(quantity * unit_price), 0) into v_subtotal from public.quotation_items where quotation_id = p_quotation_id;
  v_discount := round(v_subtotal * v_header.discount_percent / 100, 2);
  v_tax := round((v_subtotal - v_discount) * v_header.tax_percent / 100, 2);
  update public.quotations set subtotal = v_subtotal, discount_amount = v_discount, tax_amount = v_tax, total = v_subtotal - v_discount + v_tax where id = p_quotation_id;
  update public.quotation_items set line_total = round(quantity * unit_price * (1 - discount_percent/100) * (1 + tax_percent/100), 2) where quotation_id = p_quotation_id;
end;
$function$;

-- 3. Restore previous quotation_accepted_total
create or replace function public.quotation_accepted_total(p_quotation_id uuid)
returns numeric
language plpgsql
stable
security invoker
set search_path = public
as $fn$
declare
  q public.quotations%rowtype;
  v_sub numeric(14,2);
  v_disc numeric(14,2);
  v_tax numeric(14,2);
begin
  select * into q from public.quotations where id = p_quotation_id;
  if not found then return 0; end if;
  select coalesce(sum(quantity * unit_price), 0) into v_sub from public.quotation_accepted_items(p_quotation_id);
  v_disc := round(v_sub * q.discount_percent / 100, 2);
  v_tax := round((v_sub - v_disc) * q.tax_percent / 100, 2);
  return v_sub - v_disc + v_tax;
end;
$fn$;

-- 4. Restore previous convert_quotation_to_order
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

  insert into public.order_items (order_id, product_id, description, quantity, unit_price, line_total)
  select v_order_id, qi.product_id, coalesce(qi.description, p.name), qi.quantity, qi.unit_price, round(qi.quantity * qi.unit_price, 2)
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

-- 5. Restore previous refresh_invoice_status
create or replace function public.refresh_invoice_status(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare v_amount numeric(14,2); v_paid numeric(14,2); v_due date; v_status public.invoice_status;
begin
  select amount, due_date into v_amount, v_due from public.invoices where id = p_invoice_id;
  select coalesce(sum(amount), 0) into v_paid from public.payments where invoice_id = p_invoice_id;
  if v_paid >= v_amount then v_status := 'paid';
  elsif v_paid > 0 then v_status := 'partially_paid';
  elsif v_due < current_date then v_status := 'overdue';
  else v_status := 'unpaid'; end if;
  update public.invoices set status = v_status where id = p_invoice_id;
end;
$function$;

-- 6. Drop refresh_overdue_invoices function
drop function if exists public.refresh_overdue_invoices();

-- 7. Drop invoice_items and invoice_counters
drop table if exists public.invoice_items cascade;
drop table if exists public.invoice_counters cascade;

-- 8. Drop added columns
alter table public.invoices
  drop column if exists place_of_supply_state,
  drop column if exists seller_state,
  drop column if exists taxable_amount,
  drop column if exists cgst_amount,
  drop column if exists sgst_amount,
  drop column if exists igst_amount,
  drop column if exists is_overdue;

alter table public.order_items
  drop column if exists discount_percent,
  drop column if exists tax_percent,
  drop column if exists taxable;

alter table public.quotation_items
  drop column if exists taxable;

alter table public.org_settings
  drop column if exists seller_state;

-- Restore live function privileges (as of 2026-11-03 pre-migration check)
grant execute on function public.next_invoice_number() to public, anon, authenticated, service_role;
grant execute on function public.quotation_accepted_total(uuid) to authenticated, service_role;
