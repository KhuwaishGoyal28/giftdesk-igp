'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'
import { cn } from '@/lib/utils'

/** `badge` marks a slide that is not a photo of this product (e.g. "Illustration"), shown on the slide and its thumbnail. */
export type GalleryImage = { url: string; alt: string; badge?: string }

/**
 * Main image with a row of thumbnails underneath. With more than one image it adds prev/next controls, an index
 * counter, keyboard left/right and touch swipe. Callers that swap the whole image set (e.g. switching colour)
 * should pass a matching `key` so it remounts at photo 1 instead of keeping the old index.
 */
export function ProductGallery({ images, className }: { images: GalleryImage[]; className?: string }) {
  const [index, setIndex] = useState(0)
  const touchStartX = useRef<number | null>(null)

  const count = images.length
  const safeIndex = count === 0 ? 0 : Math.min(index, count - 1)
  const current = images[safeIndex]

  const go = (delta: number) => {
    if (count <= 1) return
    setIndex((i) => (i + delta + count) % count)
  }

  useEffect(() => {
    if (count <= 1) return
    const onKey = (e: KeyboardEvent) => {
      const active = document.activeElement
      const isTyping = active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName)
      if (isTyping) return
      if (e.key === 'ArrowLeft') go(-1)
      else if (e.key === 'ArrowRight') go(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  return (
    <div>
      <div
        className={cn('relative', className)}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current == null) return
          const delta = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current
          touchStartX.current = null
          if (Math.abs(delta) < 40) return
          go(delta > 0 ? -1 : 1)
        }}
      >
        <ProductImage
          src={current?.url}
          alt={current?.alt || 'Product'}
          size="hero"
          priority={safeIndex === 0}
          fit={current?.badge ? 'cover' : 'contain'}
          fadeEdges={!current?.badge}
          className="absolute inset-0 h-full w-full bg-transparent"
          imgClassName={current?.badge ? undefined : 'catalogue-product-img'}
        />
        {current?.badge ? (
          <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-medium text-[var(--rg-ink)] shadow-sm">{current.badge}</span>
        ) : null}

        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => go(-1)}
              className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#1B2430] shadow-sm transition-colors hover:bg-white"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => go(1)}
              className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#1B2430] shadow-sm transition-colors hover:bg-white"
            >
              <ChevronRight size={18} />
            </button>
            <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-medium text-white" aria-live="polite">
              {safeIndex + 1} / {count}
            </span>
          </>
        )}
      </div>

      {count > 1 ? (
        <div className="rg-scroll flex gap-2 overflow-x-auto border-t border-[var(--rg-line)] p-3" role="tablist" aria-label="Product photos">
          {images.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === safeIndex}
              aria-label={`Show ${img.badge ? `${img.badge.toLowerCase()}: ` : ''}photo ${i + 1} of ${count}`}
              onClick={() => setIndex(i)}
              className={cn(
                'relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[var(--rg-sand)] ring-1 transition sm:h-[72px] sm:w-[72px]',
                i === safeIndex ? 'ring-2 ring-[var(--rg-ink)]' : 'ring-[var(--rg-line)] hover:ring-[var(--rg-ink)]/50',
              )}
            >
              <ProductImage src={img.url} alt="" size="sm" fit="cover" sizes="72px" className="absolute inset-0 h-full w-full" />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}
