-- Product sizes, a default colour per product, and the chosen size on cart/checkout/order/requirement lines.
-- Purely additive: no column, table or row is removed. Safe to run more than once.

-- 1. Sizes offered for a product, in display order (e.g. {XS,S,M,L,XL} or {6,7,8,9}). Empty = no size choice.
alter table public.products add column if not exists sizes text[] not null default '{}';
grant select (sizes) on public.products to anon, authenticated;

-- Carry over sizes typed in the old single "Size" box (saved on every variant row, e.g. "S, M, L"), so nothing
-- an admin already entered is lost. Only products that have no sizes yet are touched.
update public.products p
set sizes = s.sizes
from (
  select v.product_id, array_agg(distinct btrim(part) order by btrim(part)) as sizes
  from public.product_variants v
  cross join lateral regexp_split_to_table(v.size, '\s*[,/|;]\s*') as part
  where v.size is not null and btrim(v.size) <> '' and btrim(part) <> ''
  group by v.product_id
) s
where s.product_id = p.id and p.sizes = '{}';

-- 2. The colour a product page opens on. At most one per product.
alter table public.product_variants add column if not exists is_default boolean not null default false;
create unique index if not exists product_variants_one_default_per_product
  on public.product_variants (product_id) where is_default;

-- 3a. Photos saved against a size-only variant row (no colour; e.g. imports that created a variant just to hold
--     "A5") are the product's own photos: no colour picker can ever show them. Move them to the product gallery.
update public.product_images i
set variant_id = null
from public.product_variants v
where v.id = i.variant_id and (v.colour is null or btrim(v.colour) = '');

-- 3. At most one primary photo per gallery: one for the product's own photos (variant_id null) and one per colour.
--    Existing duplicates are cleared first, keeping the earliest-ordered photo of each gallery as primary.
with ranked as (
  select id, row_number() over (partition by product_id, variant_id order by sort_order, created_at) as rn
  from public.product_images
  where is_primary
)
update public.product_images i set is_primary = false from ranked r where r.id = i.id and r.rn > 1;
create unique index if not exists product_images_one_primary_shared
  on public.product_images (product_id) where is_primary and variant_id is null;
create unique index if not exists product_images_one_primary_per_colour
  on public.product_images (variant_id) where is_primary and variant_id is not null;

-- 4. The size the customer chose, next to the colour (variant_id) already stored on these lines.
alter table public.storefront_checkout_items add column if not exists size text;
alter table public.order_items add column if not exists size text;

-- 5. Portal (signed-in corporate clients): sizes and default colour through the existing definer views.
--    client_products is re-created exactly as in 20261114_protect_b2b_price.sql with `sizes` appended at the end.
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
  p.customization_enabled,
  p.sizes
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

create or replace view public.client_product_variants as
select v.id, v.product_id, v.colour, v.display_name, v.sort_order, v.extra_price, v.sku, v.is_default
from public.product_variants v
join public.products p on p.id = v.product_id
where v.status = 'active'
  and p.status = 'active'::product_status
  and p.catalogue_access <> 'none'::text
  and (
    p.catalogue_access = 'all'::text
    or exists (
      select 1 from public.company_product_access cpa
      where cpa.product_id = p.id and cpa.company_id = client_company_id()
    )
  );

grant select on public.client_products to authenticated;
grant select on public.client_product_variants to anon, authenticated;

-- 6. Corporate portal shortlist and sample requests: the size chosen next to the colour (variant_id).
alter table public.company_product_interests add column if not exists size text;
alter table public.sample_requests add column if not exists size text;
