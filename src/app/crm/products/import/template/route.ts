import { NextResponse } from 'next/server'
import { getProfile } from '@/lib/auth'

/**
 * Headers-only CSV template (opens in Excel and Google Sheets). No example row on purpose: an uploaded sample row
 * would create a real product. Column order follows the product sheet agreed with the team: SKU, name, category,
 * supplier, description, MRP, B2C selling price (price), B2B price, MOQ, visibility (sales_channel: b2b, b2c, both).
 * The field guide on /crm/products/import explains every column.
 */
const HEADERS = [
  'sku',
  'name',
  'category',
  'subcategory',
  'supplier',
  'description',
  'mrp',
  'price',
  'b2b_price',
  'moq',
  'sales_channel',
  'gst_percent',
  'supplier_cost',
  'hsn_code',
  'image_filename',
  'image_url',
  'catalogue_access',
  'companies',
  'colour',
  'size',
  'gender',
  'material',
  'extra_price',
  'status',
]

export async function GET() {
  const profile = await getProfile()
  if (!profile || (profile.role !== 'admin' && profile.role !== 'sales')) {
    return new NextResponse('Not permitted', { status: 403 })
  }
  return new NextResponse(`${HEADERS.join(',')}\r\n`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="robust-gifting-product-import-template.csv"',
      'Cache-Control': 'no-store',
    },
  })
}
