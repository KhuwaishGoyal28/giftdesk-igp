import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isMissingColumnError } from '@/lib/supabase/tolerant'
import { isUuid, oneRelation } from '@/lib/utils'
import { generateInvoicePdf } from '@/lib/documents/invoice-pdf'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  if (!isUuid(id)) {
    return new NextResponse('Invoice not found', { status: 404 })
  }

  const supabase = await createClient()

  // RLS will return the invoice only if authenticated as finance/management or the client company
  const { data: invoice, error: invoiceError } = await supabase
    .from('invoices')
    // '*': the GST split and buyer columns are printed when they exist (buyer columns arrive with migration 20261106).
    .select(`
      *,
      company:companies(id, name, gst_number, address, city, state, country),
      order:orders(
        id,
        order_number,
        quotation_id,
        quotation:quotations(
          id,
          quotation_number,
          subtotal,
          discount_percent,
          discount_amount,
          tax_percent,
          tax_amount,
          total,
          notes
        )
      )
    `)
    .eq('id', id)
    .maybeSingle()

  if (invoiceError || !invoice) {
    return new NextResponse('Invoice not found', { status: 404 })
  }

  const order = oneRelation(invoice.order)
  const quotation = order ? oneRelation(order.quotation) : null

  // Fetch line items: order_items or quotation_items.
  // Tax / discount columns arrive with migration 20261103; retry without them so a B2C invoice
  // still lists the order lines when that migration has not been applied.
  const loadOrderItems = async (orderId: string) => {
    const first = await supabase
      .from('order_items')
      .select('id, description, quantity, unit_price, discount_percent, tax_percent, taxable, line_total, product:products(id, name, sku, hsn_code)')
      .eq('order_id', orderId)
    if (!isMissingColumnError(first.error)) return first
    return supabase
      .from('order_items')
      .select('id, description, quantity, unit_price, line_total, product:products(id, name, sku, hsn_code)')
      .eq('order_id', orderId)
  }
  const loadQuoteItems = async (quotationId: string) => {
    const first = await supabase
      .from('quotation_items')
      .select('id, description, quantity, unit_price, discount_percent, tax_percent, line_total, product:products(id, name, sku, hsn_code)')
      .eq('quotation_id', quotationId)
    if (!isMissingColumnError(first.error)) return first
    return supabase
      .from('quotation_items')
      .select('id, description, quantity, unit_price, line_total, product:products(id, name, sku, hsn_code)')
      .eq('quotation_id', quotationId)
  }
  const [{ data: orderItems }, { data: quoteItems }, { data: orgSettings }] = await Promise.all([
    invoice.order_id ? loadOrderItems(invoice.order_id) : Promise.resolve({ data: null }),
    quotation?.id ? loadQuoteItems(quotation.id) : Promise.resolve({ data: null }),
    supabase
      .from('org_settings')
      .select('organisation_name')
      .maybeSingle(),
  ])

  // The invoice's own lines (written with the GST split when the invoice was raised) are the most exact source;
  // then order items, then quotation items.
  const { data: invoiceLines } = await supabase
    .from('invoice_items')
    .select('id, description, hsn_code, qty, unit_price, discount, taxable, gst_percent, total')
    .eq('invoice_id', invoice.id)
    .order('created_at')
  const fromInvoiceLines = (invoiceLines || []).map((line) => {
    const gross = (Number(line.qty) || 1) * (Number(line.unit_price) || 0)
    return {
      id: line.id as string,
      description: line.description as string,
      quantity: Number(line.qty) || 1,
      unit_price: Number(line.unit_price) || 0,
      discount_percent: gross > 0 ? Math.round(((Number(line.discount) || 0) / gross) * 10000) / 100 : 0,
      tax_percent: Number(line.gst_percent) || 0,
      taxable: Number(line.taxable) || 0,
      line_total: Number(line.total) || 0,
      product: { hsn_code: (line.hsn_code as string | null) || null },
    }
  })
  const items =
    fromInvoiceLines.length > 0 ? fromInvoiceLines : (orderItems && orderItems.length > 0) ? orderItems : (quoteItems || [])

  const crmCompany = oneRelation(invoice.company) || { name: 'Client' }
  // An online customer who asked for a GST invoice in their company's name is billed as that company.
  const company = invoice.buyer_name
    ? {
        ...crmCompany,
        name: String(invoice.buyer_name),
        gst_number: (invoice.buyer_gstin as string | null) || null,
        address: (invoice.buyer_address as string | null) || null,
        city: null,
        state: (invoice.buyer_state as string | null) || null,
      }
    : crmCompany
  const hasSplit = Number(invoice.cgst_amount) > 0 || Number(invoice.sgst_amount) > 0 || Number(invoice.igst_amount) > 0

  const pdfBytes = await generateInvoicePdf({
    invoice: {
      ...invoice,
      ...(hasSplit
        ? Number(invoice.igst_amount) > 0
          ? { igst: Number(invoice.igst_amount) }
          : { cgst: Number(invoice.cgst_amount), sgst: Number(invoice.sgst_amount) }
        : {}),
    },
    company,
    order,
    items,
    orgSettings,
  })

  const filename = `${invoice.invoice_number || 'invoice'}.pdf`

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
