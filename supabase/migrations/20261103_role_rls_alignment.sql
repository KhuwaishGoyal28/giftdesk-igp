-- NOT APPLIED - review before running
-- Role and RLS alignment:
-- 1. Management can read payables (aligning payables_select with PayablesPage requireStaff access)
-- 2. Accounts can save order costs (aligning orders_update with saveOrderCosting and recalc_order_cost permissions)
-- 3. Clients can read storage objects for mockups shared with their company

-- 1. Payables: allow management to read payables
drop policy if exists payables_select on public.payables;
create policy payables_select on public.payables as PERMISSIVE for SELECT to authenticated using (
  (can_finance() OR can_management_read() OR is_admin())
);

-- 2. Orders: allow finance/accounts to update orders for costing
drop policy if exists orders_update on public.orders;
create policy orders_update on public.orders as PERMISSIVE for UPDATE to authenticated using (
  (can_orders_write() OR can_finance())
) with check (
  (can_orders_write() OR can_finance())
);

-- 3. Storage: allow clients to read storage objects for mockups shared with their company
drop policy if exists mockups_storage_select on storage.objects;
create policy mockups_storage_select on storage.objects as PERMISSIVE for SELECT to authenticated using (
  (bucket_id = 'mockups'::text) AND (
    can_sales() OR can_ops() OR is_admin() OR (
      is_client() AND EXISTS (
        SELECT 1 FROM public.mockups m
        WHERE (m.storage_path = name OR m.storage_path = ('mockups/'::text || name) OR name = ('mockups/'::text || m.storage_path))
          AND m.status IN ('shared', 'approved')
          AND (
            (m.requirement_id IN (SELECT requirements.id FROM public.requirements WHERE requirements.company_id = public.client_company_id()))
            OR
            (m.order_id IN (SELECT orders.id FROM public.orders WHERE orders.company_id = public.client_company_id()))
          )
      )
    )
  )
);
