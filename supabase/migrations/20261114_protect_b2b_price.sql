-- NOT APPLIED - review before running
-- Migration: 20261114_protect_b2b_price.sql
-- Topic: Stop granting products.b2b_price to anon/authenticated (the original 20261106
--   grant let signed-out visitors and unlinked accounts read corporate prices via the
--   public catalogue policy). Staff read prices through staff_product_pricing; linked
--   clients continue to use client_products.price.
-- Idempotent. Apply after 20261106_platform_changes.sql when that migration has already
-- run with the old grant; also safe to run after a corrected 20261106.

revoke select (b2b_price) on public.products from anon, authenticated;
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

-- Keep the portal view as security definer so it can read b2b_price after the revoke.
-- Column list and filter must match 20261106_platform_changes.sql.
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


revoke all on public.client_products from anon;
grant select on public.client_products to authenticated;
