import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Product photos live in "galleries": the product's own photos (product_images.variant_id = null) and one gallery
 * per colour variant. Each gallery has exactly one primary photo, and products.image_url (the picture on listing
 * cards and the first picture on the product page) is:
 *   1. the primary of the product's own photos, else
 *   2. the primary photo of the default colour, else
 *   3. the primary photo of the first colour that has photos, else
 *   4. null (no photo: the product stays out of the storefront until one is added).
 * A colour's photos never replace the product's own primary photo.
 */

export type GalleryImage = { id: string; variant_id: string | null; image_url: string; sort_order: number; is_primary: boolean }
export type GalleryVariant = { id: string; is_default?: boolean | null; sort_order?: number | null }

export type GalleryPlan = {
  /** Image ids whose is_primary must become false (apply these first: one primary per gallery is enforced). */
  clear: string[]
  /** Image ids whose is_primary must become true. */
  set: string[]
  /** What products.image_url should be. */
  productImageUrl: string | null
}

const byOrder = (a: GalleryImage, b: GalleryImage) => a.sort_order - b.sort_order

/** Pure: works out every gallery's primary photo and the product's main image. Exported for tests. */
export function planGallery(images: GalleryImage[], variants: GalleryVariant[]): GalleryPlan {
  // `variants` are the product's active colours. A photo tied to anything else (a size-only variant row without a
  // colour, an inactive colour) counts as one of the product's own photos.
  const colourIds = new Set(variants.map((v) => v.id))
  const groups = new Map<string, GalleryImage[]>()
  for (const image of images) {
    const key = image.variant_id && colourIds.has(image.variant_id) ? image.variant_id : 'shared'
    groups.set(key, [...(groups.get(key) || []), image])
  }
  const clear: string[] = []
  const set: string[] = []
  const primaryUrl = new Map<string, string>()
  for (const [key, list] of groups) {
    const ordered = [...list].sort(byOrder)
    const chosen = ordered.find((i) => i.is_primary) || ordered[0]
    primaryUrl.set(key, chosen.image_url)
    for (const image of ordered) {
      if (image.id === chosen.id && !image.is_primary) set.push(image.id)
      if (image.id !== chosen.id && image.is_primary) clear.push(image.id)
    }
  }
  const orderedVariants = [...variants].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
  const defaultVariant = orderedVariants.find((v) => v.is_default)
  const productImageUrl =
    primaryUrl.get('shared') ??
    (defaultVariant ? primaryUrl.get(defaultVariant.id) : undefined) ??
    orderedVariants.map((v) => primaryUrl.get(v.id)).find(Boolean) ??
    null
  return { clear, set, productImageUrl }
}

/**
 * Brings the database in line with planGallery after any photo or colour change (upload, remove, reorder, make
 * primary, default colour).
 */
export async function syncProductImages(supabase: SupabaseClient, productId: string) {
  const [{ data: images }, variantsResult, { data: product }] = await Promise.all([
    supabase.from('product_images').select('id, variant_id, image_url, sort_order, is_primary').eq('product_id', productId),
    supabase.from('product_variants').select('id, colour, is_default, sort_order').eq('product_id', productId).eq('status', 'active'),
    supabase.from('products').select('image_url').eq('id', productId).maybeSingle(),
  ])
  // Before migration 20261130 there is no is_default column: fall back to sort order only.
  type VariantRow = GalleryVariant & { colour?: string | null }
  let variantRows = (variantsResult.data || []) as VariantRow[]
  if (variantsResult.error) {
    const { data } = await supabase.from('product_variants').select('id, colour, sort_order').eq('product_id', productId).eq('status', 'active')
    variantRows = (data || []) as VariantRow[]
  }
  const variants = variantRows.filter((v) => v.colour && v.colour.trim())
  const rows = (images || []) as GalleryImage[]
  const plan = planGallery(rows, variants)
  if (plan.clear.length) await supabase.from('product_images').update({ is_primary: false }).in('id', plan.clear)
  for (const id of plan.set) await supabase.from('product_images').update({ is_primary: true }).eq('id', id)
  if (rows.length === 0) {
    // Every photo was removed: clear a main image that pointed at one of this product's own uploaded files. A legacy
    // image_url from elsewhere (never in product_images) is left as it was.
    if (product?.image_url && product.image_url.includes(`/product-images/${productId}/`)) {
      await supabase.from('products').update({ image_url: null }).eq('id', productId)
    }
    return
  }
  if ((product?.image_url ?? null) !== plan.productImageUrl) {
    await supabase.from('products').update({ image_url: plan.productImageUrl }).eq('id', productId)
  }
}

/** @deprecated kept for older callers; same as syncProductImages. */
export const resyncPrimaryImage = syncProductImages
