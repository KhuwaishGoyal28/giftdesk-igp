/** Product page gallery rules, shared by the Personal, Corporate and client-portal product pages. */

type ImageLike = { url: string; alt: string }
type VariantLike = { id: string; colour: string; images: ImageLike[]; isDefault?: boolean }

/** The colour a product page opens on: the admin's default colour, else the first colour. */
export function defaultVariantId(variants: VariantLike[]): string | null {
  return (variants.find((v) => v.isDefault) || variants[0])?.id ?? null
}

/**
 * Which photos the gallery shows (pure, exported for tests):
 * - no colours: the product's own photos;
 * - on opening: the main photo first, then the default colour's photos;
 * - after the shopper picks a colour: only that colour's photos (its primary first). A colour without photos of its
 *   own shows the product's own photos instead. Photos of different colours are never mixed.
 */
export function galleryFor(sharedImages: ImageLike[], variants: VariantLike[], selectedId: string | null, colourPicked: boolean): ImageLike[] {
  const selected = variants.find((v) => v.id === selectedId) || null
  if (!selected) return sharedImages
  if (selected.images.length === 0) return sharedImages
  if (colourPicked || sharedImages.length === 0) return selected.images
  const main = sharedImages[0]
  return [main, ...selected.images.filter((img) => img.url !== main.url)]
}

