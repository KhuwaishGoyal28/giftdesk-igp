import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { calculateQuotationTotals, round2 } from '../src/lib/quotations/totals.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { acceptedTotals } from '../src/lib/quotations/decisions.ts'

// --- 1. Basic calculation without discounts
{
  const lines = [
    { id: '1', quantity: 10, unit_price: 100, discount_percent: 0, tax_percent: 18 },
    { id: '2', quantity: 5, unit_price: 200, discount_percent: 0, tax_percent: 18 },
  ]
  const totals = calculateQuotationTotals(lines, { discount_percent: 0, tax_percent: 18 })
  assert.equal(totals.subtotal, 2000)
  assert.equal(totals.discount_amount, 0)
  assert.equal(totals.taxable_amount, 2000)
  assert.equal(totals.tax_amount, 360)
  assert.equal(totals.total, 2360)
  assert.equal(round2(totals.subtotal - totals.discount_amount + totals.tax_amount), totals.total)
  assert.equal(totals.lines.reduce((s: number, l: { line_total: number }) => s + l.line_total, 0), totals.total)
}

// --- 2. Per-line discount + header discount applied on post-line-discount amount
{
  // Line: 10 units @ 100 = 1000 subtotal
  // Line discount: 10% = 100 -> post-line-discount amount = 900
  // Header discount: 5% applied on 900 = 45
  // Taxable: 900 - 45 = 855
  // Tax (18%): round(855 * 0.18) = 153.90
  // Line total: 855 + 153.90 = 1008.90
  const lines = [
    { id: '1', quantity: 10, unit_price: 100, discount_percent: 10, tax_percent: 18 },
  ]
  const totals = calculateQuotationTotals(lines, { discount_percent: 5, tax_percent: 18 })
  assert.equal(totals.subtotal, 1000)
  assert.equal(totals.line_discount_total, 100)
  assert.equal(totals.header_discount_total, 45)
  assert.equal(totals.discount_amount, 145)
  assert.equal(totals.taxable_amount, 855)
  assert.equal(totals.tax_amount, 153.9)
  assert.equal(totals.total, 1008.9)

  // Reconciliation: subtotal - discount + tax === total
  assert.equal(round2(totals.subtotal - totals.discount_amount + totals.tax_amount), totals.total)
  assert.equal(totals.lines[0].taxable, 855)
  assert.equal(totals.lines[0].line_total, 1008.9)
}

// --- 3. Mixed GST slabs (5%, 12%, 18%, 28%) with varied line discounts
{
  const lines = [
    { id: 'item-5', quantity: 2, unit_price: 50, discount_percent: 0, tax_percent: 5 },       // 100 subtotal, post 100, hdr 10 -> tax 90 @ 5% = 4.50 -> 94.50
    { id: 'item-12', quantity: 5, unit_price: 200, discount_percent: 20, tax_percent: 12 },   // 1000 subtotal, line disc 200, post 800, hdr 80 -> tax 720 @ 12% = 86.40 -> 806.40
    { id: 'item-18', quantity: 1, unit_price: 500, discount_percent: 10, tax_percent: 18 },   // 500 subtotal, line disc 50, post 450, hdr 45 -> tax 405 @ 18% = 72.90 -> 477.90
    { id: 'item-28', quantity: 1, unit_price: 1500, discount_percent: 10, tax_percent: 28 }, // 1500 subtotal, line disc 150, post 1350, hdr 135 -> tax 1215 @ 28% = 340.20 -> 1555.20
  ]

  const totals = calculateQuotationTotals(lines, { discount_percent: 10, tax_percent: 18 })

  assert.equal(totals.subtotal, 3100)
  assert.equal(totals.line_discount_total, 400) // 0 + 200 + 50 + 150 = 400
  assert.equal(totals.header_discount_total, 270) // 10 + 80 + 45 + 135 = 270
  assert.equal(totals.discount_amount, 670)
  assert.equal(totals.taxable_amount, 2430) // 90 + 720 + 405 + 1215 = 2430
  assert.equal(totals.tax_amount, 504) // 4.50 + 86.40 + 72.90 + 340.20 = 504.00
  assert.equal(totals.total, 2934) // 94.50 + 806.40 + 477.90 + 1555.20 = 2934.00

  // Exact reconciliation test
  assert.equal(round2(totals.subtotal - totals.discount_amount + totals.tax_amount), totals.total)
  const sumLines = round2(totals.lines.reduce((s: number, l: { line_total: number }) => s + l.line_total, 0))
  assert.equal(sumLines, totals.total)
}

// --- 4. Rounding precision: fractional cents and paise
{
  const lines = [
    { id: 'f1', quantity: 3, unit_price: 33.33, discount_percent: 5, tax_percent: 18 },
    { id: 'f2', quantity: 7, unit_price: 14.29, discount_percent: 3.5, tax_percent: 12 },
  ]
  const totals = calculateQuotationTotals(lines, { discount_percent: 7.25, tax_percent: 18 })

  // Header and line sum must reconcile exactly
  assert.equal(round2(totals.subtotal - totals.discount_amount + totals.tax_amount), totals.total)
  const lineSum = round2(totals.lines.reduce((s: number, l: { line_total: number }) => s + l.line_total, 0))
  assert.equal(lineSum, totals.total)
}

// --- 5. Quote decisions: partial acceptance recomputes totals on accepted lines only
{
  const items = [
    { id: 'l1', quantity: 10, unitPrice: 100, discountPercent: 10, taxPercent: 18 },
    { id: 'l2', quantity: 5, unitPrice: 200, discountPercent: 20, taxPercent: 12 },
    { id: 'l3', quantity: 2, unitPrice: 50, discountPercent: 0, taxPercent: 5 },
  ]

  // All accepted
  const all = acceptedTotals(items, new Set(['l1', 'l2', 'l3']), 5, 18)
  assert.equal(all.subtotal, 2100)
  assert.equal(round2(all.subtotal - all.discount + all.tax), all.total)

  // Partial accept: accept only l2 (qty 5 @ 200 = 1000, 20% line disc = 200, post 800, 5% hdr disc = 40, taxable 760, tax 12% = 91.20, total = 851.20)
  const partial = acceptedTotals(items, new Set(['l2']), 5, 18)
  assert.equal(partial.subtotal, 1000)
  assert.equal(partial.discount, 240) // 200 line + 40 hdr
  assert.equal(partial.tax, 91.2)
  assert.equal(partial.total, 851.2)
  assert.equal(round2(partial.subtotal - partial.discount + partial.tax), partial.total)
}

// --- 6. Edge cases: empty quotation, 100% discount, 0% tax
{
  const empty = calculateQuotationTotals([])
  assert.equal(empty.subtotal, 0)
  assert.equal(empty.total, 0)
  assert.equal(empty.discount_amount, 0)

  const fullDisc = calculateQuotationTotals(
    [{ quantity: 10, unit_price: 100, discount_percent: 100, tax_percent: 18 }],
    { discount_percent: 0, tax_percent: 18 },
  )
  assert.equal(fullDisc.subtotal, 1000)
  assert.equal(fullDisc.discount_amount, 1000)
  assert.equal(fullDisc.taxable_amount, 0)
  assert.equal(fullDisc.tax_amount, 0)
  assert.equal(fullDisc.total, 0)

  const zeroTax = calculateQuotationTotals(
    [{ quantity: 5, unit_price: 100, discount_percent: 0, tax_percent: 0 }],
    { discount_percent: 10, tax_percent: 0 },
  )
  assert.equal(zeroTax.subtotal, 500)
  assert.equal(zeroTax.discount_amount, 50)
  assert.equal(zeroTax.taxable_amount, 450)
  assert.equal(zeroTax.tax_amount, 0)
  assert.equal(zeroTax.total, 450)
}

console.log('quotation totals tests: all assertions passed')
