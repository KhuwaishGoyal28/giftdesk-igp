/**
 * Item-by-item quotation acceptance. Pure, so the rules (and the totals shown to the client before they
 * submit) are unit-tested. The total mirrors recalc_quotation_totals / quotation_accepted_total in SQL:
 * header discount % and tax % applied to the accepted lines with per-line discount and GST.
 */
import { calculateQuotationTotals, round2 } from './totals'

export type QuoteItem = {
  id: string
  quantity: number | string
  unitPrice?: number | string
  unit_price?: number | string
  discountPercent?: number | string | null
  discount_percent?: number | string | null
  taxPercent?: number | string | null
  tax_percent?: number | string | null
}

export type ItemDecision = { itemId: string; accept: boolean }

export function acceptedTotals(
  items: QuoteItem[],
  accepted: Set<string>,
  discountPercent: number | string,
  taxPercent: number | string,
) {
  const acceptedLines = items
    .filter((item) => accepted.has(item.id))
    .map((item) => ({
      id: item.id,
      quantity: item.quantity,
      unit_price: item.unitPrice ?? item.unit_price ?? 0,
      discount_percent: item.discountPercent ?? item.discount_percent ?? 0,
      tax_percent: item.taxPercent ?? item.tax_percent ?? taxPercent,
    }))

  if (acceptedLines.length === 0) {
    return { subtotal: 0, discount: 0, tax: 0, total: 0 }
  }

  const totals = calculateQuotationTotals(acceptedLines, {
    discount_percent: discountPercent,
    tax_percent: taxPercent,
  })

  return {
    subtotal: totals.subtotal,
    discount: totals.discount_amount,
    tax: totals.tax_amount,
    total: totals.total,
  }
}

/** Every quotation line must be decided exactly once, and only lines of this quotation may appear. */
export function validateDecisions(itemIds: string[], decisions: ItemDecision[]): { ok: true } | { ok: false; error: string } {
  if (itemIds.length === 0) return { ok: false, error: 'This quotation has no items.' }
  if (!Array.isArray(decisions) || decisions.length !== itemIds.length) return { ok: false, error: 'Please accept or reject every item.' }
  const allowed = new Set(itemIds)
  const seen = new Set<string>()
  for (const decision of decisions) {
    if (!decision || typeof decision.itemId !== 'string' || typeof decision.accept !== 'boolean') return { ok: false, error: 'Please accept or reject every item.' }
    if (!allowed.has(decision.itemId)) return { ok: false, error: 'One of the items does not belong to this quotation.' }
    if (seen.has(decision.itemId)) return { ok: false, error: 'Please accept or reject every item exactly once.' }
    seen.add(decision.itemId)
  }
  return { ok: true }
}

export function overallOutcome(decisions: ItemDecision[]): 'accepted' | 'partial' | 'rejected' {
  const accepted = decisions.filter((d) => d.accept).length
  if (accepted === 0) return 'rejected'
  return accepted === decisions.length ? 'accepted' : 'partial'
}

/**
 * When the client rejected some lines, the quotation header keeps showing the full quoted total while the order
 * is only made for the accepted lines. This gives the accepted-only figure to show next to it, or null when
 * nothing was rejected (so the header total is already the whole story).
 */
export function decisionSummary(
  items: {
    id: string
    quantity: number | string
    unit_price: number | string
    discount_percent?: number | string | null
    tax_percent?: number | string | null
    client_decision?: string | null
  }[],
  discountPercent: number | string | null | undefined,
  taxPercent: number | string | null | undefined,
): { acceptedCount: number; itemCount: number; acceptedTotal: number } | null {
  if (!items.some((i) => i.client_decision === 'rejected')) return null
  const accepted = new Set(items.filter((i) => i.client_decision === 'accepted').map((i) => i.id))
  const totals = acceptedTotals(
    items.map((i) => ({
      id: i.id,
      quantity: Number(i.quantity),
      unitPrice: Number(i.unit_price),
      discountPercent: i.discount_percent != null ? Number(i.discount_percent) : 0,
      taxPercent: i.tax_percent != null && String(i.tax_percent).trim() !== '' ? Number(i.tax_percent) : (taxPercent != null ? Number(taxPercent) : 18),
    })),
    accepted,
    Number(discountPercent || 0),
    Number(taxPercent || 0),
  )
  return { acceptedCount: accepted.size, itemCount: items.length, acceptedTotal: totals.total }
}
