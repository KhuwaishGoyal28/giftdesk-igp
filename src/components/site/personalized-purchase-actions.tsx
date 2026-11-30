'use client'

import { useEffect, useRef, useState } from 'react'
import { Gift, Minus, Plus, ReceiptText, ShieldCheck, Truck } from 'lucide-react'
import { AddToCartControl } from '@/components/site/add-to-cart-control'
import { WishlistHeartButton } from '@/components/site/wishlist-heart-button'
import { useProductDetail } from '@/components/site/product-detail-view'
import { BulkEnquiryButton } from '@/components/site/bulk-enquiry-button'
import { PriceDisplay } from '@/components/site/price-display'
import { BULK_ENQUIRY_THRESHOLD } from '@/lib/site/bulk-enquiry'
import { PERSONALISATION_MAX } from '@/lib/site/cart'

type Product = {
  id: string
  sku: string
  name: string
  price: number | null
  mrp?: number | null
  image_url: string | null
  category_name: string | null
}

const MAX_QTY = 999

/**
 * Personal product page actions: quantity + Add to cart, Bulk enquiry, an optional name/message for products that
 * allow personalisation (saved with the cart line), the delivery line, a trust row and the wishlist. On phones a
 * sticky bottom bar with the price and Add to cart appears once the main button has scrolled out of view.
 */
export function PersonalizedPurchaseActions({ product, personalisable = false, deliveryLine }: { product: Product; personalisable?: boolean; deliveryLine: string }) {
  // The colour picked in ColorSelectorSlot (same ProductDetailProvider) must go into the cart line.
  const { variants, selectedId, selectedSize, ensureSize } = useProductDetail()
  const selectedVariant = variants.find((v) => v.id === selectedId) || variants[0] || null
  const [quantity, setQuantity] = useState(1)
  const [message, setMessage] = useState('')
  const [barVisible, setBarVisible] = useState(false)
  const mainActions = useRef<HTMLDivElement>(null)
  const { mrp, ...cartBase } = product
  const cartProduct = {
    ...cartBase,
    variantId: selectedVariant?.id ?? null,
    variantColour: selectedVariant?.colour ?? null,
    size: selectedSize,
    personalisation: personalisable ? message : null,
  }
  const delivery = deliveryLine
  const purchasable = product.price != null && product.price > 0

  // Show the mobile bar only while the main Add to cart button is off screen.
  useEffect(() => {
    const node = mainActions.current
    if (!node) return
    // A scroll check (not IntersectionObserver), so a fast jump past the button is never missed.
    let frame = 0
    const check = () => {
      frame = 0
      setBarVisible(node.getBoundingClientRect().bottom < 0)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check)
    }
    check()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  const clampQty = (value: number) => Math.min(MAX_QTY, Math.max(1, Math.round(value) || 1))
  const setQty = (value: number) => setQuantity(clampQty(value))
  // Functional updates, so two very fast taps both count.
  const stepQty = (delta: number) => setQuantity((q) => clampQty(q + delta))

  return (
    <div className="space-y-4">
      {personalisable ? (
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium text-[var(--rg-ink)]">Name or message (optional)</span>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value.slice(0, PERSONALISATION_MAX))}
            maxLength={PERSONALISATION_MAX}
            placeholder="e.g. Happy birthday, Asha"
            className="h-12 w-full rounded-xl border border-[var(--rg-line)] bg-white px-4 text-[14px] text-[var(--rg-ink)] outline-none placeholder:text-[var(--rg-muted)]/70 focus:border-[var(--rg-gold)] focus:ring-2 focus:ring-[var(--rg-gold-2)]/30"
          />
          <span className="mt-1 block text-right text-[11.5px] text-[var(--rg-muted)]">
            {message.length}/{PERSONALISATION_MAX}
          </span>
        </label>
      ) : null}

      <div ref={mainActions} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex gap-2">
          <div className="inline-flex h-12 shrink-0 items-center rounded-full border border-[var(--rg-line)] bg-white" role="group" aria-label="Quantity">
            <button type="button" aria-label="Decrease quantity" disabled={quantity <= 1} onClick={() => stepQty(-1)} className="flex h-12 w-10 items-center justify-center text-[var(--rg-muted)] hover:text-[var(--rg-ink)] disabled:opacity-40">
              <Minus size={14} />
            </button>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_QTY}
              value={quantity}
              onChange={(e) => setQty(Number(e.target.value))}
              aria-label="Quantity"
              className="w-10 appearance-none bg-transparent text-center text-[14px] font-medium text-[var(--rg-ink)] outline-none [-moz-appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button type="button" aria-label="Increase quantity" disabled={quantity >= MAX_QTY} onClick={() => stepQty(1)} className="flex h-12 w-10 items-center justify-center text-[var(--rg-muted)] hover:text-[var(--rg-ink)] disabled:opacity-40">
              <Plus size={14} />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <AddToCartControl product={cartProduct} quantity={quantity} canAdd={ensureSize} />
          </div>
        </div>
        <BulkEnquiryButton
          productId={product.id}
          productName={[product.name, selectedVariant?.colour, selectedSize ? `Size ${selectedSize}` : null].filter(Boolean).join(' — ')}
          label="Bulk enquiry"
          variant="link"
          linkClassName="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[#16152B] bg-white px-6 text-[14px] font-medium text-[#16152B] transition hover:bg-[#16152B] hover:text-white"
        />
      </div>

      {delivery ? (

      <p className="flex items-center gap-2 text-[13.5px] text-[var(--rg-ink)]">
        <Truck size={16} className="shrink-0 text-[var(--rg-gold-ink)]" aria-hidden="true" />
        {delivery}

      </p>

      ) : null}

      <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-[var(--rg-line)] py-3 text-[12.5px] text-[var(--rg-muted)]" aria-label="Why buy here">
        {[
          { icon: Gift, label: 'Gift-ready packing' },
          { icon: ReceiptText, label: 'GST invoice' },
          { icon: ShieldCheck, label: 'Secure payment' },
        ].map((item) => (
          <li key={item.label} className="inline-flex items-center gap-1.5">
            <item.icon size={15} className="text-[var(--rg-gold-ink)]" aria-hidden="true" />
            {item.label}
          </li>
        ))}
      </ul>

      <p className="text-[12.5px] text-[#6A6676]">Buying {BULK_ENQUIRY_THRESHOLD} or more? Use Bulk enquiry for better pricing.</p>
      <div className="sm:w-56">
        <WishlistHeartButton variant="detail" product={cartBase} />
      </div>

      {/* Mobile sticky bar: price + Add to cart */}
      {purchasable ? (
        <div
          aria-hidden={!barVisible}
          className={`fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-[var(--rg-line)] bg-white/95 px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-18px_rgba(22,21,43,.5)] backdrop-blur transition-transform duration-300 lg:hidden ${barVisible ? 'translate-y-0' : 'pointer-events-none translate-y-full'}`}
        >
          <div className="min-w-0">
            <PriceDisplay price={product.price} mrp={mrp} size="sm" />
            {quantity > 1 ? <p className="text-[11.5px] text-[var(--rg-muted)]">× {quantity}</p> : null}
          </div>
          <div className="w-44 shrink-0" inert={!barVisible}>
            <AddToCartControl product={cartProduct} quantity={quantity} canAdd={ensureSize} />
          </div>
        </div>
      ) : null}
    </div>
  )
}
