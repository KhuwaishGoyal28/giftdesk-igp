import { CorporateLoginCta } from '@/components/site/corporate-login-cta'
import { corporateAccess, corporatePriceView } from '@/lib/site/corporate-prices'
import { CorporateQuoteAction } from '@/components/store/corporate-quote-action'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/site/site-shell'
import { ProductDetailProvider, QuoteButtonSlot } from '@/components/site/product-detail-view'
import { ProductDetailLayout, RelatedRails } from '@/components/store/product-detail'
import { WishlistHeartButton } from '@/components/site/wishlist-heart-button'
import { BulkOrderEstimator } from '@/components/site/bulk-order-estimator'
import { BrandingPreviewer } from '@/components/site/branding-previewer'
import { formatUnits, isUuid } from '@/lib/utils'
import { getPublicProductWithVariants, visibleInMode } from '@/lib/catalogue/products'
import { RecentlyViewedRail, RecentlyViewedTracker } from '@/components/site/recently-viewed'
import { getStorefrontContent } from '@/lib/site/storefront-content-server'
import { Truck } from 'lucide-react'
import { PriceDisplay } from '@/components/site/price-display'

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  if (!isUuid(id)) return { title: 'Product not found' }
  const product = await getPublicProductWithVariants(id)
  if (!product) return { title: 'Product not found' }
  return {
    title: product.name,
    description: product.description || `${product.name} — Robust Gifting corporate gifting catalogue.`,
    openGraph: {
      title: `${product.name} · Robust Gifting`,
      description: product.description || 'Corporate gifting from Robust Gifting.',
      images: product.image_url ? [{ url: product.image_url }] : undefined,
    },
  }
}

export default async function PublicProductPage({ params }: Props) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const priceView = await corporatePriceView()
  const hidePrices = priceView.kind === 'hidden'
  const record = await getPublicProductWithVariants(id)
  if (!record || !visibleInMode(record.salesChannel, 'corporate')) notFound()
  // The viewer's corporate price: none when signed out, the company price for linked clients, B2B for staff.
  const corporatePrice = priceView.kind === 'hidden' ? null : priceView.kind === 'client' ? (priceView.prices.get(id) ?? null) : (priceView.prices.get(id) ?? record.price)
  const product = { ...record, price: corporatePrice, mrp: null }
  const delivery = (await getStorefrontContent()).deliveryLine
  const wish = { id: product.id, sku: product.sku, name: product.name, price: hidePrices ? null : product.price, image_url: product.image_url, category_name: product.category_name }

  return (
    <SiteShell mode="corporate">
      <ProductDetailProvider productName={product.name} sharedImages={product.sharedImages} variants={product.variants} sizes={product.sizes}>
        <ProductDetailLayout
          product={product}
          mode="corporate"
          priceBlock={
            hidePrices ? (
              <CorporateLoginCta next={`/catalogue/${id}`} pending={priceView.kind === 'hidden' && priceView.reason === 'pending'} />
            ) : (
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[12px] text-[var(--rg-muted)]">{priceView.kind === 'client' ? 'Your corporate price per piece' : 'Corporate (B2B) price per piece'}</p>
                  {product.price == null ? <p className="mt-0.5 text-[28px] font-semibold text-[var(--rg-ink)]">Price on request</p> : <PriceDisplay price={product.price} mrp={product.mrp} size="lg" className="mt-0.5" />}
                </div>
                <p className="rounded-full bg-[var(--rg-sand)] px-3 py-1 text-[12px] text-[var(--rg-muted)]">Minimum order {formatUnits(product.moq ?? 1)}</p>
              </div>
            )
          }
          actions={
            <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {/* Corporate sign-in gate: sign in → portal shortlist/requirement; staff get the colour-aware quote form. */}
              <CorporateQuoteAction product={product} access={corporateAccess(priceView)} returnTo={`/catalogue/${id}`} variant="solid" colourSlot={<QuoteButtonSlot productId={product.id} productSku={product.code ?? ''} />} />
              <div className="sm:w-56">
                <WishlistHeartButton variant="detail" product={wish} />
              </div>
            </div>
            {delivery ? (
            <p className="flex items-center gap-2 text-[13.5px] text-[var(--rg-ink)]">
              <Truck size={16} className="shrink-0 text-[var(--rg-gold-ink)]" aria-hidden="true" />
              {delivery}
            </p>
            ) : null}
            </div>
          }
          aside={
            hidePrices || product.price == null ? null : (
              <div className="grid grid-cols-1 gap-4">
                <BulkOrderEstimator productId={product.id} productName={product.name} price={product.price} moq={product.moq ?? 1} />
                <BrandingPreviewer imageUrl={product.image_url} productName={product.name} />
              </div>
            )
          }
        />
        <RelatedRails product={product} mode="corporate" priceView={priceView} />
        <RecentlyViewedTracker item={wish} />
        <RecentlyViewedRail excludeId={product.id} />
      </ProductDetailProvider>
    </SiteShell>
  )
}
