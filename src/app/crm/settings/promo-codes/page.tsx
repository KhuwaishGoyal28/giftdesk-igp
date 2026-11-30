import { BackButton } from '@/components/ui/back-button'
import { requireStaff } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { asFormAction } from '@/lib/form-action'
import { formatCurrency, formatDate } from '@/lib/utils'
import { createPromoCode, setPromoCodeActive } from './actions'

type PromoRow = {
  id: string
  code: string
  description: string | null
  discount_type: string
  discount_value: number
  max_discount: number | null
  min_subtotal: number
  starts_at: string | null
  ends_at: string | null
  usage_limit: number | null
  used_count: number
  is_active: boolean
}

const input = 'w-full rounded-lg border px-3 py-2 text-xs'

export default async function PromoCodesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const profile = await requireStaff(['admin', 'sales', 'accounts', 'management'])
  const { error } = await searchParams
  const canEdit = profile.role === 'admin'
  const supabase = await createClient()
  const { data, error: loadError } = await supabase.from('promo_codes').select('*').order('created_at', { ascending: false })
  const codes = (data || []) as PromoRow[]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <BackButton href="/crm/settings" label="Back to Settings" />
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-primary)]">Promo codes</h1>
        <p className="mt-1 text-xs text-gray-500">
          For the online store (personalized gifts). Customers enter a code on the last checkout step; the discount comes off the
          GST-inclusive item total and GST is worked out on what they pay.
        </p>
      </div>
      {error ? <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">{error}</p> : null}
      {loadError ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">Promo codes are available after migration 20261106 is applied.</p>
      ) : null}

      {canEdit && !loadError ? (
        <form action={asFormAction(createPromoCode)} className="grid gap-3 rounded-lg border bg-white p-5 text-xs sm:grid-cols-3">
          <label className="block">
            <span className="text-gray-500">Code</span>
            <input name="code" required maxLength={30} placeholder="DIWALI10" className={`${input} mt-1 uppercase`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Type</span>
            <select name="discount_type" className={`${input} mt-1`} defaultValue="percent">
              <option value="percent">Percent off</option>
              <option value="flat">Flat ₹ off</option>
            </select>
          </label>
          <label className="block">
            <span className="text-gray-500">Discount (% or ₹)</span>
            <input name="discount_value" required type="number" min={0.01} step="0.01" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Maximum discount ₹ (optional)</span>
            <input name="max_discount" type="number" min={0} step="0.01" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Minimum order ₹ (optional)</span>
            <input name="min_subtotal" type="number" min={0} step="0.01" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Usage limit (optional)</span>
            <input name="usage_limit" type="number" min={1} step={1} className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Starts on (optional)</span>
            <input name="starts_on" type="date" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Ends on (optional)</span>
            <input name="ends_on" type="date" className={`${input} mt-1`} />
          </label>
          <label className="block">
            <span className="text-gray-500">Note (internal)</span>
            <input name="description" maxLength={200} className={`${input} mt-1`} />
          </label>
          <button className="rounded-lg bg-[#9C7A33] px-4 py-2 font-semibold text-white sm:col-span-3">Create promo code</button>
        </form>
      ) : null}

      <div className="overflow-x-auto rounded-lg border bg-white">
        <table className="w-full min-w-[40rem] text-left text-xs">
          <thead className="border-b bg-gray-50 text-gray-500">
            <tr>
              <th className="px-3 py-2 font-semibold">Code</th>
              <th className="px-3 py-2 font-semibold">Discount</th>
              <th className="px-3 py-2 font-semibold">Conditions</th>
              <th className="px-3 py-2 font-semibold">Used</th>
              <th className="px-3 py-2 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {codes.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-gray-400">No promo codes yet.</td>
              </tr>
            ) : (
              codes.map((c) => (
                <tr key={c.id}>
                  <td className="px-3 py-2">
                    <p className="font-mono font-semibold text-gray-900">{c.code}</p>
                    {c.description ? <p className="text-gray-500">{c.description}</p> : null}
                  </td>
                  <td className="px-3 py-2">
                    {c.discount_type === 'percent' ? `${Number(c.discount_value)}%` : formatCurrency(c.discount_value)}
                    {c.max_discount ? <span className="text-gray-500"> (max {formatCurrency(c.max_discount)})</span> : null}
                  </td>
                  <td className="px-3 py-2 text-gray-600">
                    {Number(c.min_subtotal) > 0 ? <p>Min order {formatCurrency(c.min_subtotal)}</p> : null}
                    {c.starts_at || c.ends_at ? (
                      <p>
                        {c.starts_at ? `From ${formatDate(c.starts_at)}` : ''} {c.ends_at ? `until ${formatDate(c.ends_at)}` : ''}
                      </p>
                    ) : null}
                    {!Number(c.min_subtotal) && !c.starts_at && !c.ends_at ? '—' : null}
                  </td>
                  <td className="px-3 py-2">
                    {c.used_count}
                    {c.usage_limit ? ` / ${c.usage_limit}` : ''}
                  </td>
                  <td className="px-3 py-2">
                    {canEdit ? (
                      <form action={asFormAction(setPromoCodeActive)}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="active" value={c.is_active ? 'false' : 'true'} />
                        <button className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${c.is_active ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'}`}>
                          {c.is_active ? 'Active (pause)' : 'Paused (activate)'}
                        </button>
                      </form>
                    ) : (
                      <span className={c.is_active ? 'text-green-700' : 'text-gray-500'}>{c.is_active ? 'Active' : 'Paused'}</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
