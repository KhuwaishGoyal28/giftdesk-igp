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

export type InvoicePdfData = {
  invoice: {
    id?: string
    invoice_number: string
    invoice_date: string
    due_date: string
    amount: number | string
    status?: string
    notes?: string | null
    cgst?: number | string | null
    sgst?: number | string | null
    igst?: number | string | null
    subtotal?: number | string | null
    discount?: number | string | null
    tax_amount?: number | string | null
    tax_percent?: number | string | null
    taxable_amount?: number | string | null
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
  order?: {
    id?: string
    order_number?: string | null
    quotation?:
      | {
          subtotal?: number | string | null
          discount_percent?: number | string | null
          discount_amount?: number | string | null
          tax_percent?: number | string | null
          tax_amount?: number | string | null
          total?: number | string | null
          notes?: string | null
        }
      | Array<{
          subtotal?: number | string | null
          discount_percent?: number | string | null
          discount_amount?: number | string | null
          tax_percent?: number | string | null
          tax_amount?: number | string | null
          total?: number | string | null
          notes?: string | null
        }>
      | null
  } | null
  items: Array<{
    id?: string
    description?: string | null
    quantity: number | string
    unit_price: number | string
    discount_percent?: number | string | null
    tax_percent?: number | string | null
    taxable?: number | string | null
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
 * Generates an A4 PDF document for a commercial Tax Invoice.
 * Never includes internal costs or margins.
 */
export async function generateInvoicePdf(data: InvoicePdfData): Promise<Uint8Array> {
  const inv = data.invoice
  const defaultSeller = getDefaultSellerInfo(data.orgSettings)
  const seller: SellerInfo = {
    ...defaultSeller,
    ...(data.seller || {}),
  }

  const grandTotal = Number(inv.amount) || 0

  const quote = oneRelation(data.order?.quotation)
  const fallbackDiscPercent = quote?.discount_percent != null ? Number(quote.discount_percent) : 0
  const fallbackTaxPercent =
    inv.tax_percent != null
      ? Number(inv.tax_percent)
      : quote?.tax_percent != null
        ? Number(quote.tax_percent)
        : 18

  const lines: CommonDocumentLine[] = (data.items || []).map((item) => {
    const product = oneRelation(item.product)
    const qty = Number(item.quantity) || 1
    const rate = Number(item.unit_price) || 0
    const discPercent =
      item.discount_percent != null
        ? Number(item.discount_percent)
        : fallbackDiscPercent
    const gstPercent =
      item.tax_percent != null
        ? Number(item.tax_percent)
        : fallbackTaxPercent

    const storedTaxable = item.taxable
    const lineGross = qty * rate
    const lineDiscount = (lineGross * discPercent) / 100
    // A stored taxable value wins: online-store lines are priced GST-inclusive, so qty x rate is not the taxable value.
    const lineTaxable = storedTaxable != null && Number(storedTaxable) > 0 ? round2(Number(storedTaxable)) : round2(lineGross - lineDiscount)

    const storedAmount =
      item.line_total != null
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

  // Totals: Use stored totals where available
  let subtotal: number
  if (inv.subtotal != null) {
    subtotal = Number(inv.subtotal)
  } else if (quote?.subtotal != null) {
    subtotal = Number(quote.subtotal)
  } else if (lines.length > 0) {
    subtotal = round2(lines.reduce((acc, l) => acc + l.quantity * l.rate, 0))
  } else {
    subtotal = grandTotal
  }

  let discountAmount: number
  if (inv.discount != null) {
    discountAmount = Number(inv.discount)
  } else if (quote?.discount_amount != null) {
    discountAmount = Number(quote.discount_amount)
  } else {
    discountAmount = round2(
      lines.reduce((acc, l) => acc + (l.quantity * l.rate * l.discountPercent) / 100, 0)
    )
  }

  const linesTaxable = round2(lines.reduce((acc, l) => acc + l.taxableAmount, 0))
  // The stored invoice taxable value (written with the GST split) wins over a recomputation.
  const taxableAmount =
    inv.taxable_amount != null && Number(inv.taxable_amount) > 0
      ? round2(Number(inv.taxable_amount))
      : lines.length > 0 && lines.some((l) => l.taxableAmount !== round2(l.quantity * l.rate * (1 - l.discountPercent / 100)))
        ? linesTaxable
        : round2(subtotal - discountAmount)

  // CGST/SGST or IGST if those fields exist on invoice else GST total
  let cgstAmount: number | undefined
  let sgstAmount: number | undefined
  let igstAmount: number | undefined
  let gstAmount = 0

  if (inv.cgst != null && inv.sgst != null) {
    cgstAmount = Number(inv.cgst)
    sgstAmount = Number(inv.sgst)
    gstAmount = round2(cgstAmount + sgstAmount)
  } else if (inv.igst != null) {
    igstAmount = Number(inv.igst)
    gstAmount = igstAmount
  } else if (inv.tax_amount != null) {
    gstAmount = Number(inv.tax_amount)
  } else if (quote?.tax_amount != null) {
    gstAmount = Number(quote.tax_amount)
  } else {
    gstAmount = round2(Math.max(0, grandTotal - taxableAmount))
  }

  const totals: CommonDocumentTotals = {
    subtotal,
    discountPercent: fallbackDiscPercent > 0 ? fallbackDiscPercent : undefined,
    discountAmount,
    taxableAmount,
    gstPercent: fallbackTaxPercent,
    gstAmount,
    cgstAmount,
    sgstAmount,
    igstAmount,
    grandTotal,
  }

  const docData: CommonDocumentData = {
    documentType: 'TAX INVOICE',
    documentNumber: inv.invoice_number,
    documentDate: formatDate(inv.invoice_date),
    dateLabel: 'Invoice Date',
    validityOrDueDateLabel: 'Due Date',
    validityOrDueDate: formatDate(inv.due_date),
    referenceLabel: data.order?.order_number ? 'Order No' : undefined,
    referenceValue: data.order?.order_number || null,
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
    notes: inv.notes || quote?.notes,
  }

  return await renderDocumentPdf(docData)
}
