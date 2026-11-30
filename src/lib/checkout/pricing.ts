/**
 * Online-store (B2C) pricing maths. Shop prices are GST-INCLUSIVE: the price a customer sees is what they pay.
 * GST is worked out backwards from the final price AFTER any promo discount, per line at the product's rate,
 * and delivery is taxed at the default rate. Pure functions, safe on server and client.
 */

export const DEFAULT_GST_PERCENT = 18

export function round2(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100
}

/** A sane GST rate (0 to 28), falling back to the given default for anything missing or invalid. */
export function gstRate(value: unknown, fallback: number = DEFAULT_GST_PERCENT): number {
  if (value === null || value === undefined || value === '') return fallback
  const rate = Number(value)
  return Number.isFinite(rate) && rate >= 0 && rate <= 28 ? rate : fallback
}

/** ₹175 incl. 18% GST -> { base: 148.31, gst: 26.69 }. base + gst always equals the amount exactly. */
export function inclusiveSplit(amount: number, rate: number): { base: number; gst: number } {
  const gross = round2(amount)
  const base = round2(gross / (1 + Math.max(0, rate) / 100))
  return { base, gst: round2(gross - base) }
}

export type PricedLine = { lineTotal: number; gstPercent: number }

export type CheckoutTotals = {
  /** Sum of the line totals before any discount (GST-inclusive). */
  subtotal: number
  discount: number
  delivery: number
  /** What the customer pays. */
  total: number
  /** Value before GST, after discount, delivery included. taxable + gst = total. */
  taxable: number
  gst: number
  /** Per-line discount share and split, in the same order as the input. */
  lines: { discount: number; net: number; base: number; gst: number }[]
}

/**
 * Totals for a checkout. The discount is shared across lines in proportion to their value (the last line takes
 * the rounding remainder), so GST is charged on what is actually paid for each product.
 */
export function checkoutTotals(input: {
  lines: PricedLine[]
  discount?: number
  delivery?: number
  deliveryGstPercent?: number
}): CheckoutTotals {
  const subtotal = round2(input.lines.reduce((sum, line) => sum + (Number(line.lineTotal) || 0), 0))
  const discount = round2(Math.min(Math.max(0, Number(input.discount) || 0), subtotal))
  const delivery = round2(Math.max(0, Number(input.delivery) || 0))

  let allocated = 0
  const lines = input.lines.map((line, index) => {
    const value = round2(line.lineTotal)
    const share = index === input.lines.length - 1 ? round2(discount - allocated) : subtotal > 0 ? round2((discount * value) / subtotal) : 0
    allocated = round2(allocated + share)
    const net = round2(Math.max(0, value - share))
    const split = inclusiveSplit(net, line.gstPercent)
    return { discount: share, net, ...split }
  })

  const deliverySplit = inclusiveSplit(delivery, input.deliveryGstPercent ?? DEFAULT_GST_PERCENT)
  const gst = round2(lines.reduce((sum, l) => sum + l.gst, 0) + deliverySplit.gst)
  const total = round2(subtotal - discount + delivery)
  return { subtotal, discount, delivery, total, taxable: round2(total - gst), gst, lines }
}

// ---------------------------------------------------------------------------
// Promo codes
// ---------------------------------------------------------------------------

export type PromoCode = {
  code: string
  discount_type: 'percent' | 'flat' | string
  discount_value: number | string
  max_discount?: number | string | null
  min_subtotal?: number | string | null
  starts_at?: string | null
  ends_at?: string | null
  usage_limit?: number | null
  used_count?: number | null
  is_active?: boolean | null
}

/** Upper-case letters, digits, '-' and '_', 3 to 30 characters. Anything else is not a code. */
export function normalizePromoCode(raw: unknown): string | null {
  const code = String(raw ?? '').trim().toUpperCase()
  return /^[A-Z0-9_-]{3,30}$/.test(code) ? code : null
}

export type PromoResult = { ok: true; discount: number; label: string } | { ok: false; error: string }

/** Whether a promo code can be used on this subtotal right now, and what it is worth. Never more than the subtotal. */
export function evaluatePromo(promo: PromoCode | null | undefined, subtotal: number, now: Date = new Date()): PromoResult {
  if (!promo || promo.is_active === false) return { ok: false, error: 'This promo code is not valid.' }
  if (promo.starts_at && new Date(promo.starts_at).getTime() > now.getTime()) return { ok: false, error: 'This promo code is not active yet.' }
  if (promo.ends_at && new Date(promo.ends_at).getTime() <= now.getTime()) return { ok: false, error: 'This promo code has expired.' }
  if (promo.usage_limit != null && Number(promo.used_count || 0) >= Number(promo.usage_limit)) {
    return { ok: false, error: 'This promo code has reached its usage limit.' }
  }
  const minimum = Number(promo.min_subtotal) || 0
  if (minimum > 0 && subtotal < minimum) {
    return { ok: false, error: `This promo code needs an order of at least ₹${minimum.toLocaleString('en-IN')}.` }
  }
  const value = Number(promo.discount_value) || 0
  if (value <= 0) return { ok: false, error: 'This promo code is not valid.' }
  let discount = promo.discount_type === 'percent' ? (subtotal * Math.min(value, 100)) / 100 : value
  const cap = Number(promo.max_discount)
  if (Number.isFinite(cap) && cap > 0) discount = Math.min(discount, cap)
  discount = round2(Math.min(discount, subtotal))
  if (discount <= 0) return { ok: false, error: 'This promo code does not apply to this order.' }
  const label = promo.discount_type === 'percent' ? `${value}% off` : `₹${value.toLocaleString('en-IN')} off`
  return { ok: true, discount, label }
}

// ---------------------------------------------------------------------------
// Company billing details (GST invoice)
// ---------------------------------------------------------------------------

/** 15-character GSTIN: 2-digit state code, PAN (5 letters, 4 digits, 1 letter), entity number, 'Z', check character. */
export const GSTIN_RE = /^(0[1-9]|[1-3][0-9]|[4-9][0-9])[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

export function normalizeGstin(raw: unknown): string {
  return String(raw ?? '').replace(/\s/g, '').toUpperCase()
}

export type CheckoutBilling = {
  wantsInvoice: boolean
  companyName: string
  gstin: string
  billingAddress: string
  billingState: string
}

export type CheckoutBillingErrors = Partial<Record<'companyName' | 'gstin' | 'billingAddress' | 'billingState', string>>

export const EMPTY_BILLING: CheckoutBilling = { wantsInvoice: false, companyName: '', gstin: '', billingAddress: '', billingState: '' }

/**
 * Optional company billing details. Nothing is required unless the customer asks for a company invoice;
 * then the company name is required and a GSTIN, if given, must be well formed.
 */
export function validateCheckoutBilling(input: Partial<CheckoutBilling> | null | undefined): { errors: CheckoutBillingErrors; value: CheckoutBilling } {
  if (!input || !input.wantsInvoice) return { errors: {}, value: EMPTY_BILLING }
  const errors: CheckoutBillingErrors = {}
  const companyName = String(input.companyName || '').trim().replace(/\s+/g, ' ')
  const gstin = normalizeGstin(input.gstin)
  const billingAddress = String(input.billingAddress || '').trim()
  const billingState = String(input.billingState || '').trim()

  if (companyName.length < 2) errors.companyName = 'Enter the company name for the invoice.'
  else if (companyName.length > 120) errors.companyName = 'Keep the company name under 120 characters.'
  if (gstin && !GSTIN_RE.test(gstin)) errors.gstin = 'Enter a valid 15-character GSTIN, like 29ABCDE1234F1Z5.'
  if (billingAddress.length > 300) errors.billingAddress = 'Keep the billing address under 300 characters.'
  if (billingState.length > 60) errors.billingState = 'Keep the state under 60 characters.'

  return { errors, value: { wantsInvoice: true, companyName, gstin, billingAddress, billingState } }
}
