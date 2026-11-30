import Link from 'next/link'
import { BackButton } from '@/components/ui/back-button'
import { requireStaff } from '@/lib/auth'
import { CatalogueCsvImporter } from '../CatalogueCsvImporter'

const FIELD_GUIDE = [
  { column: 'sku', meaning: 'Product code. Required, unique. Colour rows of one product share it (e.g. BTL-100-BLACK groups under BTL-100).', example: 'BTL-100' },
  { column: 'name', meaning: 'Product name. Required.', example: 'Steel Bottle 750 ml' },
  { column: 'category', meaning: 'Existing category. Required.', example: 'Drinkware' },
  { column: 'subcategory', meaning: 'Product type within the category (used for the corporate “shop by type” filter).', example: 'Bottles' },
  { column: 'supplier', meaning: 'Existing supplier name. Internal only.', example: 'Milton' },
  { column: 'description', meaning: 'Shown to customers.', example: 'Double-wall, keeps drinks cold for 24 h' },
  { column: 'mrp', meaning: 'Maximum retail price (reference). Optional; not lower than the selling price.', example: '999' },
  { column: 'price', meaning: 'B2C selling price, GST-inclusive. Required.', example: '749' },
  { column: 'b2b_price', meaning: 'Corporate price shown in the client portal and used in quotations. Leave empty to use the selling price.', example: '520' },
  { column: 'moq', meaning: 'Minimum order quantity for corporate orders.', example: '50' },
  { column: 'sales_channel', meaning: 'Where it is shown: b2b (corporate only), b2c (online store only) or both. Empty = both.', example: 'b2b' },
  { column: 'gst_percent', meaning: 'GST rate. Empty = the default rate in Settings.', example: '18' },
  { column: 'supplier_cost', meaning: 'Internal cost. Never shown to customers.', example: '410' },
  { column: 'hsn_code', meaning: 'HSN code printed on invoices.', example: '7323' },
  { column: 'image_filename / image_url', meaning: 'Photo file names (attach the files) or public URLs; several allowed, separated by “;”.', example: 'btl-100-1.jpg;btl-100-2.jpg' },
  { column: 'catalogue_access, companies', meaning: 'all, selected (with company names separated by “;”) or none. Admin only.', example: 'selected / Wipro;Nexora' },
  { column: 'colour, size, gender, material, extra_price', meaning: 'Variant details; extra_price is added to the price for that colour.', example: 'Black / 0' },
  { column: 'status', meaning: 'active or discontinued. Empty = active.', example: 'active' },
]

export default async function ImportProductsPage() {
  await requireStaff(['admin', 'sales'])

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <BackButton href="/crm/products" label="Back to Products" />
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Import catalogue CSV</h1>
        <p className="text-xs text-gray-500 mt-1">
          Manual product creation remains available.{' '}
          <Link href="/crm/products/new" className="text-[#9C7A33] font-semibold hover:underline">
            Add a product
          </Link>
        </p>
      </div>
      <section className="rounded-2xl border border-gray-200 bg-white p-5 text-xs text-gray-700 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-gray-900">How to upload</h2>
          <a href="/crm/products/import/template" download className="rounded-lg border px-3 py-2 font-semibold text-[#9C7A33] hover:bg-gray-50">
            Download CSV template
          </a>
        </div>
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>Download the template and fill one row per product (one row per colour for colour variants, sharing the same SKU).</li>
          <li>Required columns: <strong>name, sku, price, category</strong>. Optional: <strong>b2b_price</strong> (corporate price), <strong>sales_channel</strong> (b2b / b2c / both), <strong>gst_percent</strong>. Category and subcategory must already exist; a subcategory must belong to its category.</li>
          <li>Choose the CSV, check that each column is mapped correctly, and optionally attach the product photos referenced in <em>image_filename</em>.</li>
          <li>Click <strong>Validate</strong> first. It is a dry run: it lists every row that would fail and why, and changes nothing.</li>
          <li>Fix the CSV and re-validate until clean, then import. Existing SKUs are only overwritten if &ldquo;overwrite&rdquo; is ticked; SKUs are matched exactly.</li>
          <li>MRP is a separate column and is never used as the selling price. Supplier cost and supplier name are internal and never shown to clients.</li>
        </ol>
        <details className="rounded-lg border border-gray-200 p-3">
          <summary className="cursor-pointer font-semibold text-gray-900">Field guide: what goes in each column</summary>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[36rem] text-left">
              <thead>
                <tr className="border-b text-gray-500">
                  <th className="py-1.5 pr-3 font-semibold">Column</th>
                  <th className="py-1.5 pr-3 font-semibold">Meaning</th>
                  <th className="py-1.5 font-semibold">Example</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {FIELD_GUIDE.map((row) => (
                  <tr key={row.column}>
                    <td className="py-1.5 pr-3 font-mono text-[11px] text-gray-900">{row.column}</td>
                    <td className="py-1.5 pr-3">{row.meaning}</td>
                    <td className="py-1.5 font-mono text-[11px] text-gray-500">{row.example}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
      <CatalogueCsvImporter />
    </div>
  )
}
