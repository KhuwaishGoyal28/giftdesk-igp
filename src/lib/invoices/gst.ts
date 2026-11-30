/**
 * GST calculations and Indian Financial Year helpers for invoices.
 *
 * Rules:
 * - Intra-state supply (seller state == place of supply state): split GST equally into CGST + SGST halves.
 * - Inter-state supply (seller state != place of supply state): full GST is IGST.
 * - Financial year: runs from April 1 to March 31 in Asia/Kolkata timezone.
 *   Format: e.g. "2026-27"
 *   Invoice format: "INV/<FY>/<0001>"
 */

export const round2 = (n: number): number => {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export type GstSplit = {
  isInterstate: boolean
  taxable: number
  gstPercent: number
  cgst: number
  sgst: number
  igst: number
  totalGst: number
  total: number
}

export type InvoiceGstSummary = {
  sellerState: string
  placeOfSupplyState: string
  isInterstate: boolean
  taxableAmount: number
  cgstAmount: number
  sgstAmount: number
  igstAmount: number
  totalGst: number
  totalAmount: number
}

export function normalizeStateName(state: string | null | undefined): string {
  return String(state || '').trim().toLowerCase()
}

export function isInterstateSupply(
  sellerState: string | null | undefined,
  placeOfSupplyState: string | null | undefined,
): boolean {
  const s = normalizeStateName(sellerState)
  const p = normalizeStateName(placeOfSupplyState)
  if (!s || !p) return false // Intra-state fallback when unknown
  return s !== p
}

export function calculateLineGstSplit(
  taxableAmount: number,
  gstPercent: number,
  sellerState: string | null | undefined,
  placeOfSupplyState: string | null | undefined,
): GstSplit {
  const taxable = round2(Math.max(0, taxableAmount || 0))
  const rate = Math.max(0, Number(gstPercent) || 0)
  const interstate = isInterstateSupply(sellerState, placeOfSupplyState)

  if (interstate) {
    const igst = round2((taxable * rate) / 100)
    return {
      isInterstate: true,
      taxable,
      gstPercent: rate,
      cgst: 0,
      sgst: 0,
      igst,
      totalGst: igst,
      total: round2(taxable + igst),
    }
  }

  // Intra-state supply: CGST (half) + SGST (half)
  const halfRate = rate / 2
  const cgst = round2((taxable * halfRate) / 100)
  const sgst = round2((taxable * halfRate) / 100)
  const totalGst = round2(cgst + sgst)

  return {
    isInterstate: false,
    taxable,
    gstPercent: rate,
    cgst,
    sgst,
    igst: 0,
    totalGst,
    total: round2(taxable + totalGst),
  }
}

export function summarizeInvoiceGst(
  lines: Array<{ taxable: number; gstPercent: number }>,
  sellerState: string | null | undefined,
  placeOfSupplyState: string | null | undefined,
): InvoiceGstSummary {
  const sState = String(sellerState || 'Karnataka').trim() // TODO(client): seller state fallback
  const pState = String(placeOfSupplyState || sState).trim()
  const interstate = isInterstateSupply(sState, pState)

  let taxableAmount = 0
  let cgstAmount = 0
  let sgstAmount = 0
  let igstAmount = 0
  let totalAmount = 0

  for (const line of lines) {
    const split = calculateLineGstSplit(line.taxable, line.gstPercent, sState, pState)
    taxableAmount = round2(taxableAmount + split.taxable)
    cgstAmount = round2(cgstAmount + split.cgst)
    sgstAmount = round2(sgstAmount + split.sgst)
    igstAmount = round2(igstAmount + split.igst)
    totalAmount = round2(totalAmount + split.total)
  }

  const totalGst = round2(cgstAmount + sgstAmount + igstAmount)

  return {
    sellerState: sState,
    placeOfSupplyState: pState,
    isInterstate: interstate,
    taxableAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalGst,
    totalAmount,
  }
}

/**
 * Computes Indian financial year for a given date in Asia/Kolkata (+05:30).
 * Resets each April 1st.
 * Examples:
 *   2026-03-31 -> "2025-26"
 *   2026-04-01 -> "2026-27"
 */
export function getFinancialYear(dateInput: Date | string = new Date()): string {
  let year: number
  let month: number // 1-12

  if (typeof dateInput === 'string') {
    const trimmed = dateInput.trim()
    const isoDateOnly = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/)
    if (isoDateOnly) {
      year = parseInt(isoDateOnly[1], 10)
      month = parseInt(isoDateOnly[2], 10)
      const startYear = month >= 4 ? year : year - 1
      const endYearShort = String((startYear + 1) % 100).padStart(2, '0')
      return `${startYear}-${endYearShort}`
    }
    const d = new Date(trimmed)
    if (Number.isNaN(d.getTime())) {
      throw new Error(`Invalid date provided to getFinancialYear: ${dateInput}`)
    }
    // Convert to Asia/Kolkata
    const kolkataFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'numeric',
    })
    const parts = kolkataFormatter.formatToParts(d)
    year = Number(parts.find((p) => p.type === 'year')?.value)
    month = Number(parts.find((p) => p.type === 'month')?.value)
  } else {
    if (Number.isNaN(dateInput.getTime())) {
      throw new Error('Invalid Date object provided to getFinancialYear')
    }
    const kolkataFormatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'numeric',
    })
    const parts = kolkataFormatter.formatToParts(dateInput)
    year = Number(parts.find((p) => p.type === 'year')?.value)
    month = Number(parts.find((p) => p.type === 'month')?.value)
  }

  const startYear = month >= 4 ? year : year - 1
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0')
  return `${startYear}-${endYearShort}`
}

export function formatInvoiceNumber(financialYear: string, sequence: number): string {
  const seqStr = String(Math.max(1, sequence)).padStart(4, '0')
  return `INV/${financialYear}/${seqStr}`
}
