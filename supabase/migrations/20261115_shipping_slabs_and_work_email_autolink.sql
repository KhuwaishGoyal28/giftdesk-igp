-- NOT APPLIED - review before running
-- Migration: 20261115_shipping_slabs_and_work_email_autolink.sql
-- Topic:
--   1. If 20261106 already applied the old shipping-slab default (₹80 for 1–3 units),
--      update rows still on that default to ₹80 for 1, ₹120 for 2–10, ₹150 for 11+.
--      Customised slabs are left alone. No-op if the column does not exist yet.
--   2. Auto-link existing client profiles with no company when their CONFIRMED
--      email domain matches exactly one company's allowed domain, and that domain
--      is not a personal mailbox (gmail, yahoo, outlook, hotmail, icloud, rediffmail, …).
--      Otherwise they stay unlinked (access pending). Does not invent companies.
-- Keep the personal-domain list in sync with src/lib/companies/email-domains.ts.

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
    set shipping_slabs = '[{"max_units":1,"charge":80},{"max_units":10,"charge":120},{"max_units":null,"charge":150}]'::jsonb
    where shipping_slabs = '[{"max_units":3,"charge":80},{"max_units":10,"charge":120},{"max_units":null,"charge":150}]'::jsonb;
  end if;
end
$fn$;

-- Personal / consumer mailbox domains (and their subdomains) never auto-join a company.
create or replace function public.is_personal_email_domain(p_domain text)
returns boolean
language sql
immutable
as $is$
  select exists (
    select 1
    from unnest(array[
      'gmail.com','googlemail.com',
      'yahoo.com','yahoo.co.in','yahoo.co.uk','yahoo.in','ymail.com','rocketmail.com',
      'outlook.com','outlook.in','hotmail.com','hotmail.co.uk','live.com','live.in','msn.com',
      'icloud.com','me.com','mac.com',
      'rediffmail.com','rediff.com',
      'aol.com','proton.me','protonmail.com','mail.com','gmx.com','gmx.net'
    ]::text[]) as personal
    where lower(coalesce(p_domain, '')) = personal
       or lower(coalesce(p_domain, '')) like '%.' || personal
  );
$is$;

revoke all on function public.is_personal_email_domain(text) from public, anon;
grant execute on function public.is_personal_email_domain(text) to authenticated, service_role;

-- Link only confirmed work-email clients to the single matching company.
update public.profiles p
set company_id = matched.company_id
from (
  select
    u.id as user_id,
    (array_agg(c.id order by c.id))[1] as company_id  -- min() has no uuid overload before Postgres 18
  from auth.users u
  join public.profiles pr on pr.id = u.id
  join public.companies c
    on c.allowed_email_domains @> array[lower(split_part(u.email, '@', 2))]
   and coalesce(c.company_type, '') is distinct from 'individual'
  where pr.company_id is null
    and pr.role in ('client_user', 'client_admin')
    and pr.is_active is true
    and u.email is not null
    and split_part(u.email, '@', 2) <> ''
    and u.email_confirmed_at is not null
    and not public.is_personal_email_domain(split_part(u.email, '@', 2))
  group by u.id
  having count(distinct c.id) = 1
) as matched
where p.id = matched.user_id
  and p.company_id is null;
