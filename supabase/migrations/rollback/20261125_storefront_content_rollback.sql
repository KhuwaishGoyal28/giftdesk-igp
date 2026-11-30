-- Rollback for 20261125_storefront_content.sql (drops the edited storefront copy; the site falls back to its placeholders).
alter table public.org_settings drop column if exists storefront_content;
