import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * The corporate (B2B) unit price of a product: its B2B price when one is set, otherwise the selling price.
 * products.price stays the online-store (B2C) selling price.
 */
export function b2bUnitPrice(product: { price?: number | string | null; b2b_price?: number | string | null } | null | undefined): number {
  const b2b = Number(product?.b2b_price)
  if (Number.isFinite(b2b) && b2b > 0) return b2b
  const price = Number(product?.price)
  return Number.isFinite(price) && price > 0 ? price : 0
}

export type StaffProductPricing = { id?: string; b2b_price: number | null; gst_percent: number | null }

/**
 * Staff-only B2B price and GST rate.
 * Prefer staff_product_pricing (security-definer view; products.b2b_price is not granted to authenticated).
 * If the view is not applied yet, fall back to a direct products select (works only while the old grant remains).
 */
export async function loadStaffProductPricing(supabase: SupabaseClient, productId: string): Promise<{ row: StaffProductPricing | null; ready: boolean }> {
  const fromView = await supabase.from('staff_product_pricing').select('id, b2b_price, gst_percent').eq('id', productId).maybeSingle()
  if (!fromView.error) return { row: (fromView.data as StaffProductPricing | null) ?? null, ready: true }
  const fromTable = await supabase.from('products').select('id, b2b_price, gst_percent').eq('id', productId).maybeSingle()
  if (!fromTable.error) return { row: (fromTable.data as StaffProductPricing | null) ?? null, ready: true }
  return { row: null, ready: false }
}

/** True when the B2B price / GST columns (and a way for staff to read them) are available. */
export async function staffPricingReady(supabase: SupabaseClient): Promise<boolean> {
  const fromView = await supabase.from('staff_product_pricing').select('id').limit(1)
  if (!fromView.error) return true
  const fromTable = await supabase.from('products').select('b2b_price, gst_percent').limit(1)
  return !fromTable.error
}

/** B2B prices by product id. Empty before migration 20261106 (callers then fall back to the selling price). */
export async function loadB2bPrices(supabase: SupabaseClient, productIds: string[]): Promise<Map<string, number>> {
  const ids = Array.from(new Set(productIds.filter(Boolean)))
  const prices = new Map<string, number>()
  for (let i = 0; i < ids.length; i += 300) {
    const slice = ids.slice(i, i + 300)
    let data: { id?: string; b2b_price?: unknown }[] | null = null
    const fromView = await supabase.from('staff_product_pricing').select('id, b2b_price').in('id', slice)
    if (!fromView.error) {
      data = fromView.data
    } else {
      const fromTable = await supabase.from('products').select('id, b2b_price').in('id', slice)
      if (fromTable.error) return prices
      data = fromTable.data
    }
    for (const row of data || []) {
      const value = Number(row.b2b_price)
      if (Number.isFinite(value) && value > 0) prices.set(row.id as string, value)
    }
  }
  return prices
}
