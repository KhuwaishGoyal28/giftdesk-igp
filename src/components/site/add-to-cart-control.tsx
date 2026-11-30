'use client'

import { useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { addToCart, type CartItem } from '@/lib/site/cart'
import { notifyCartAdded } from '@/components/site/cart-toast'

type ProductInput = Omit<CartItem, 'quantity' | 'lineId'>

/** Adds `quantity` (default 1) to the cart. Confirmation shows in the shared CartToast. */
/** `canAdd` runs first (e.g. "a size must be picked"); returning false stops the add. */
export function AddToCartControl({ product, quantity = 1, className, canAdd }: { product: ProductInput; quantity?: number; className?: string; canAdd?: () => boolean }) {
  const [added, setAdded] = useState(false)
  const timer = useRef<number | null>(null)

  return (
    <div>
    <button
      type="button"
      onClick={(event) => {
        event.preventDefault()
        if (canAdd && !canAdd()) return
        addToCart(product, quantity)
        notifyCartAdded({ name: product.name, quantity, image_url: product.image_url, colour: [product.variantColour, product.size ? `Size ${product.size}` : null].filter(Boolean).join(' · ') || null })
        setAdded(true)
        if (timer.current) window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setAdded(false), 1600)
      }}
      className={className || "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#16152B] px-6 text-[14px] font-medium text-white transition hover:bg-[#24233F]"}
    >
      {added ? (
        <>
          <Check size={14} /> Added
        </>
      ) : (
        'Add to Cart'
      )}
    </button>
    </div>
  )
}
