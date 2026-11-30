-- Rollback for 20261114_protect_b2b_price.sql
-- NOT APPLIED - review before running.
-- Drops the staff pricing view only. Does not re-grant products.b2b_price to anon or
-- authenticated (that grant was the leak this migration closed). Leave the revoke in place.
-- Recreate staff_product_pricing from 20261114_protect_b2b_price.sql if staff forms need it again.

drop view if exists public.staff_product_pricing;
