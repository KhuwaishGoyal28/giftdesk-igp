'use client'

import { useState } from 'react'
import Image, { type ImageProps } from 'next/image'
import { CREAM_BLUR, type MediaEntry } from '@/lib/placeholder-media'

/**
 * next/image for an entry from lib/placeholder-media.ts. Shows a cream blur while loading and switches to the entry's
 * fallback (the picture the site used before) if the placeholder file is missing or fails to load.
 *
 * `blur={false}` skips the blur: it is an SVG blur filter painted at the image's full size, which is costly to draw
 * for very large images (the home banners, which already sit on a dark background).
 */
export function MediaImage({ entry, alt, blur = true, ...rest }: { entry: MediaEntry; alt: string; blur?: boolean } & Omit<ImageProps, 'src' | 'alt' | 'placeholder' | 'blurDataURL'>) {
  const [failed, setFailed] = useState(false)
  const src = failed && entry.fallback ? entry.fallback : entry.src
  const sizing = rest.fill ? {} : { width: rest.width ?? entry.width, height: rest.height ?? entry.height }
  return (
    <Image
      key={src}
      {...rest}
      {...sizing}
      src={src}
      alt={alt}
      {...(blur ? { placeholder: 'blur' as const, blurDataURL: CREAM_BLUR } : {})}
      onError={() => {
        if (!failed && entry.fallback) setFailed(true)
      }}
    />
  )
}
