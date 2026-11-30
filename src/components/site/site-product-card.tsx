import type { PublicProduct } from '@/lib/catalogue/products'
import { StoreProductCard } from '@/components/store/product-card'

/**
 * Kept for existing callers (catalogue browser, gift finder, rails); renders the storefront's shared tile.
 * Personalized routes get retail pricing (MRP/discount); corporate routes get list price or the sign-in prompt.
 */
export function SiteProductCard({
  product,
  hrefBase = '/catalogue',
  hidePrices = false,
}: {
  product: PublicProduct
  featured?: boolean
  showBadge?: boolean
  /** Which product-detail route to link to — defaults to the corporate /catalogue page. */
  hrefBase?: string
  hidePrices?: boolean
}) {
  return (
    <StoreProductCard
      product={product}
      href={`${hrefBase}/${product.id}`}
      hidePrices={hidePrices}
      retail={hrefBase.startsWith('/personalized')}
    />
  )
}
