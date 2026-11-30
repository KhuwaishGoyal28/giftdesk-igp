/**
 * Product photo thumbnails. Every upload also writes a small WebP next to the original:
 *   product-images/<path>.<ext>  ->  product-images/thumbs/<path>.webp
 * Cards load the thumbnail directly (no on-demand resizing), so a newly uploaded catalogue shows in a couple of
 * seconds instead of waiting for the image optimiser to fetch and shrink each 1000px original.
 * Safe to import anywhere (no server-only code).
 */
export const THUMB_PREFIX = 'thumbs/'
export const THUMB_WIDTH = 480

const PUBLIC_MARKER = '/storage/v1/object/public/product-images/'

/** Storage path of the thumbnail for an original's storage path. */
export function thumbPathFor(objectPath: string): string {
  return `${THUMB_PREFIX}${objectPath.replace(/\.[a-z0-9]+$/i, '')}.webp`
}

/** Public URL of the thumbnail for a product photo URL, or null for photos that are not in product-images. */
export function thumbUrlFor(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null
  const at = imageUrl.indexOf(PUBLIC_MARKER)
  if (at < 0) return null
  const objectPath = imageUrl.slice(at + PUBLIC_MARKER.length).split('?')[0]
  if (!objectPath || objectPath.startsWith(THUMB_PREFIX)) return null
  return `${imageUrl.slice(0, at + PUBLIC_MARKER.length)}${thumbPathFor(objectPath)}`
}

/**
 * Off unless NEXT_PUBLIC_PRODUCT_THUMBS=1. The catalogue's thumbnails have not been generated yet (the backfill
 * script has not been applied), so trying them first made every card request a missing file before loading the
 * real photo. Run the backfill, then set NEXT_PUBLIC_PRODUCT_THUMBS=1 to switch them on.
 */
export function thumbsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PRODUCT_THUMBS === '1'
}
