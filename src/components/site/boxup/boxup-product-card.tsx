import type { PublicProduct } from '@/lib/catalogue/products'
import { StoreProductCard } from '@/components/store/product-card'

/** Kept for existing callers; renders the storefront's shared tile. */
export function BoxupProductCard({ product, href, isNew = false, hidePrices = false }: { product: PublicProduct; href: string; isNew?: boolean; hidePrices?: boolean }) {
  return <StoreProductCard product={product} href={href} hidePrices={hidePrices} retail={href.startsWith('/personalized')} badge={isNew ? 'New' : null} />
}

/** A blank tile of the same size, used where the catalogue has nothing to show yet. */
export function EmptyTile({ className = 'aspect-square' }: { className?: string }) {
  return <div className={`${className} rounded-2xl bg-[var(--rg-sand,#F3EADB)]`} aria-hidden="true" />
}
