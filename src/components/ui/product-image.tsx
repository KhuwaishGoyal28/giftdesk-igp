'use client'

import React from 'react'
import Image from 'next/image'
import { Package } from 'lucide-react'
import { cn } from '@/lib/utils'
import { thumbUrlFor, thumbsEnabled } from '@/lib/products/thumb-url'
import { imageFolder, PRODUCT_LINES } from '@/lib/catalogue/product-lines'
import { CREAM_BLUR, productPlaceholder } from '@/lib/placeholder-media'

const KNOWN_FOLDERS = new Set(PRODUCT_LINES.map((line) => line.folder))

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'hero'
type Fit = 'contain' | 'cover'

/**
 * Roughly how wide this size ever renders on screen, used as the `sizes`
 * hint for next/image's responsive srcset. Product photos here were coming
 * straight from Supabase Storage as plain <img> tags - full multi-MB
 * originals downloaded for every card regardless of its actual display
 * size, on every page, which was the main cause of the site feeling slow
 * to load (especially on mobile). Rough per-size bounds are enough; being
 * exact isn't the point, avoiding "phone downloads a 2MB desktop hero for
 * an 80px thumbnail" is.
 */
const sizeHints: Record<Size, string> = {
  xs: '32px',
  sm: '56px',
  md: '(min-width: 1024px) 220px, (min-width: 640px) 33vw, 45vw',
  lg: '128px',
  hero: '(min-width: 1024px) 480px, 100vw',
}

/** Warm studio field — keep in sync with `.catalogue-studio-field` in globals.css */
export const STUDIO_FIELD = '#E7EDF4'

const sizeWrap: Record<Size, string> = {
  xs: 'w-8 h-8',
  sm: 'w-14 h-14',
  md: 'aspect-square w-full h-auto min-h-0',
  lg: 'w-32 h-32',
  hero: 'w-full aspect-square min-h-0',
}

function usableSrc(src?: string | null): string | null {
  if (!src) return null
  const trimmed = src.trim()
  if (!trimmed) return null
  if (trimmed === 'undefined' || trimmed === 'null') return null
  return trimmed
}

function Fallback({ alt, compact }: { alt: string; compact: boolean }) {
  return (
    <div
      className="flex h-full w-full flex-col items-center justify-center gap-1 text-[#9C7A33]"
      style={{ backgroundColor: STUDIO_FIELD }}
      role="img"
      aria-label={alt || 'Product'}
    >
      <span className={cn('font-serif tracking-tight', compact ? 'text-xs' : 'text-lg')}>R</span>
      {!compact && <Package className="h-5 w-5 text-[#C9D3E0]" aria-hidden="true" />}
    </div>
  )
}

/**
 * Safe product thumbnail. Broken, empty, null and failed URLs all resolve
 * to the same Robust Gifting placeholder — never a browser broken-image icon.
 */
export function ProductImage({
  src,
  alt,
  size = 'md',
  fit = 'contain',
  className = '',
  imgClassName = '',
  fadeEdges = false,
  priority = false,
  sizes,
  thumb = false,
  placeholder,
}: {
  src?: string | null
  alt: string
  size?: Size
  fit?: Fit
  className?: string
  imgClassName?: string
  /** Feather photo edges into the studio field (public catalogue tiles). */
  fadeEdges?: boolean
  /** Skip lazy-loading for above-the-fold images (e.g. a hero slide). */
  priority?: boolean
  /** Override the default per-size responsive-width hint. */
  sizes?: string
  /**
   * Load the pre-made card thumbnail (product-images/thumbs/…) directly instead of resizing the original on demand.
   * Falls back to the original if the thumbnail is missing.
   */
  thumb?: boolean
  /**
   * Category placeholder (lib/placeholder-media.ts productPlaceholder) shown when the product has no photo or its
   * photo fails to load. When omitted, a photo from a known product range still falls back to that range's placeholder.
   */
  placeholder?: string | null
}) {
  const resolved = usableSrc(src)
  const thumbSrc = thumb && thumbsEnabled() ? thumbUrlFor(resolved) : null
  // Which source is showing; reset whenever the photo changes (adjusted during render, not in an effect).
  const [state, setState] = React.useState({ for: resolved, stage: (thumbSrc ? 'thumb' : 'full') as 'thumb' | 'full' | 'failed', loaded: false })
  if (state.for !== resolved) setState({ for: resolved, stage: thumbSrc ? 'thumb' : 'full', loaded: false })
  const stage = state.for === resolved ? state.stage : thumbSrc ? 'thumb' : 'full'
  const loaded = state.for === resolved && state.loaded
  const showImage = Boolean(resolved) && stage !== 'failed'
  const folder = imageFolder(resolved)
  const fallbackSrc = placeholder ?? (folder && KNOWN_FOLDERS.has(folder) ? productPlaceholder({ image_url: resolved }) : null)
  const compact = size === 'xs' || size === 'sm'
  const fillParent =
    fit === 'cover' ||
    className.includes('h-full') ||
    className.includes('absolute') ||
    className.includes('inset-0')

  const wantsFade =
    fadeEdges ||
    imgClassName.includes('catalogue-product-img')

  return (
    <div
      className={cn(
        'relative overflow-hidden flex items-center justify-center catalogue-studio-field',
        fillParent ? 'h-full min-h-0 w-full' : sizeWrap[size],
        className,
      )}
    >
      {/* Soft placeholder: the box keeps its size and shimmers until the photo has loaded, so the page never jumps. */}
      {showImage && !loaded ? <span aria-hidden="true" className="product-image-shimmer absolute inset-0" /> : null}
      {showImage ? (
        <Image
          key={stage}
          src={stage === 'thumb' && thumbSrc ? thumbSrc : (resolved as string)}
          // Thumbnails are already card-sized: serve them as they are, without the optimiser's resize step.
          unoptimized={stage === 'thumb'}
          alt={alt || 'Product'}
          fill
          sizes={sizes || sizeHints[size]}
          priority={priority}
          loading={priority ? undefined : 'lazy'}
          // No opacity fade: a photo hidden until React's onLoad runs cannot paint before the page's JavaScript has
          // loaded, which held back the main product photo by seconds on phones. It paints over the shimmer instead.
          className={cn(
            fit === 'cover' ? 'object-cover' : 'object-contain',
            fit === 'contain' && compact ? 'p-0.5' : fit === 'contain' ? 'p-0' : '',
            wantsFade && !imgClassName.includes('catalogue-product-img') ? 'catalogue-product-img' : '',
            imgClassName,
          )}
          onLoad={() => setState((s) => ({ ...s, loaded: true }))}
          onError={() => setState((s) => ({ ...s, stage: s.stage === 'thumb' ? 'full' : 'failed', loaded: false }))}
        />
      ) : fallbackSrc ? (
        <Image
          src={fallbackSrc}
          alt={alt || 'Product'}
          fill
          sizes={sizes || sizeHints[size]}
          placeholder="blur"
          blurDataURL={CREAM_BLUR}
          className={cn(fit === 'cover' ? 'object-cover' : 'object-contain', imgClassName)}
        />
      ) : (
        <Fallback alt={alt} compact={compact} />
      )}
    </div>
  )
}
