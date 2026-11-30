-- Rollback for 20261130_product_sizes_default_colour.sql. Drops the new columns and indexes (sizes, default colour and
-- chosen sizes on lines are lost) and restores the previous client_products / client_product_variants views.
drop view if exists public.client_products;
drop view if exists public.client_product_variants;
drop index if exists public.product_variants_one_default_per_product;
drop index if exists public.product_images_one_primary_shared;
drop index if exists public.product_images_one_primary_per_colour;
alter table public.product_variants drop column if exists is_default;
alter table public.storefront_checkout_items drop column if exists size;
alter table public.order_items drop column if exists size;
alter table public.company_product_interests drop column if exists size;
alter table public.sample_requests drop column if exists size;
alter table public.products drop column if exists sizes;
-- Then re-run the view definitions from 20261114_protect_b2b_price.sql (client_products) and
-- 20260919_product_images_and_variants.sql (client_product_variants), with their grants.
