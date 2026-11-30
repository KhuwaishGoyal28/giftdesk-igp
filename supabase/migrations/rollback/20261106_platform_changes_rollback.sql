-- Rollback for 20261106_platform_changes.sql
-- NOT APPLIED - review before running. Drops only what the migration added; no other data is touched.
-- Deleting the columns below discards any B2B prices, GST rates, promo codes, tracking links and checkout
-- billing details entered since the migration. Export them first if they matter.

-- 2. client_products back to the 20261031 definition (selling price; company-less users see 'all' products again).
create or replace view public.client_products as
select
  p.id, p.name, p.sku, p.description, p.image_url, p.price, p.moq, p.category_id, cat.name as category_name,
  p.subcategory_id, sub.name as subcategory_name, p.brand_id, b.name as brand_name, p.customization_enabled
from public.products p
left join public.categories cat on cat.id = p.category_id
left join public.subcategories sub on sub.id = p.subcategory_id
left join public.brands b on b.id = p.brand_id
where p.status = 'active'
  and p.catalogue_access <> 'none'
  and p.sales_channel in ('b2b', 'both')
  and p.price is not null and p.price > 0
  and p.image_url is not null and btrim(p.image_url) <> ''
  and p.name is not null and btrim(p.name) <> ''
  and cat.name is not null
  and (
    p.catalogue_access = 'all'
    or exists (select 1 from public.company_product_access cpa where cpa.product_id = p.id and cpa.company_id = public.client_company_id())
  );

-- 4. Promo codes
drop function if exists public.redeem_promo_code(uuid);
drop table if exists public.promo_codes;

-- Staff pricing view (depends on products.b2b_price / gst_percent)
drop view if exists public.staff_product_pricing;

-- 1, 3, 5, 6, 7. Columns
alter table public.products drop constraint if exists products_b2b_price_check, drop constraint if exists products_gst_percent_check;
alter table public.products drop column if exists b2b_price, drop column if exists gst_percent;
alter table public.org_settings drop column if exists shipping_slabs;
alter table public.storefront_checkouts
  drop column if exists unit_count, drop column if exists promo_code, drop column if exists discount_amount,
  drop column if exists promo_redeemed_at, drop column if exists taxable_amount, drop column if exists gst_amount,
  drop column if exists billing_company_name, drop column if exists billing_gstin, drop column if exists billing_address,
  drop column if exists billing_state;
alter table public.storefront_checkout_items drop column if exists gst_percent;
alter table public.invoices drop column if exists buyer_name, drop column if exists buyer_gstin, drop column if exists buyer_address, drop column if exists buyer_state;
alter table public.orders drop column if exists tracking_url, drop column if exists dispatch_notes;
alter table public.courier_partners drop column if exists tracking_url_template;

-- 8. The inserted subcategories are left in place (products may already use them).
