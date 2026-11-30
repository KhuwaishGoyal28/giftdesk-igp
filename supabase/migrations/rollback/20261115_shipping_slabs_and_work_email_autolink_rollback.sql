-- Rollback for 20261115_shipping_slabs_and_work_email_autolink.sql
-- NOT APPLIED - review before running.
-- Restores the previous default shipping slabs only on rows still using the new default
-- (customised slabs are left alone). Does not unlink profiles that were auto-linked
-- (that would drop a company assignment that may already be in use).
-- Drops is_personal_email_domain.

do $fn$
begin
  if exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'org_settings'
      and column_name = 'shipping_slabs'
  ) then
    update public.org_settings
    set shipping_slabs = '[{"max_units":3,"charge":80},{"max_units":10,"charge":120},{"max_units":null,"charge":150}]'::jsonb
    where shipping_slabs = '[{"max_units":1,"charge":80},{"max_units":10,"charge":120},{"max_units":null,"charge":150}]'::jsonb;
  end if;
end
$fn$;

drop function if exists public.is_personal_email_domain(text);
