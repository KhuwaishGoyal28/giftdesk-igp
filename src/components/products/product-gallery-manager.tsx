'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Star, Trash2, Upload } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'
import { addVariantImages, moveProductPhoto, removeProductPhoto, setPrimaryProductPhoto } from '@/app/crm/products/variant-actions'

export type ProductImageRow = {
  id: string
  variant_id: string | null
  image_url: string
  sort_order: number
  is_primary: boolean
}

export type GalleryVariant = { id: string; label: string }

export function ProductGalleryManager({
  productId,
  variants,
  images,
}: {
  productId: string
  variants: GalleryVariant[]
  images: ProductImageRow[]
}) {
  const groups: { key: string; label: string; variantId: string | null; images: ProductImageRow[] }[] = [
    { key: 'shared', label: variants.length > 0 ? 'Main product photos (not tied to a colour)' : 'Product photos', variantId: null, images: [] },
    ...variants.map((v) => ({ key: v.id, label: `${v.label} photos`, variantId: v.id, images: [] as ProductImageRow[] })),
  ]
  const groupByKey = new Map(groups.map((g) => [g.variantId ?? 'shared', g]))
  for (const image of [...images].sort((a, b) => a.sort_order - b.sort_order)) {
    // A photo of a variant that is not a colour (a size-only row) shows with the main photos, as on the storefront.
    const group = groupByKey.get(image.variant_id ?? 'shared') || groupByKey.get('shared')
    if (group) group.images.push(image)
  }

  return (
    <div className="space-y-5">
      {groups
        .map((group) => (
          <GalleryGroup key={group.key} productId={productId} variantId={group.variantId} label={group.label} images={group.images} />
        ))}
      <p className="text-[11px] text-gray-500">
        The main product photo shows on listing cards and opens the product page. Each colour has its own photos and its own
        primary photo, shown when a customer picks that colour. Photos are shown in the order here.
      </p>
    </div>
  )
}

function GalleryGroup({
  productId,
  variantId,
  label,
  images,
}: {
  productId: string
  variantId: string | null
  label: string
  images: ProductImageRow[]
}) {
  const [pending, startTransition] = useTransition()

  const onUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const data = new FormData()
    data.set('product_id', productId)
    data.set('variant_id', variantId || '')
    Array.from(files).forEach((f) => data.append('images', f))
    startTransition(async () => {
      const result = await addVariantImages(data)
      if (result?.error) toast.error(result.error)
      else toast.success('Photo(s) uploaded')
    })
  }

  const act = (fn: (formData: FormData) => Promise<{ error?: string } | undefined>, extra: Record<string, string>) => {
    const data = new FormData()
    data.set('product_id', productId)
    Object.entries(extra).forEach(([k, v]) => data.set(k, v))
    startTransition(async () => {
      const result = await fn(data)
      if (result?.error) toast.error(result.error)
    })
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-gray-800">{label}</h3>
        <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-[#9C7A33] hover:text-[#7C6224]">
          <Upload size={12} /> Add photos
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="sr-only"
            disabled={pending}
            onChange={(e) => onUpload(e.target.files)}
          />
        </label>
      </div>

      {images.length === 0 ? (
        <p className="text-[11px] text-gray-400">{variantId ? 'No photos for this colour yet. Add front, back, side or close-up photos.' : 'No main photos yet.'}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((image, i) => (
            <div key={image.id} className="group relative overflow-hidden rounded-lg border border-gray-200">
              <ProductImage src={image.image_url} alt={label} size="md" className="aspect-square" />
              <span className="absolute right-1 top-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white">{i + 1}</span>
              {image.is_primary && (
                <span className="absolute left-1 top-1 rounded-full bg-[#9C7A33] px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {variantId ? 'Colour primary' : 'Main photo'}
                </span>
              )}
              {/* Always visible (not hover-only) so the controls work on touch screens too. */}
              <div className="flex items-center justify-center gap-1 border-t border-gray-200 bg-gray-50 py-1">
                <button
                  type="button"
                  title="Move earlier" aria-label="Move earlier"
                  disabled={pending || i === 0}
                  onClick={() => act(moveProductPhoto, { image_id: image.id, direction: 'up' })}
                  className="rounded p-1.5 text-gray-700 hover:bg-gray-200 disabled:opacity-30"
                >
                  <ArrowLeft size={12} />
                </button>
                {!image.is_primary && (
                  <button
                    type="button"
                    title={variantId ? "Make this the colour's primary photo" : "Make this the main photo"} aria-label="Make primary"
                    disabled={pending}
                    onClick={() => act(setPrimaryProductPhoto, { image_id: image.id })}
                    className="rounded p-1.5 text-gray-700 hover:bg-gray-200"
                  >
                    <Star size={12} />
                  </button>
                )}
                <button
                  type="button"
                  title="Remove" aria-label="Remove photo"
                  disabled={pending}
                  onClick={() => act(removeProductPhoto, { image_id: image.id })}
                  className="rounded p-1.5 text-gray-700 hover:bg-gray-200"
                >
                  <Trash2 size={12} />
                </button>
                <button
                  type="button"
                  title="Move later" aria-label="Move later"
                  disabled={pending || i === images.length - 1}
                  onClick={() => act(moveProductPhoto, { image_id: image.id, direction: 'down' })}
                  className="rounded p-1.5 text-gray-700 hover:bg-gray-200 disabled:opacity-30"
                >
                  <ArrowRight size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
