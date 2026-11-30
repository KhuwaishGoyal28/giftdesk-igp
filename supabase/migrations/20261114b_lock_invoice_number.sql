-- NOT APPLIED - review before running
-- Migration: 20261114b_lock_invoice_number.sql
-- Topic: Stop anonymous and ordinary signed-in roles from executing document-number RPCs.
-- next_invoice_number was callable with the public anon key on live, which advances the
-- invoice counter. This does not reset or change the counter.
-- Apply after 20261103_gst_quote_maths.sql when that migration's grants are already in
-- effect (or even if they were never applied). Idempotent.

-- Checkout and CRM allocate numbers through the service-role key after a staff permission
-- check, so execute is granted only to service_role.

do $fn$
begin
  if to_regprocedure('public.next_invoice_number()') is not null then
    revoke all on function public.next_invoice_number() from public, anon, authenticated;
    grant execute on function public.next_invoice_number() to service_role;
  end if;
  if to_regprocedure('public.next_order_number()') is not null then
    revoke all on function public.next_order_number() from public, anon, authenticated;
    grant execute on function public.next_order_number() to service_role;
  end if;
  if to_regprocedure('public.next_quotation_number()') is not null then
    revoke all on function public.next_quotation_number() from public, anon, authenticated;
    grant execute on function public.next_quotation_number() to service_role;
  end if;
end
$fn$;
