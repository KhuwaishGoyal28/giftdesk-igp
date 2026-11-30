-- Editable storefront copy (trust section numbers, testimonials and client logos; later the delivery line and
-- footer contacts). Additive and idempotent. Apply manually in the SQL Editor after 20261116_products_column_grants.sql.
-- Nothing is seeded: while the column is empty the site shows its built-in placeholders, each marked [EDIT].
-- RLS on org_settings is unchanged (admin-managed through CRM > Settings; the storefront reads it server-side).

alter table public.org_settings
  add column if not exists storefront_content jsonb not null default '{}'::jsonb;

-- Verification:
-- select column_name, data_type from information_schema.columns
--  where table_schema = 'public' and table_name = 'org_settings' and column_name = 'storefront_content';
