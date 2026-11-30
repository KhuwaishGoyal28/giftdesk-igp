-- NOT APPLIED - review before running
-- Rollback for 20261103_role_rls_alignment.sql

-- 1. Revert payables_select to finance and admin only
drop policy if exists payables_select on public.payables;
create policy payables_select on public.payables as PERMISSIVE for SELECT to authenticated using (
  (can_finance() OR is_admin())
);

-- 2. Revert orders_update to can_orders_write only
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders as PERMISSIVE for UPDATE to authenticated using (
  can_orders_write()
) with check (
  can_orders_write()
);

-- 3. Revert mockups_storage_select to staff only
drop policy if exists mockups_storage_select on storage.objects;
create policy mockups_storage_select on storage.objects as PERMISSIVE for SELECT to authenticated using (
  ((bucket_id = 'mockups'::text) AND (can_sales() OR can_ops() OR is_admin()))
);
