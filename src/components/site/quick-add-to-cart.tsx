'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { Check, Plus } from 'lucide-react'
import { addToCart } from '@/lib/site/cart'
import { notifyCartAdded } from '@/components/site/cart-toast'
import { cn } from '@/lib/utils'
import type { PublicProduct } from '@/lib/catalogue/products'

/** Light outline style (no heavy black block on every card). */
const buttonClass =
  'inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-full border border-[var(--rg-line)] bg-white px-3 text-[12px] font-medium text-[var(--rg-ink)] transition-colors hover:border-[var(--rg-ink)]'

/**
 * Compact "+" in a card's price row. Phones: a small "+ Add" pill. Desktop: a round "+" that opens into
 * "Add to cart" while the card is hovered or the button has focus.
 */
const iconClass =
  'group/add inline-flex h-9 items-center justify-center gap-1 rounded-full border border-[var(--rg-line)] bg-white px-3 text-[12px] font-medium text-[var(--rg-ink)] transition-all duration-200 hover:border-[var(--rg-ink)] hover:bg-[var(--rg-ink)] hover:text-white focus-visible:border-[var(--rg-ink)] lg:w-9 lg:px-0 lg:group-hover:w-auto lg:group-hover:px-3 lg:focus-visible:w-auto lg:focus-visible:px-3'
const iconLabel = 'lg:hidden lg:group-hover:inline lg:group-focus-visible/add:inline'

/** Catalogue buy button for the personalized (B2C) storefront. */
export function QuickAddToCart({ product, productHref, variant = 'button' }: { product: PublicProduct; productHref: string; variant?: 'button' | 'icon' }) {
  const [added, setAdded] = useState(false)
  const timer = useRef<number | null>(null)
  const icon = variant === 'icon'

  if (!product.price || product.price <= 0) {
    return icon ? null : (
      <Link href={productHref} className={buttonClass}>
        View details
      </Link>
    )
  }

  // A product with several colours, or with sizes, needs the choice made on its own page first.
  const needsColour = product.variantColours.length > 1
  const needsSize = (product.sizes?.length ?? 0) > 0
  if (needsColour || needsSize) {
    const what = needsColour && needsSize ? 'colour and size' : needsColour ? 'colour' : 'size'
    return (
      <Link href={productHref} className={icon ? cn(iconClass, 'lg:w-auto lg:px-3') : buttonClass} aria-label={`Choose a ${what} for ${product.name}`}>
        {icon ? (needsSize ? 'Sizes' : 'Colours') : `Choose ${what}`}
      </Link>
    )
  }

  return (
    <button
      type="button"
      aria-label={`Add ${product.name} to cart`}
      onClick={(event) => {
        event.preventDefault()
        event.stopPropagation()
        addToCart(
          {
            id: product.id,
            sku: product.sku,
            name: product.name,
            price: product.price,
            image_url: product.image_url,
            category_name: product.category_name,
          },
          1,
        )
        notifyCartAdded({ name: product.name, quantity: 1, image_url: product.image_url })
        setAdded(true)
        if (timer.current) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setAdded(false), 1600)
      }}
      className={icon ? cn(iconClass, added && 'border-emerald-600 bg-emerald-600 text-white hover:border-emerald-600 hover:bg-emerald-600') : buttonClass}
    >
      {added ? (
        <>
          <Check size={14} aria-hidden="true" /> <span className={icon ? iconLabel : undefined}>Added</span>
        </>
      ) : icon ? (
        <>
          <Plus size={15} aria-hidden="true" />
          <span className={iconLabel}>
            <span className="lg:hidden">Add</span>
            <span className="hidden lg:inline">Add to cart</span>
          </span>
        </>
      ) : (
        'Add to Cart'
      )}
    </button>
  )
}
