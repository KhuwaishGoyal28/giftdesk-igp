/**
 * Pure calculation engine for quotation line items and headers.
 * Implements GST-compliant maths where:
 * - subtotal = sum(qty * unit_price)
 * - discount = sum of line discounts + header discount applied on post-line-discount amounts
 * - taxable value per line = post-line-discount - header discount portion
 * - tax = sum of per-line GST (line tax_percent, falling back to header tax_percent)
 * - total = sum of line totals after header discount
 * - header and lines reconcile exactly to the last paise (2 decimal places).
 */

export const round2 = (n: number): number => {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export type QuotationLineInput = {
  id?: string
  quantity: number | string
  unit_price: number | string
  discount_percent?: number | string | null
  tax_percent?: number | string | null
}

export type QuotationHeaderInput = {
  discount_percent?: number | string | null
  tax_percent?: number | string | null
}

export type LineCalculation = {
  id?: string
  quantity: number
  unit_price: number
  line_subtotal: number
  discount_percent: number
  line_discount: number
  post_line_discount: number
  header_discount: number
  total_discount: number
  taxable: number
  tax_percent: number
  tax_amount: number
  line_total: number
}

export type QuotationTotals = {
  subtotal: number
  line_discount_total: number
  header_discount_total: number
  discount_amount: number
  taxable_amount: number
  tax_amount: number
  total: number
  lines: LineCalculation[]
}

function parsePercent(val: unknown, fallback: number): number {
  if (val === undefined || val === null || String(val).trim() === '') return fallback
  const n = Number(val)
  return Number.isFinite(n) && n >= 0 ? Math.min(100, Math.round(n * 100) / 100) : fallback
}

export function calculateQuotationTotals(
  items: QuotationLineInput[],
  header: QuotationHeaderInput = {},
): QuotationTotals {
  const headerDiscountPct = parsePercent(header.discount_percent, 0)
  const headerTaxPct = parsePercent(header.tax_percent, 18)

  const lines: LineCalculation[] = []
  let subtotal = 0
  let lineDiscountTotal = 0
  let headerDiscountTotal = 0
  let discountAmount = 0
  let taxableAmount = 0
  let taxAmount = 0
  let total = 0

  for (const item of items) {
    const rawQty = Number(item.quantity)
    const quantity = Number.isInteger(rawQty) && rawQty > 0 ? rawQty : Math.max(0, Math.floor(rawQty) || 0)
    const rawPrice = Number(item.unit_price)
    const unitPrice = Number.isFinite(rawPrice) && rawPrice >= 0 ? round2(rawPrice) : 0

    const lineSubtotal = round2(quantity * unitPrice)

    const lineDiscPct = parsePercent(item.discount_percent, 0)
    const lineDiscount = round2((lineSubtotal * lineDiscPct) / 100)
    const postLineDiscount = round2(lineSubtotal - lineDiscount)

    const headerDiscount = round2((postLineDiscount * headerDiscountPct) / 100)
    const totalDiscount = round2(lineDiscount + headerDiscount)
    const taxable = round2(postLineDiscount - headerDiscount)

    const lineTaxPct = parsePercent(item.tax_percent, headerTaxPct)
    const lineTax = round2((taxable * lineTaxPct) / 100)
    const lineTotal = round2(taxable + lineTax)

    lines.push({
      id: item.id,
      quantity,
      unit_price: unitPrice,
      line_subtotal: lineSubtotal,
      discount_percent: lineDiscPct,
      line_discount: lineDiscount,
      post_line_discount: postLineDiscount,
      header_discount: headerDiscount,
      total_discount: totalDiscount,
      taxable,
      tax_percent: lineTaxPct,
      tax_amount: lineTax,
      line_total: lineTotal,
    })

    subtotal = round2(subtotal + lineSubtotal)
    lineDiscountTotal = round2(lineDiscountTotal + lineDiscount)
    headerDiscountTotal = round2(headerDiscountTotal + headerDiscount)
    discountAmount = round2(discountAmount + totalDiscount)
    taxableAmount = round2(taxableAmount + taxable)
    taxAmount = round2(taxAmount + lineTax)
    total = round2(total + lineTotal)
  }

  return {
    subtotal,
    line_discount_total: lineDiscountTotal,
    header_discount_total: headerDiscountTotal,
    discount_amount: discountAmount,
    taxable_amount: taxableAmount,
    tax_amount: taxAmount,
    total,
    lines,
  }
}
