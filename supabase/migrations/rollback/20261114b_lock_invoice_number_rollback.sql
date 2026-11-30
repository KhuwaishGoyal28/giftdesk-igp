-- Rollback for 20261114b_lock_invoice_number.sql
-- NOT APPLIED - review before running.
-- Restores execute to authenticated + service_role (the 20261103 intent for next_invoice_number).
-- Does not grant execute back to anon or public.

do $fn$
begin
  if to_regprocedure('public.next_invoice_number()') is not null then
    revoke all on function public.next_invoice_number() from public, anon;
    grant execute on function public.next_invoice_number() to authenticated, service_role;
  end if;
  if to_regprocedure('public.next_order_number()') is not null then
    revoke all on function public.next_order_number() from public, anon;
    grant execute on function public.next_order_number() to authenticated, service_role;
  end if;
  if to_regprocedure('public.next_quotation_number()') is not null then
    revoke all on function public.next_quotation_number() from public, anon;
    grant execute on function public.next_quotation_number() to authenticated, service_role;
  end if;
end
$fn$;
