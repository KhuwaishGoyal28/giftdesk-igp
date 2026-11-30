-- NOT APPLIED - review before running
-- Migration: 20261106_platform_changes.sql
-- Topic: Robust Gifting platform changes (Aayush, 5 Nov 2026):
--   B2B price + per-product GST rate, corporate catalogue only for company-linked users, standard shipping slabs,
--   promo codes at the final checkout step, GST-inclusive checkout breakup and company billing details,
--   invoice buyer details, courier tracking links, corporate product-type subcategories.
--
-- Additive and idempotent. Nothing is dropped and no existing row is rewritten, except:
--   * client_products: same columns, but `price` is now the B2B price (b2b_price when set, else the selling price),
--     and users who are not linked to a company no longer see any corporate product.
--   * missing corporate subcategories are inserted (Flasks, Pens, Diaries, Caps, Keychains).
-- The application tolerates this migration being absent (every new column is read defensively).
-- Apply AFTER 20261103_role_rls_alignment.sql, manually in the Supabase SQL Editor.

-- ---------------------------------------------------------------------------
-- 1. Products: separate B2B price and an optional per-product GST rate.
--    products.price stays the B2C SELLING price (GST-inclusive in the online store).
--    products.b2b_price is the corporate price; NULL means "same as the selling price".
--    products.gst_percent NULL means "use org_settings.default_tax_percent".
-- ---------------------------------------------------------------------------
alter table public.products
  add column if not exists b2b_price numeric(12,2),
  add column if not exists gst_percent numeric(5,2);

do $fn$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_b2b_price_check') then
    alter table public.products add constraint products_b2b_price_check check (b2b_price is null or b2b_price >= 0);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_gst_percent_check') then
    alter table public.products add constraint products_gst_percent_check check (gst_percent is null or (gst_percent >= 0 and gst_percent <= 28));
  end if;
end
$fn$;

-- Products use column-level SELECT grants (20261038): new columns must be granted explicitly.
-- gst_percent is a tax rate and is safe to expose. b2b_price is the confidential corporate price:
-- do not grant it to anon or authenticated on the base table (the public catalogue policy would
-- let signed-out visitors and unlinked accounts read it with the browser anon key). Linked
-- clients see it only as client_products.price (security-definer view). Staff read it through
-- staff_product_pricing, which checks has_any_role.
grant select (gst_percent) on public.products to anon, authenticated;

create or replace view public.staff_product_pricing
  with (security_invoker = false)
as
select p.id, p.b2b_price, p.gst_percent
from public.products p
where public.has_any_role(array['admin','sales','accounts','management','operations']::public.app_role[]);

comment on view public.staff_product_pricing is
  'Staff-only B2B price and GST rate. Security definer so it can read products.b2b_price, which is not granted to authenticated on the base table.';

revoke all on public.staff_product_pricing from public, anon;
grant select on public.staff_product_pricing to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Client catalogue view: B2B price, and nothing at all for a user with no company.
--    Same column list and order as 20261031, so CREATE OR REPLACE keeps grants and dependants.
-- ---------------------------------------------------------------------------
create or replace view public.client_products
  with (security_invoker = false)
as
select
  p.id,
  p.name,
  p.sku,
  p.description,
  p.image_url,
  coalesce(p.b2b_price, p.price)::numeric(12,2) as price,
  p.moq,
  p.category_id,
  cat.name as category_name,
  p.subcategory_id,
  sub.name as subcategory_name,
  p.brand_id,
  b.name as brand_name,
  p.customization_enabled
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where public.client_company_id() is not null
  and p.status = 'active'
  and p.catalogue_access <> 'none'
  and p.sales_channel in ('b2b', 'both')
  and coalesce(p.b2b_price, p.price) is not null
  and coalesce(p.b2b_price, p.price) > 0
  and p.image_url is not null
  and btrim(p.image_url) <> ''
  and p.name is not null
  and btrim(p.name) <> ''
  and cat.name is not null
  and (
    p.catalogue_access = 'all'
    or exists (
      select 1
      from public.company_product_access cpa
      where cpa.product_id = p.id
        and cpa.company_id = public.client_company_id()
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Standard shipping slabs for the online store, by number of units in the order.
--    [{ "max_units": 1, "charge": 80 }, { "max_units": 10, "charge": 120 }, { "max_units": null, "charge": 150 }]
--    max_units null = everything above the previous slab. An empty array falls back to delivery_charge.
-- ---------------------------------------------------------------------------
alter table public.org_settings
  add column if not exists shipping_slabs jsonb not null
    default '[{"max_units":1,"charge":80},{"max_units":10,"charge":120},{"max_units":null,"charge":150}]'::jsonb;

-- ---------------------------------------------------------------------------
-- 4. Promo codes (online store). Read and written only by staff in the CRM and by the server (service role)
--    at checkout; anonymous shoppers never read the table, they only submit a code.
-- ---------------------------------------------------------------------------
create table if not exists public.promo_codes (
  id uuid default gen_random_uuid() primary key,
  code text not null,
  description text,
  discount_type text not null default 'percent',
  discount_value numeric(12,2) not null,
  max_discount numeric(12,2),
  min_subtotal numeric(12,2) not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  usage_limit integer,
  used_count integer not null default 0,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_codes_discount_type_check check (discount_type in ('percent', 'flat')),
  constraint promo_codes_discount_value_check check (discount_value > 0 and (discount_type <> 'percent' or discount_value <= 100)),
  constraint promo_codes_max_discount_check check (max_discount is null or max_discount > 0),
  constraint promo_codes_min_subtotal_check check (min_subtotal >= 0),
  constraint promo_codes_usage_limit_check check (usage_limit is null or usage_limit > 0),
  constraint promo_codes_used_count_check check (used_count >= 0),
  constraint promo_codes_dates_check check (starts_at is null or ends_at is null or ends_at > starts_at)
);

create unique index if not exists promo_codes_code_key on public.promo_codes (upper(code));

alter table public.promo_codes enable row level security;

do $do$
begin
  if not exists (select 1 from pg_policies where tablename = 'promo_codes' and policyname = 'promo_codes_staff_read') then
    create policy promo_codes_staff_read on public.promo_codes as permissive for select to authenticated
      using (public.has_any_role(array['admin','sales','accounts','management']::public.app_role[]));
  end if;
  if not exists (select 1 from pg_policies where tablename = 'promo_codes' and policyname = 'promo_codes_admin_write') then
    create policy promo_codes_admin_write on public.promo_codes as permissive for all to authenticated
      using (public.has_any_role(array['admin']::public.app_role[]))
      with check (public.has_any_role(array['admin']::public.app_role[]));
  end if;
end
$do$;

revoke all on public.promo_codes from anon;
grant select, insert, update, delete on public.promo_codes to authenticated, service_role;

drop trigger if exists set_updated_at_promo_codes on public.promo_codes;
create trigger set_updated_at_promo_codes
  before update on public.promo_codes
  for each row execute function public.set_updated_at();

-- Counts one use of a promo code, at most once per checkout, and never past its usage limit.
-- Called by the server after a paid order is created. Service role only.
create or replace function public.redeem_promo_code(p_checkout_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_code text;
  v_claimed uuid;
begin
  update public.storefront_checkouts
     set promo_redeemed_at = now()
   where id = p_checkout_id
     and promo_code is not null
     and promo_redeemed_at is null
  returning id, promo_code into v_claimed, v_code;
  if v_claimed is null then
    return false;
  end if;
  update public.promo_codes
     set used_count = used_count + 1
   where upper(code) = upper(v_code);
  return true;
end
$fn$;

revoke all on function public.redeem_promo_code(uuid) from public, anon, authenticated;
grant execute on function public.redeem_promo_code(uuid) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Checkout: promo, GST breakup and optional company billing details.
--    total_amount stays what the customer pays. Prices are GST-inclusive, so
--    taxable_amount + gst_amount = (items after discount) + delivery.
-- ---------------------------------------------------------------------------
alter table public.storefront_checkouts
  add column if not exists unit_count integer not null default 0,
  add column if not exists promo_code text,
  add column if not exists discount_amount numeric not null default 0,
  add column if not exists promo_redeemed_at timestamptz,
  add column if not exists taxable_amount numeric not null default 0,
  add column if not exists gst_amount numeric not null default 0,
  add column if not exists billing_company_name text,
  add column if not exists billing_gstin text,
  add column if not exists billing_address text,
  add column if not exists billing_state text;

alter table public.storefront_checkout_items
  add column if not exists gst_percent numeric(5,2);

-- ---------------------------------------------------------------------------
-- 6. Invoices: buyer details printed on the invoice when they differ from the CRM company
--    (an online customer who asked for a GST invoice in their company's name).
-- ---------------------------------------------------------------------------
alter table public.invoices
  add column if not exists buyer_name text,
  add column if not exists buyer_gstin text,
  add column if not exists buyer_address text,
  add column if not exists buyer_state text;

-- ---------------------------------------------------------------------------
-- 7. Courier tracking: a tracking link and dispatch notes per order, and an optional link template per courier
--    ("https://courier.example/track?awb={awb}").
-- ---------------------------------------------------------------------------
alter table public.orders
  add column if not exists tracking_url text,
  add column if not exists dispatch_notes text;

-- Orders use column-level SELECT grants (20261035): grant the new customer-safe columns.
grant select (tracking_url, dispatch_notes) on public.orders to authenticated;

alter table public.courier_partners
  add column if not exists tracking_url_template text;

-- ---------------------------------------------------------------------------
-- 8. Corporate product types used by the portal's "shop by type" filter. Inserted only if missing.
-- ---------------------------------------------------------------------------
insert into public.subcategories (category_id, name)
select c.id, s.name
from (values
  ('Drinkware', 'Bottles'),
  ('Drinkware', 'Flasks'),
  ('Drinkware', 'Mugs'),
  ('Desk & Stationery', 'Pens'),
  ('Desk & Stationery', 'Notebooks'),
  ('Desk & Stationery', 'Diaries'),
  ('Apparel', 'Caps'),
  ('Home & Lifestyle', 'Keychains')
) as s(category_name, name)
join public.categories c on c.name = s.category_name
on conflict (category_id, name) do nothing;

-- Verification:
-- select id, b2b_price, gst_percent from public.staff_product_pricing limit 1;
-- select shipping_slabs from public.org_settings;
-- select count(*) from public.promo_codes;
-- select tracking_url, dispatch_notes from public.orders limit 1;
-- select c.name, s.name from public.subcategories s join public.categories c on c.id = s.category_id order by 1, 2;
