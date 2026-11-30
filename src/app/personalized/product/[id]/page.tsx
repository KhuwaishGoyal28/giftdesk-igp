import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/site/site-shell'
import { ProductDetailProvider } from '@/components/site/product-detail-view'
import { ProductDetailLayout, RelatedRails } from '@/components/store/product-detail'
import { PersonalizedPurchaseActions } from '@/components/site/personalized-purchase-actions'
import { isUuid } from '@/lib/utils'
import { PriceDisplay } from '@/components/site/price-display'
import { getPublicProductWithVariants, visibleInMode } from '@/lib/catalogue/products'
import { getStorefrontContent } from '@/lib/site/storefront-content-server'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!isUuid(id)) return { title: 'Product not found' }
  const product = await getPublicProductWithVariants(id)
  if (!product) return { title: 'Product not found' }
  return {
    title: product.name,
    description: product.description || `${product.name} — a personalized gift from Robust Gifting.`,
    openGraph: {
      title: `${product.name} · Robust Gifting`,
      description: product.description || 'Personalized gifts from Robust Gifting.',
      images: product.image_url ? [{ url: product.image_url }] : undefined,
    },
  }
}

/**
 * The personalized (B2C) counterpart to /catalogue/[id] — same product data,
 * but quantity + Add to Cart + Wishlist instead of Request a Quote.
 */
export default async function PersonalizedProductPage({ params }: Props) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const product = await getPublicProductWithVariants(id)
  if (!product || !visibleInMode(product.salesChannel, 'personalized')) notFound()
  const storefront = await getStorefrontContent()

  return (
    <SiteShell mode="personalized">
      <ProductDetailProvider productName={product.name} sharedImages={product.sharedImages} variants={product.variants} sizes={product.sizes}>
        <ProductDetailLayout
          product={product}
          mode="personalized"
          priceBlock={
            <div>
              <PriceDisplay price={product.price} mrp={product.mrp} size="lg" />
              <p className="mt-1 text-[12px] text-[var(--rg-muted)]">Price per piece. Packed and dispatched with tracking.</p>
            </div>
          }
          actions={
            <div className="space-y-4">
              <PersonalizedPurchaseActions
                product={{ id: product.id, sku: product.sku, name: product.name, price: product.price, mrp: product.mrp, image_url: product.image_url, category_name: product.category_name }}
                personalisable={product.customizationEnabled}
                deliveryLine={storefront.deliveryLine}
              />
            </div>
          }
        />
        <RelatedRails product={product} mode="personalized" />
      </ProductDetailProvider>
    </SiteShell>
  )
}
