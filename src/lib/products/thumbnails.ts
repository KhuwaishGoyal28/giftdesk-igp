import type { SupabaseClient } from '@supabase/supabase-js'
import { THUMB_WIDTH, thumbPathFor } from '@/lib/products/thumb-url'

const BUCKET = 'product-images'

/**
 * Writes the card-size thumbnail for a just-uploaded product photo. Best effort: a failure here never fails the
 * upload (cards then fall back to the original photo). `sharp` ships with Next.js; if it is unavailable we skip.
 */
export async function uploadProductThumbnail(supabase: SupabaseClient, objectPath: string, original: Buffer): Promise<void> {
  try {
    const sharp = (await import('sharp')).default
    const thumb = await sharp(original).rotate().resize({ width: THUMB_WIDTH, height: THUMB_WIDTH, fit: 'cover', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer()
    const { error } = await supabase.storage
      .from(BUCKET)
      .upload(thumbPathFor(objectPath), thumb, { contentType: 'image/webp', upsert: true, cacheControl: '31536000' })
    if (error) console.error('[thumbnails] upload failed:', objectPath, error.message)
  } catch (error) {
    console.error('[thumbnails] could not create thumbnail:', objectPath, error instanceof Error ? error.message : error)
  }
}

/** Thumbnail paths for originals being deleted, so they are removed together. */
export function thumbPathsFor(objectPaths: string[]): string[] {
  return objectPaths.filter(Boolean).map(thumbPathFor)
}
