'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ShoppingBag } from 'lucide-react'
import { cartCount, CART_EVENT } from '@/lib/site/cart'
import { cn } from '@/lib/utils'

export function CartHeaderLink({ variant = 'dark' }: { variant?: 'dark' | 'light' | 'icon' }) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    const sync = () => setCount(cartCount())
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener(CART_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CART_EVENT, sync)
    }
  }, [])

  if (variant === 'icon') {
    // Header icon style: a 20px outline icon with a small gold count badge (hidden at zero).
    return (
      <Link href="/cart" className="relative inline-flex text-[#16152B] transition-colors hover:text-[#B4873A]" aria-label={`Cart (${count} item${count === 1 ? '' : 's'})`}>
        <ShoppingBag size={21} strokeWidth={1.5} />
        {count > 0 ? <span className="absolute -right-2 -top-1.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[#A33A59] px-1 text-[8px] font-medium text-white">{count}</span> : null}
      </Link>
    )
  }

  return (
    <Link
      href="/cart"
      className={cn(
        'relative inline-flex items-center gap-1.5 text-xs',
        variant === 'dark' ? 'text-white/90' : 'text-[#B08A4E]',
      )}
      aria-label={`Cart (${count} item${count === 1 ? '' : 's'})`}
    >
      <ShoppingBag size={14} />
      <span className="hidden sm:inline">Cart</span>
      {count > 0 ? (
        <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#B08A4E] px-1 text-[9px] font-bold text-white">
          {count}
        </span>
      ) : null}
    </Link>
  )
}
