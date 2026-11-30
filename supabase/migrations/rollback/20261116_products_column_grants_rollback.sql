-- Rollback for 20261116_products_column_grants.sql
-- NOT APPLIED - review before running.
-- WARNING: restores table-wide SELECT on public.products for anon and authenticated, which makes
-- b2b_price, supplier_cost, internal_margin and internal_notes readable with the public anon key again.
-- Use only if an essential screen breaks and fix forward as soon as possible.

grant select on public.products to anon, authenticated;
