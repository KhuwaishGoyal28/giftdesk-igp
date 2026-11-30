import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isUuid, oneRelation } from '@/lib/utils'
import { generateQuotationPdf } from '@/lib/documents/quotation-pdf'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  if (!isUuid(id)) {
    return new NextResponse('Quotation not found', { status: 404 })
  }

  const supabase = await createClient()

  // RLS will return the row only if authenticated as authorized staff or as the client company owner
  const { data: quote, error: quoteError } = await supabase
    .from('quotations')
    .select(`
      id,
      quotation_number,
      created_at,
      valid_until,
      subtotal,
      discount_percent,
      discount_amount,
      tax_percent,
      tax_amount,
      total,
      notes,
      company:companies(id, name, gst_number, address, city, state, country),
      contact:contacts(id, full_name, email, phone)
    `)
    .eq('id', id)
    .maybeSingle()

  if (quoteError || !quote) {
    return new NextResponse('Quotation not found', { status: 404 })
  }

  const [{ data: items }, { data: orgSettings }] = await Promise.all([
    supabase
      .from('quotation_items')
      .select('id, description, quantity, unit_price, discount_percent, tax_percent, line_total, client_decision, product:products(id, name, sku, hsn_code)')
      .eq('quotation_id', quote.id),
    supabase
      .from('org_settings')
      .select('organisation_name')
      .maybeSingle(),
  ])

  // Filter out rejected items if client decided
  const activeItems = (items || []).filter(
    (item: { client_decision?: string | null }) => item.client_decision !== 'rejected'
  )

  const company = oneRelation(quote.company) || { name: 'Client' }
  const contact = oneRelation(quote.contact)

  const pdfBytes = await generateQuotationPdf({
    quotation: quote,
    company,
    contact,
    items: activeItems.length > 0 ? activeItems : items || [],
    orgSettings,
  })

  const filename = `${quote.quotation_number || 'quotation'}.pdf`

  return new Response(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
