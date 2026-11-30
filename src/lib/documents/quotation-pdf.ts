import type {
  CommonDocumentData,
  CommonDocumentLine,
  CommonDocumentTotals,
  SellerInfo,
} from './pdf-common'
import {
  getDefaultSellerInfo,
  renderDocumentPdf,
} from './pdf-common'
import { formatDate, oneRelation } from '@/lib/utils'

export type QuotationPdfData = {
  quotation: {
    id?: string
    quotation_number: string
    created_at: string
    valid_until?: string | null
    subtotal: number | string
    discount_percent?: number | string | null
    discount_amount?: number | string | null
    tax_percent?: number | string | null
    tax_amount?: number | string | null
    total: number | string
    notes?: string | null
  }
  company: {
    id?: string
    name: string
    gst_number?: string | null
    address?: string | null
    city?: string | null
    state?: string | null
    country?: string | null
  }
  contact?: {
    id?: string
    full_name?: string | null
    email?: string | null
    phone?: string | null
  } | null
  items: Array<{
    id?: string
    description?: string | null
    quantity: number | string
    unit_price: number | string
    discount_percent?: number | string | null
    tax_percent?: number | string | null
    line_total?: number | string | null
    product?:
      | {
          id?: string
          name?: string | null
          sku?: string | null
          hsn_code?: string | null
        }
      | Array<{
          id?: string
          name?: string | null
          sku?: string | null
          hsn_code?: string | null
        }>
      | null
  }>
  seller?: Partial<SellerInfo>
  orgSettings?: { organisation_name?: string } | null
}

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Generates an A4 PDF document for a commercial Quotation.
 * Never includes internal costs or margins.
 */
export async function generateQuotationPdf(data: QuotationPdfData): Promise<Uint8Array> {
  const quote = data.quotation
  const defaultSeller = getDefaultSellerInfo(data.orgSettings)
  const seller: SellerInfo = {
    ...defaultSeller,
    ...(data.seller || {}),
  }

  const quoteSubtotal = Number(quote.subtotal) || 0
  const quoteDiscountPercent = Number(quote.discount_percent) || 0
  const quoteDiscountAmount = Number(quote.discount_amount) || 0
  const quoteTaxPercent = Number(quote.tax_percent) || 0
  const quoteTaxAmount = Number(quote.tax_amount) || 0
  const quoteTotal = Number(quote.total) || 0
  const taxableAmount = round2(quoteSubtotal - quoteDiscountAmount)

  const lines: CommonDocumentLine[] = (data.items || []).map((item) => {
    const product = oneRelation(item.product)
    const qty = Number(item.quantity) || 1
    const rate = Number(item.unit_price) || 0
    const discPercent =
      item.discount_percent !== undefined && item.discount_percent !== null
        ? Number(item.discount_percent)
        : quoteDiscountPercent
    const gstPercent =
      item.tax_percent !== undefined && item.tax_percent !== null
        ? Number(item.tax_percent)
        : quoteTaxPercent

    const lineGross = qty * rate
    const lineDiscount = (lineGross * discPercent) / 100
    const lineTaxable = round2(lineGross - lineDiscount)

    // Stored line total if present, otherwise computed
    const storedAmount =
      item.line_total !== undefined && item.line_total !== null
        ? Number(item.line_total)
        : round2(lineTaxable * (1 + gstPercent / 100))

    return {
      description: item.description || product?.name || 'Item',
      hsn: product?.hsn_code || '—',
      quantity: qty,
      rate,
      discountPercent: discPercent,
      taxableAmount: lineTaxable,
      gstPercent,
      amount: storedAmount,
    }
  })

  const totals: CommonDocumentTotals = {
    subtotal: quoteSubtotal,
    discountPercent: quoteDiscountPercent,
    discountAmount: quoteDiscountAmount,
    taxableAmount,
    gstPercent: quoteTaxPercent,
    gstAmount: quoteTaxAmount,
    grandTotal: quoteTotal,
  }

  const docData: CommonDocumentData = {
    documentType: 'QUOTATION',
    documentNumber: quote.quotation_number,
    documentDate: formatDate(quote.created_at),
    dateLabel: 'Date',
    validityOrDueDateLabel: 'Valid Until',
    validityOrDueDate: quote.valid_until ? formatDate(quote.valid_until) : '30 Days',
    seller,
    buyer: {
      name: data.company.name,
      gstin: data.company.gst_number,
      address: data.company.address,
      city: data.company.city,
      state: data.company.state,
      country: data.company.country,
      contactName: data.contact?.full_name,
      contactEmail: data.contact?.email,
      contactPhone: data.contact?.phone,
    },
    lines,
    totals,
    notes: quote.notes,
  }

  return await renderDocumentPdf(docData)
}
