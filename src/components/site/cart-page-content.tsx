'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Lock, Minus, Plus, Trash2, ShoppingBag, Truck } from 'lucide-react'
import { formatCurrency } from '@/lib/utils'
import { productPlaceholder } from '@/lib/placeholder-media'
import { ProductImage } from '@/components/ui/product-image'
import { type CartItem, readCart, writeCart, updateCartQuantity, removeFromCart, cartSubtotal, CART_EVENT } from '@/lib/site/cart'
import { refreshCartPrices, type CartPriceCheck } from '@/app/cart/actions'
import { deliveryChargeFor, describeShippingSlabs } from '@/lib/checkout/delivery'
import { BULK_ENQUIRY_THRESHOLD } from '@/lib/site/bulk-enquiry'
import { BulkEnquiryButton } from '@/components/site/bulk-enquiry-button'
import { QuoteDialog } from '@/components/store/quote-dialog'
import { CartQuoteForm } from '@/components/site/cart-checkout-forms'

const MAX_QTY = 999

/**
 * The cart is a personalized-gifts-only feature (corporate stays on its
 * existing per-product Request a Quote flow). The whole cart can also be sent
 * as a quote request (same public enquiry action, recorded as a CRM lead). "Place Order" hands off to
 * /checkout, which creates a real checkout + (after payment) a real order —
 * see src/app/checkout/**.
 */
export function CartPageContent() {
  const [items, setItems] = useState<CartItem[]>([])
  const [hydrated, setHydrated] = useState(false)
  const [check, setCheck] = useState<CartPriceCheck | null>(null)

  useEffect(() => {
    const sync = () => setItems(readCart())
    sync()
    setHydrated(true)
    window.addEventListener('storage', sync)
    window.addEventListener(CART_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CART_EVENT, sync)
    }
  }, [])

  // Re-price against the database whenever the set of lines changes (not on
  // quantity changes - price per unit doesn't depend on quantity).
  const lineSignature = items.map((i) => `${i.lineId}:${i.id}:${i.variantId || ''}`).join('|')
  useEffect(() => {
    if (!hydrated || !lineSignature) return
    let cancelled = false
    const current = readCart()
    refreshCartPrices(current.map((i) => ({ lineId: i.lineId, id: i.id, variantId: i.variantId })))
      .then((result) => {
        if (cancelled) return
        setCheck(result)
        const byLine = new Map(result.lines.map((l) => [l.lineId, l]))
        const latest = readCart()
        const changed = latest.some((row) => {
          const l = byLine.get(row.lineId)
          return l?.available && l.unitPrice != null && l.unitPrice !== row.price
        })
        if (changed) {
          writeCart(latest.map((row) => {
            const l = byLine.get(row.lineId)
            return l?.available && l.unitPrice != null ? { ...row, price: l.unitPrice } : row
          }))
        }
      })
      .catch(() => {
        // Price check is advisory; checkout still re-prices server-side.
      })
    return () => {
      cancelled = true
    }
  }, [hydrated, lineSignature])

  if (!hydrated) return null

  if (items.length === 0) {
    return (
      <div className="rounded-[24px] border border-dashed border-[var(--rg-line)] bg-white px-6 py-16 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--rg-sand)] text-[var(--rg-gold-ink)]">
          <ShoppingBag size={24} />
        </span>
        <p className="mt-4 font-serif text-[26px] text-[var(--rg-ink)]">Your cart is empty</p>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-[var(--rg-muted)]">Add gifts from the shop, then come back here to check out or ask for a quote.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/personalized/catalogue" className="rounded-full bg-[var(--rg-ink)] px-6 py-3 text-[13.5px] font-medium text-white hover:bg-[var(--rg-ink-2)]">Shop gifts</Link>
          <Link href="/request-quote" className="rounded-full border border-[var(--rg-line)] bg-white px-6 py-3 text-[13.5px] font-medium text-[var(--rg-ink)] hover:border-[var(--rg-ink)]">Request a corporate quote</Link>
        </div>
      </div>
    )
  }

  const subtotal = cartSubtotal()
  const lineStatus = new Map((check?.lines || []).map((l) => [l.lineId, l]))
  const unavailableCount = items.filter((i) => lineStatus.get(i.lineId)?.available === false).length
  const freeAbove = check?.freeDeliveryAbove ?? null
  const unitCount = items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0)
  const deliveryCharge = check
    ? deliveryChargeFor(subtotal, { delivery_charge: check.deliveryCharge, free_delivery_above: freeAbove, shipping_slabs: check.shippingSlabs }, unitCount)
    : null
  const total = deliveryCharge != null ? subtotal + deliveryCharge : subtotal
  const slabRows = check?.shippingSlabs?.length ? describeShippingSlabs(check.shippingSlabs) : []

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_380px]">
      <div>
        <div className="flex items-center justify-between border-b border-[var(--rg-line)] pb-3 text-[13px] text-[var(--rg-muted)]">
          <span>
            {items.length} {items.length === 1 ? 'gift' : 'gifts'} · {unitCount} {unitCount === 1 ? 'piece' : 'pieces'}
          </span>
          <Link href="/personalized/catalogue" className="font-medium text-[var(--rg-ink)] hover:text-[var(--rg-gold-ink)]">Continue shopping</Link>
        </div>
        <ul className="divide-y divide-[var(--rg-line)]">
          {items.map((item) => {
            const status = lineStatus.get(item.lineId)
            const mrp = status?.mrp
            return (
              <li key={item.lineId} className="flex gap-4 py-5">
                <Link href={`/personalized/product/${item.id}`} className="relative block h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-[var(--rg-sand)] sm:h-28 sm:w-28">
                  <ProductImage thumb src={item.image_url} placeholder={productPlaceholder(item)} alt={item.name} size="sm" fit="cover" sizes="112px" className="absolute inset-0 h-full w-full" />
                </Link>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      {item.category_name ? <p className="text-[10.5px] font-medium uppercase tracking-[0.14em] text-[var(--rg-gold-ink)]">{item.category_name}</p> : null}
                      <Link href={`/personalized/product/${item.id}`} className="mt-0.5 block truncate text-[15px] font-medium text-[var(--rg-ink)] hover:text-[var(--rg-gold-ink)]">{item.name}</Link>
                      {status?.available === false ? (
                        <p role="alert" className="mt-1 text-[12.5px] font-medium text-[var(--rg-berry)]">No longer available — please remove this item to continue.</p>
                      ) : (
                        <>
                        {item.variantColour || item.size || item.personalisation ? (
                          <p className="mt-1 text-[12.5px] text-[var(--rg-muted)]">
                            {[item.variantColour ? `Colour: ${item.variantColour}` : '', item.size ? `Size: ${item.size}` : ''].filter(Boolean).join(' · ')}
                            {(item.variantColour || item.size) && item.personalisation ? ' · ' : ''}
                            {item.personalisation ? <>Message: <span className="text-[var(--rg-ink)]">&ldquo;{item.personalisation}&rdquo;</span></> : null}
                          </p>
                        ) : null}
                        <p className="mt-1 text-[13px] text-[var(--rg-muted)]">
                          {formatCurrency(item.price)} each
                          {mrp != null && item.price != null && mrp > item.price ? <span className="ml-1.5 line-through">{formatCurrency(mrp)}</span> : null}
                        </p>
                        </>
                      )}
                    </div>
                    <p className="shrink-0 text-[15px] font-semibold text-[var(--rg-ink)]">{formatCurrency((Number(item.price) || 0) * (Number(item.quantity) || 0))}</p>
                  </div>
                  <div className="mt-auto flex items-center justify-between pt-3">
                    <div className="inline-flex items-center rounded-full border border-[var(--rg-line)] bg-white">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => {
                          updateCartQuantity(item.lineId, item.quantity - 1)
                          setItems(readCart())
                        }}
                        className="flex h-9 w-9 items-center justify-center text-[var(--rg-muted)] hover:text-[var(--rg-ink)] disabled:opacity-40"
                        disabled={item.quantity <= 1}
                      >
                        <Minus size={13} />
                      </button>
                      <span className="w-9 text-center text-[13.5px] font-medium">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => {
                          updateCartQuantity(item.lineId, Math.min(MAX_QTY, item.quantity + 1))
                          setItems(readCart())
                        }}
                        disabled={item.quantity >= MAX_QTY}
                        className="flex h-9 w-9 items-center justify-center text-[var(--rg-muted)] hover:text-[var(--rg-ink)] disabled:opacity-40"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        removeFromCart(item.lineId)
                        setItems(readCart())
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12.5px] text-[var(--rg-muted)] hover:bg-[var(--rg-sand)] hover:text-[var(--rg-berry)]"
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                  {(Number(item.quantity) || 0) >= BULK_ENQUIRY_THRESHOLD ? (
                    // Bulk quantity of one product: offer a quote for exactly this product and quantity.
                    <div className="mt-3 flex flex-col gap-2.5 rounded-2xl bg-[var(--rg-gold-soft)] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-[12.5px] leading-snug text-[var(--rg-ink)]">
                        <span className="font-medium">{item.quantity} pieces of this gift?</span> Get bulk pricing for this gift.
                      </p>
                      <BulkEnquiryButton
                        productId={item.id}
                        productName={[item.name, item.variantColour, item.size ? `Size ${item.size}` : null].filter(Boolean).join(' — ')}
                        defaultQuantity={Number(item.quantity) || BULK_ENQUIRY_THRESHOLD}
                        variant="link"
                        label={`Request a quote for ${item.quantity} pcs`}
                        linkClassName="inline-flex min-h-10 shrink-0 items-center justify-center rounded-full bg-[var(--rg-ink)] px-4 text-[12.5px] font-medium text-white hover:bg-[var(--rg-ink-2)]"
                      />
                    </div>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <aside className="h-fit space-y-4 lg:sticky lg:top-[156px]">
        <div className="space-y-3 rounded-[24px] bg-white p-6 ring-1 ring-[var(--rg-line)]">
          <p className="font-serif text-[22px] text-[var(--rg-ink)]">Order summary</p>
          <div className="flex items-center justify-between text-[14px]">
            <span className="text-[var(--rg-muted)]">Subtotal</span>
            <span className="font-medium text-[var(--rg-ink)]">{formatCurrency(subtotal)}</span>
          </div>
          <div className="flex items-center justify-between text-[14px]">
            <span className="inline-flex items-center gap-1.5 text-[var(--rg-muted)]"><Truck size={15} /> Shipping</span>
            <span className="font-medium text-[var(--rg-ink)]">{deliveryCharge == null ? 'Calculating…' : deliveryCharge > 0 ? formatCurrency(deliveryCharge) : 'Free'}</span>
          </div>
          {slabRows.length > 0 ? (
            <div className="rounded-xl bg-[var(--rg-sand)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--rg-muted)]">
              <p className="font-medium text-[var(--rg-ink)]">Standard shipping</p>
              <p>{slabRows.map((row) => `${row.label} ${formatCurrency(row.charge)}`).join(' · ')}</p>
            </div>
          ) : null}
          {freeAbove != null && deliveryCharge != null && deliveryCharge > 0 ? (
            <p className="text-[12px] text-[var(--rg-sage)]">Add {formatCurrency(Math.max(0, freeAbove - subtotal))} more for free delivery.</p>
          ) : null}
          <div className="flex items-center justify-between border-t border-[var(--rg-line)] pt-3">
            <span className="text-[15px] font-medium text-[var(--rg-ink)]">Total</span>
            <span className="text-[22px] font-semibold text-[var(--rg-ink)]">{formatCurrency(total)}</span>
          </div>
          <p className="text-[12px] text-[var(--rg-muted)]">Prices include GST. Have a promo code? Add it on the last step, before payment.</p>

          {unavailableCount > 0 ? (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[12.5px] text-red-700">
              Remove {unavailableCount === 1 ? 'the unavailable item' : `the ${unavailableCount} unavailable items`} to continue.
            </p>
          ) : (
            <Link href="/checkout" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--rg-ink)] text-[14px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
              <Lock size={15} /> Proceed to checkout
            </Link>
          )}
          <p className="text-center text-[11.5px] text-[var(--rg-muted)]">Final total, including shipping, is confirmed at checkout before payment.</p>
        </div>

        <div className="rounded-[24px] bg-[var(--rg-ink)] p-6 text-white">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-2)]">Buying in bulk or for a company?</p>
          <p className="mt-1.5 font-serif text-[20px] leading-snug">Get a quote for this cart instead</p>
          <p className="mt-2 text-[13px] leading-relaxed text-white/70">
            We send pricing for your quantities and delivery dates. No payment needed to ask.
          </p>
          <div className="mt-4">
            <QuoteDialog
              label="Request a quote for this cart"
              title="Your cart"
              subtitle={`${items.length} ${items.length === 1 ? 'gift' : 'gifts'} · ${unitCount} pieces`}
              variant="outline"
              className="w-full border-white/25 bg-white text-[var(--rg-ink)]"
            >
              {/* Existing cart-quote action: every line itemised on one CRM lead. */}
              <CartQuoteForm items={items} />
            </QuoteDialog>
          </div>
        </div>
      </aside>
    </div>
  )
}
