import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { loadB2bPrices } from '@/lib/products/b2b-price'
import { corporateViewer, type CorporateViewer } from '@/lib/site/corporate-gate'

/**
 * Who may see which corporate price on the public corporate pages.
 *
 * - Signed out: no prices (names and photos only).
 * - Signed-in client linked to a company: their company's prices, read through `client_products` with THEIR session,
 *   so row-level rules decide what they see (B2B price when set, otherwise the selling price; only products their
 *   company has access to). Anything else shows "Price on request".
 * - Signed-in client not linked to a company yet: no prices, with an "access pending" note.
 * - Staff: B2B price via `staff_product_pricing` (falls back to the selling price, same as b2bUnitPrice).
 *
 * Nothing here uses the service-role key, so a page can never show a price the viewer could not query themselves.
 */
export type CorporatePriceView =
  | { kind: 'hidden'; reason: 'anonymous' | 'pending'; viewer: CorporateViewer }
  | { kind: 'client'; prices: Map<string, number>; viewer: CorporateViewer }
  | { kind: 'staff'; prices: Map<string, number>; viewer: CorporateViewer }

export const corporatePriceView = cache(async (): Promise<CorporatePriceView> => {
  const viewer = await corporateViewer()
  if (viewer.kind === 'anonymous') return { kind: 'hidden', reason: 'anonymous', viewer }
  if (viewer.kind === 'client' && !viewer.profile.company_id) return { kind: 'hidden', reason: 'pending', viewer }

  const supabase = await createClient()
  if (viewer.kind === 'client') {
    const prices = new Map<string, number>()
    const { data, error } = await supabase.from('client_products').select('id, price').limit(5000)
    if (error) {
      console.error('[corporate-prices] client_products unavailable:', error.message)
      return { kind: 'hidden', reason: 'pending', viewer }
    }
    for (const row of data || []) {
      const value = Number(row.price)
      if (Number.isFinite(value) && value > 0) prices.set(row.id as string, value)
    }
    return { kind: 'client', prices, viewer }
  }

  const { data: ids } = await supabase.from('products').select('id').eq('status', 'active').limit(5000)
  const prices = await loadB2bPrices(supabase, (ids || []).map((r) => r.id as string))
  return { kind: 'staff', prices, viewer }
})

/** Who is looking, as a plain value that can be passed to browser components. */
export type CorporateAccess = 'anonymous' | 'pending' | 'client' | 'staff'

export function corporateAccess(view: CorporatePriceView | null | undefined): CorporateAccess {
  if (!view) return 'anonymous'
  if (view.kind === 'hidden') return view.reason
  return view.kind
}

export function pricesHidden(view: CorporatePriceView) {
  return view.kind === 'hidden'
}

/**
 * The products as this viewer may see them on corporate pages: price replaced by their corporate price (or null when
 * there is none for them), MRP removed. Always call this before handing products to a client component.
 */
export function applyCorporatePrices<T extends { id: string; price: number | null; mrp: number | null }>(products: T[], view: CorporatePriceView): T[] {
  if (view.kind === 'hidden') return products.map((p) => ({ ...p, price: null, mrp: null }))
  if (view.kind === 'client') return products.map((p) => ({ ...p, price: view.prices.get(p.id) ?? null, mrp: null }))
  return products.map((p) => ({ ...p, price: view.prices.get(p.id) ?? p.price, mrp: null }))
}
