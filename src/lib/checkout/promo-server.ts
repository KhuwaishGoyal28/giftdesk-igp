import type { SupabaseClient } from '@supabase/supabase-js'
import { deliveryChargeFor } from '@/lib/checkout/delivery'
import { checkoutTotals, evaluatePromo, gstRate, normalizePromoCode, type PromoCode } from '@/lib/checkout/pricing'
import { isMissingColumnError } from '@/lib/supabase/tolerant'
import { exactIlike } from '@/lib/security/like'

type Result = { ok: true; discount: number } | { ok: false; error: string }

/** Promo codes are looked up case-insensitively; codes are stored as typed by staff. */
export async function findPromoCode(admin: SupabaseClient, code: string): Promise<PromoCode | null> {
  const { data, error } = await admin.from('promo_codes').select('*').ilike('code', exactIlike(code)).limit(1).maybeSingle()
  if (error) return null
  return (data as PromoCode | null) ?? null
}

/**
 * Applies (or, with code null, removes) a promo code on an unpaid checkout and re-prices it on the server:
 * discount, delivery (the free-delivery threshold looks at the discounted amount), GST breakup and total.
 * Any payment attempt that was started for the old amount is cancelled, so it can never be paid.
 */
export async function repriceCheckout(admin: SupabaseClient, checkoutId: string, rawCode: string | null): Promise<Result> {
  const { data: checkout } = await admin.from('storefront_checkouts').select('*').eq('id', checkoutId).maybeSingle()
  if (!checkout) return { ok: false, error: 'Checkout not found.' }
  if (checkout.order_id) return { ok: false, error: 'This order has already been placed.' }
  if (!('promo_code' in checkout)) return { ok: false, error: 'Promo codes are not available yet.' }

  const { data: inFlight } = await admin.from('storefront_payments').select('id').eq('checkout_id', checkoutId).in('status', ['paid', 'processing']).limit(1)
  if (inFlight && inFlight.length > 0) return { ok: false, error: 'A payment is already in progress for this order, so the promo code cannot be changed.' }

  const [{ data: items }, { data: settings }] = await Promise.all([
    admin.from('storefront_checkout_items').select('*').eq('checkout_id', checkoutId),
    admin.from('org_settings').select('*').limit(1).maybeSingle(),
  ])
  if (!items || items.length === 0) return { ok: false, error: 'This checkout has no items.' }
  const defaultGst = gstRate(settings?.default_tax_percent)
  const lines = items.map((item) => ({ lineTotal: Number(item.line_total) || 0, gstPercent: gstRate(item.gst_percent, defaultGst) }))
  const itemsTotal = lines.reduce((sum, line) => sum + line.lineTotal, 0)

  let code: string | null = null
  let discount = 0
  if (rawCode !== null) {
    code = normalizePromoCode(rawCode)
    if (!code) return { ok: false, error: 'Enter a valid promo code.' }
    const promo = await findPromoCode(admin, code)
    const result = evaluatePromo(promo, itemsTotal)
    if (!result.ok) return { ok: false, error: result.error }
    discount = result.discount
  }

  const units = Number(checkout.unit_count) || items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
  const delivery = deliveryChargeFor(itemsTotal - discount, settings, units)
  const totals = checkoutTotals({ lines, discount, delivery, deliveryGstPercent: defaultGst })

  const { error } = await admin
    .from('storefront_checkouts')
    .update({
      promo_code: code,
      discount_amount: totals.discount,
      delivery_charge: totals.delivery,
      taxable_amount: totals.taxable,
      gst_amount: totals.gst,
      total_amount: totals.total,
    })
    .eq('id', checkoutId)
    .is('order_id', null)
  if (error) return { ok: false, error: isMissingColumnError(error) ? 'Promo codes are not available yet.' : 'Could not update your order. Please try again.' }

  await admin.from('storefront_payments').update({ status: 'cancelled' }).eq('checkout_id', checkoutId).eq('status', 'pending')
  return { ok: true, discount: totals.discount }
}

/**
 * Right before payment: a code that stopped being valid since it was applied (expired, used up) is removed and
 * the checkout re-priced. Returns an error message for the customer when that happened.
 */
export async function revalidateCheckoutPromo(admin: SupabaseClient, checkoutId: string): Promise<string | null> {
  const { data: checkout } = await admin.from('storefront_checkouts').select('*').eq('id', checkoutId).maybeSingle()
  const code = checkout && typeof checkout.promo_code === 'string' ? checkout.promo_code : null
  if (!code) return null
  const promo = await findPromoCode(admin, code)
  const itemsTotal = Number(checkout?.subtotal) || 0
  const result = evaluatePromo(promo, itemsTotal)
  if (result.ok && Math.abs(result.discount - (Number(checkout?.discount_amount) || 0)) < 0.01) return null
  await repriceCheckout(admin, checkoutId, result.ok ? code : null)
  return result.ok ? 'Your promo discount was updated. Please check the total before paying.' : `${result.error} It has been removed from your order.`
}
