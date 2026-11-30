-- NOT APPLIED - review before running
-- Migration: 20261116_products_column_grants.sql
-- Topic: Hide confidential product columns from the public API roles.
--
-- Why: on the live project anon and authenticated still hold table-wide SELECT on public.products
-- (the column-level grants from 20261037 did not survive the project copy). Column-level REVOKEs
-- such as 20261114's `revoke select (b2b_price)` have no effect while a table-wide grant exists, so
-- signed-out visitors could read b2b_price, supplier_cost, internal_margin and internal_notes of every
-- public-catalogue product through products_public_catalogue_select.
--
-- Fix: withdraw table-wide SELECT and grant SELECT on an explicit list of every column EXCEPT
--   b2b_price, supplier_cost, internal_margin, internal_notes.
-- Staff read those through SECURITY DEFINER readers that check the caller:
--   b2b_price / gst_percent -> public.staff_product_pricing (20261106 / 20261114)
--   supplier_cost / internal_margin / internal_notes -> public.product_cost_summary() (20261037)
-- Linked corporate clients read the B2B price as client_products.price (security-definer view).
-- INSERT / UPDATE / DELETE privileges are unchanged; service_role keeps full access.
--
-- Apply AFTER 20261106_platform_changes.sql (which adds b2b_price and gst_percent).
-- IMPORTANT: `select *` on public.products now fails for API users. If a column is added to products
-- later, grant it explicitly here-style (or it will be unreadable to anon/authenticated).
-- Idempotent.

revoke select on public.products from anon, authenticated;

grant select (
  id, name, brand_id, category_id, subcategory_id, description, price, moq, hsn_code, supplier_id,
  image_url, status, created_at, updated_at, visibility, sku, catalogue_access, customization_enabled,
  customization_fields, mrp, price_updated_at, sales_channel, gst_percent
) on public.products to anon, authenticated;

-- Make sure no withheld column is still readable (e.g. via an older explicit column grant).
revoke select (b2b_price, supplier_cost, internal_margin, internal_notes) on public.products from anon, authenticated;

do $chk$
declare
  v_col text;
begin
  foreach v_col in array array['b2b_price', 'supplier_cost', 'internal_margin', 'internal_notes'] loop
    if has_column_privilege('anon', 'public.products', v_col, 'select')
       or has_column_privilege('authenticated', 'public.products', v_col, 'select') then
      raise exception 'products.% is still readable by anon/authenticated', v_col;
    end if;
  end loop;
end
$chk$;

-- Verification:
-- select column_name, grantee from information_schema.column_privileges
--  where table_schema = 'public' and table_name = 'products' and grantee in ('anon', 'authenticated')
--    and column_name in ('b2b_price', 'supplier_cost', 'internal_margin', 'internal_notes');   -- expect NO rows
-- With the anon key: GET /rest/v1/products?select=id,name,price   -> works (public catalogue rows)
--                    GET /rest/v1/products?select=b2b_price       -> permission denied
