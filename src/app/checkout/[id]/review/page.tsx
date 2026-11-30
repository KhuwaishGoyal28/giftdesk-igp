import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatCurrency, isUuid } from '@/lib/utils'
import { asFormAction } from '@/lib/form-action'
import { applyPromoCode, initiatePayment, removePromoCode } from '../actions'
import { inclusiveSplit, gstRate } from '@/lib/checkout/pricing'

export default async function CheckoutReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string; promo?: string; promo_error?: string }>
}) {
  const { id } = await params
  const { error, promo, promo_error: promoError } = await searchParams
  if (!isUuid(id)) notFound()

  const admin = createAdminClient()
  if (!admin) notFound()

  const { data: checkout } = await admin.from('storefront_checkouts').select('*').eq('id', id).single()
  if (!checkout) notFound()
  if (checkout.order_id) redirect(`/checkout/${id}/confirmation`)

  const { data: items } = await admin
    .from('storefront_checkout_items')
    .select('*, product:products(name, image_url), variant:product_variants(colour, display_name)')
    .eq('checkout_id', id)

  const { data: settings } = await admin.from('org_settings').select('*').limit(1).maybeSingle()
  const defaultGst = gstRate(settings?.default_tax_percent)
  // Columns from migration 20261106; older checkouts (or before it is applied) simply have no breakup or promo.
  const promoSupported = 'promo_code' in checkout
  const appliedCode = typeof checkout.promo_code === 'string' ? checkout.promo_code : null
  const discount = Number(checkout.discount_amount) || 0
  const gstAmount = Number(checkout.gst_amount) || 0
  const taxable = Number(checkout.taxable_amount) || 0
  const hasBreakup = gstAmount > 0 && taxable > 0
  const billingCompany = typeof checkout.billing_company_name === 'string' ? checkout.billing_company_name : null

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <Link href="/checkout" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B4873A]">
        ← Back
      </Link>
      <h1 className="mt-4 font-serif text-2xl text-[#16152B] sm:text-3xl">Review your order</h1>

      {error ? <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}

      <div className="mt-6 divide-y divide-[#E6DCCD] rounded-2xl border border-[#E8DECE]">
        {(items || []).map((item) => {
          const product = Array.isArray(item.product) ? item.product[0] : item.product
          const variant = Array.isArray(item.variant) ? item.variant[0] : item.variant
          return (
            <div key={item.id} className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-[#16152B]">{product?.name || 'Product'}</p>
                <p className="text-sm text-[#6A6676]">
                  {item.quantity} × {formatCurrency(item.unit_price)}
                </p>
              </div>
              {variant?.colour || item.size ? (
                <p className="mt-1 text-xs text-[#6A6676]">
                  {[variant?.colour ? `Colour: ${variant.display_name || variant.colour}` : '', item.size ? `Size: ${item.size}` : ''].filter(Boolean).join(' · ')}
                </p>
              ) : null}
              <div className="mt-1 flex items-baseline justify-between gap-3">
                <p className="text-[11px] text-[#6A6676]">
                  {(() => {
                    const rate = gstRate(item.gst_percent, defaultGst)
                    const split = inclusiveSplit(Number(item.line_total) || 0, rate)
                    return `Incl. GST ${rate}%: base ${formatCurrency(split.base)} + GST ${formatCurrency(split.gst)}`
                  })()}
                </p>
                <p className="text-sm font-semibold text-[#16152B]">{formatCurrency(item.line_total)}</p>
              </div>
            </div>
          )
        })}
      </div>

      {promoSupported ? (
        <div className="mt-6 rounded-2xl border border-[#E8DECE] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#16152B]">Promo code</p>
          {appliedCode ? (
            <form action={asFormAction(removePromoCode)} className="mt-3 flex items-center justify-between gap-3 text-sm">
              <input type="hidden" name="checkout_id" value={id} />
              <span>
                <span className="font-mono font-semibold text-[#16152B]">{appliedCode}</span>
                <span className="ml-2 text-emerald-700">−{formatCurrency(discount)}</span>
              </span>
              <button type="submit" className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B4873A] hover:underline">
                Remove
              </button>
            </form>
          ) : (
            <form action={asFormAction(applyPromoCode)} className="mt-3 flex gap-2">
              <input type="hidden" name="checkout_id" value={id} />
              <label htmlFor="promo-code" className="sr-only">Promo code</label>
              <input
                id="promo-code"
                name="promo_code"
                maxLength={30}
                autoComplete="off"
                placeholder="Enter code"
                className="min-h-11 min-w-0 flex-1 border border-[#E8DECE] bg-white px-3 text-sm uppercase outline-none focus:border-[#16152B]"
              />
              <button type="submit" className="min-h-11 shrink-0 border border-[#16152B] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B4873A] hover:bg-[#F3EADB]">
                Apply
              </button>
            </form>
          )}
          {promoError ? <p role="alert" className="mt-2 text-xs text-red-700">{promoError}</p> : null}
          {promo === 'applied' && appliedCode ? <p className="mt-2 text-xs text-emerald-700">Promo code applied.</p> : null}
        </div>
      ) : null}

      <div className="mt-6 space-y-2 rounded-2xl border border-[#E8DECE] bg-[#F3EADB] p-4 text-sm">
        <div className="flex justify-between">
          <span className="text-[#6A6676]">Items (incl. GST)</span>
          <span>{formatCurrency(checkout.subtotal)}</span>
        </div>
        {discount > 0 ? (
          <div className="flex justify-between text-emerald-700">
            <span>Promo discount{appliedCode ? ` (${appliedCode})` : ''}</span>
            <span>−{formatCurrency(discount)}</span>
          </div>
        ) : null}
        <div className="flex justify-between">
          <span className="text-[#6A6676]">Shipping</span>
          <span>{Number(checkout.delivery_charge) > 0 ? formatCurrency(checkout.delivery_charge) : 'Free'}</span>
        </div>
        {checkout.tax_amount > 0 ? (
          <div className="flex justify-between">
            <span className="text-[#6A6676]">Tax</span>
            <span>{formatCurrency(checkout.tax_amount)}</span>
          </div>
        ) : null}
        <div className="flex justify-between border-t border-[#E8DECE] pt-2 text-base font-semibold text-[#16152B]">
          <span>Total</span>
          <span>{formatCurrency(checkout.total_amount)}</span>
        </div>
        {hasBreakup ? (
          <div className="space-y-1 border-t border-dashed border-[#E8DECE] pt-2 text-xs text-[#6A6676]">
            <p className="font-semibold text-[#16152B]">GST breakup (prices include GST)</p>
            <div className="flex justify-between">
              <span>Base price</span>
              <span>{formatCurrency(taxable)}</span>
            </div>
            <div className="flex justify-between">
              <span>GST</span>
              <span>{formatCurrency(gstAmount)}</span>
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#6A6676]">All prices include GST.</p>
        )}
      </div>

      {billingCompany ? (
        <div className="mt-6 rounded-2xl border border-[#E8DECE] p-4 text-sm text-[#6A6676]">
          <p className="font-semibold text-[#16152B]">GST invoice to</p>
          <p className="mt-1">{billingCompany}</p>
          {checkout.billing_gstin ? <p>GSTIN: {checkout.billing_gstin}</p> : null}
          {checkout.billing_address ? <p>{checkout.billing_address}</p> : null}
          {checkout.billing_state ? <p>{checkout.billing_state}</p> : null}
        </div>
      ) : null}

      <div className="mt-6 rounded-2xl border border-[#E8DECE] p-4 text-sm text-[#6A6676]">
        <p className="font-semibold text-[#16152B]">Deliver to</p>
        <p className="mt-1">{checkout.customer_name}</p>
        <p>{checkout.delivery_address_line}</p>
        <p>
          {checkout.delivery_city}
          {checkout.delivery_state ? `, ${checkout.delivery_state}` : ''} {checkout.delivery_postal_code || ''}
        </p>
        <p>{checkout.customer_email} · {checkout.customer_phone}</p>
      </div>

      <form action={asFormAction(initiatePayment)} className="mt-8">
        <input type="hidden" name="checkout_id" value={id} />
        <button
          type="submit"
          className="inline-flex min-h-11 w-full items-center justify-center bg-[#16152B] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#24233F]"
        >
          Pay {formatCurrency(checkout.total_amount)}
        </button>
      </form>
    </div>
  )
}
