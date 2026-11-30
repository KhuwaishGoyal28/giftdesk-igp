'use client'

import { createContext, useContext, useState } from 'react'
import { ProductGallery } from '@/components/ui/product-gallery'
import { ColorSelector } from '@/components/ui/color-selector'
import { QuoteRequestModal } from '@/components/site/quote-request-modal'
import { cn } from '@/lib/utils'
import { defaultVariantId, galleryFor } from '@/lib/products/gallery-view'

type ImageLike = { url: string; alt: string }
type VariantLike = { id: string; colour: string; images: ImageLike[]; isDefault?: boolean }

type ProductDetailState = {
  productName: string
  sharedImages: ImageLike[]
  variants: VariantLike[]
  selectedId: string | null
  /** True once the shopper has clicked a colour (the page opens on the main photo + default colour). */
  colourPicked: boolean
  setSelectedId: (id: string) => void
  sizes: string[]
  selectedSize: string | null
  setSelectedSize: (size: string) => void
  /** Shown under the size buttons after an add/quote attempt without a size. */
  sizeError: boolean
  /** Call before adding to cart / quoting: false (and shows the size error) when a size is required but not picked. */
  ensureSize: () => boolean
}

const ProductDetailContext = createContext<ProductDetailState | null>(null)

export function useProductDetail() {
  const ctx = useContext(ProductDetailContext)
  if (!ctx) throw new Error('ProductGallerySlot/ColorSelectorSlot must be used inside a ProductDetailProvider')
  return ctx
}

/**
 * Holds the selected colour and size so the gallery, colour buttons, size buttons and buy/quote actions can sit
 * anywhere in the page layout while staying in sync. Used by both the Personal and the Corporate product pages.
 */
export function ProductDetailProvider({
  productName,
  sharedImages,
  variants,
  sizes = [],
  children,
}: {
  productName: string
  sharedImages: ImageLike[]
  variants: VariantLike[]
  sizes?: string[]
  children: React.ReactNode
}) {
  const [selectedId, setSelected] = useState<string | null>(() => defaultVariantId(variants))
  const [colourPicked, setColourPicked] = useState(false)
  const [selectedSize, setSize] = useState<string | null>(sizes.length === 1 ? sizes[0] : null)
  const [sizeError, setSizeError] = useState(false)
  const value: ProductDetailState = {
    productName,
    sharedImages,
    variants,
    selectedId,
    colourPicked,
    setSelectedId: (id) => {
      setSelected(id)
      setColourPicked(true)
    },
    sizes,
    selectedSize,
    setSelectedSize: (size) => {
      setSize(size)
      setSizeError(false)
    },
    sizeError,
    ensureSize: () => {
      if (sizes.length === 0 || selectedSize) return true
      setSizeError(true)
      document.getElementById('rg-size-selector')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return false
    },
  }
  return <ProductDetailContext.Provider value={value}>{children}</ProductDetailContext.Provider>
}

export function ProductGallerySlot({ className }: { className?: string }) {
  const { productName, sharedImages, variants, selectedId, colourPicked } = useProductDetail()
  const selected = variants.find((v) => v.id === selectedId) || null
  const images = galleryFor(sharedImages, variants, selectedId, colourPicked).map((img, i) => ({
    url: img.url,
    alt: `${productName}${selected ? ` in ${selected.colour}` : ''}, photo ${i + 1}`,
  }))
  // Re-mounts per colour so the gallery starts at that colour's first (primary) photo.
  return <ProductGallery key={`${selected?.id ?? 'default'}-${colourPicked ? 'picked' : 'open'}`} images={images} className={className} />
}

/** "Request a Quote" button + modal, carrying the selected colour and size. */
export function QuoteButtonSlot({ productId, productSku }: { productId: string; productSku: string }) {
  const { productName, variants, selectedId, selectedSize } = useProductDetail()
  const selected = variants.find((v) => v.id === selectedId) || null
  return (
    <QuoteRequestModal
      productId={productId}
      productName={productName}
      productSku={productSku}
      variantColour={selected?.colour ?? null}
      variantSize={selectedSize}
    />
  )
}

export function ColorSelectorSlot() {
  const { variants, sharedImages, selectedId, setSelectedId } = useProductDetail()
  return (
    <ColorSelector
      options={variants.map((v) => ({
        id: v.id,
        colour: v.colour,
        // The colour's own primary photo; a colour without photos falls back to the product's main photo.
        thumbnailUrl: v.images[0]?.url ?? sharedImages[0]?.url ?? null,
      }))}
      selectedId={selectedId}
      onSelect={setSelectedId}
    />
  )
}

/** Size buttons. Not rendered for products without sizes. A product with sizes needs one picked before buying. */
export function SizeSelectorSlot() {
  const { sizes, selectedSize, setSelectedSize, sizeError } = useProductDetail()
  if (sizes.length === 0) return null
  return (
    <div id="rg-size-selector">
      <p id="rg-size-label" className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#1B2430]">
        Size{selectedSize ? <span className="ml-1.5 font-semibold normal-case tracking-normal text-[#9C7A33]">{selectedSize}</span> : null}
      </p>
      <div role="radiogroup" aria-labelledby="rg-size-label" aria-describedby={sizeError ? 'rg-size-error' : undefined} className="mt-3 flex flex-wrap gap-2">
        {sizes.map((size) => {
          const active = size === selectedSize
          return (
            <button
              key={size}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setSelectedSize(size)}
              className={cn(
                'min-h-11 min-w-11 rounded-lg border px-3 text-[13px] font-semibold transition-colors',
                active ? 'border-[#16152B] bg-[#16152B] text-white' : 'border-[#E2E8F0] bg-white text-[#1B2430] hover:border-[#16152B]',
                sizeError && !active && 'border-red-300',
              )}
            >
              {size}
            </button>
          )
        })}
      </div>
      {sizeError ? (
        <p id="rg-size-error" role="alert" className="mt-2 text-[12.5px] font-medium text-red-700">Please choose a size.</p>
      ) : null}
    </div>
  )
}
