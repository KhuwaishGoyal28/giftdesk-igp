'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { LayoutGrid, List } from 'lucide-react'
import { StoreProductCard } from '@/components/store/product-card'
import { CorporateQuoteAction } from '@/components/store/corporate-quote-action'
import type { CorporateAccess } from '@/lib/site/corporate-prices'
import { formatCurrency } from '@/lib/utils'
import { productPlaceholder } from '@/lib/placeholder-media'
import { ProductImage } from '@/components/ui/product-image'
import type { PublicProduct } from '@/lib/catalogue/products'
import { QuickAddToCart } from '@/components/site/quick-add-to-cart'
import { PriceDisplay } from '@/components/site/price-display'

const VIEW_KEY = 'giffter.public-catalogue.view'

// This page has no server-side pagination, so without a render cap every
// filtered product's photo gets mounted (and, for anything near the top of
// the scroll, fetched) on a single page load. Cap what's in the DOM up front
// and reveal the rest on demand instead - the full filtered list is already
// in memory, so "Load More" is just raising this count, no extra fetch.
const INITIAL_VISIBLE = 24
const LOAD_MORE_STEP = 24

export function CatalogueBrowser({
  products,
  hrefBase = '/catalogue',
  purchasable = false,
  hidePrices = false,
  quoteAccess = 'anonymous',
  returnTo = '/catalogue',
  bestsellerIds = [],
}: {
  products: PublicProduct[]
  hrefBase?: string
  /** Personalized (B2C) storefront: show Add to Cart under each product. */
  purchasable?: boolean
  hidePrices?: boolean
  /** Corporate: who is viewing, which decides what the quote button does. */
  quoteAccess?: CorporateAccess
  /** Corporate: page to come back to after sign-in. */
  returnTo?: string
  /** Best-selling product ids (real orders), for the "Bestseller" card tag. */
  bestsellerIds?: string[]
}) {
  const bestsellers = new Set(bestsellerIds)
  const [view, setView] = useState<'grid' | 'list'>('grid')
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE)
  const [renderedProducts, setRenderedProducts] = useState(products)

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_KEY)
      if (saved === 'list' || saved === 'grid') setView(saved)
    } catch {
      // Preference is optional.
    }
  }, [])

  // A new filtered/sorted product list (different search params) should start
  // back at the top instead of staying scrolled open to whatever count the
  // previous filter had reached. Adjusted during render (React's documented
  // pattern for this) rather than an effect, so it lands before paint.
  if (products !== renderedProducts) {
    setRenderedProducts(products)
    setVisibleCount(INITIAL_VISIBLE)
  }

  const choose = (next: 'grid' | 'list') => {
    setView(next)
    try {
      window.localStorage.setItem(VIEW_KEY, next)
    } catch {
      // Ignore storage failures.
    }
  }

  if (products.length === 0) {
    return <p className="py-20 text-center text-sm text-[#5B5B66]">No gifts match these filters.</p>
  }

  const visibleProducts = products.slice(0, visibleCount)
  const hasMore = visibleCount < products.length

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[13px] text-[var(--rg-muted)]" aria-live="polite">
          Showing <span className="font-medium text-[var(--rg-ink)]">{visibleProducts.length}</span> of <span className="font-medium text-[var(--rg-ink)]">{products.length}</span>
        </p>
        <div className="inline-flex overflow-hidden rounded-full border border-[var(--rg-line)] bg-white p-0.5">
          <button
            type="button"
            onClick={() => choose('grid')}
            aria-pressed={view === 'grid'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] ${
              view === 'grid' ? 'bg-[var(--rg-ink)] text-white' : 'text-[var(--rg-muted)]'
            }`}
          >
            <LayoutGrid size={13} /> Grid
          </button>
          <button
            type="button"
            onClick={() => choose('list')}
            aria-pressed={view === 'list'}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] ${
              view === 'list' ? 'bg-[var(--rg-ink)] text-white' : 'text-[var(--rg-muted)]'
            }`}
          >
            <List size={13} /> List
          </button>
        </div>
      </div>

      {view === 'grid' ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
          {visibleProducts.map((product) => (
            <StoreProductCard
              key={product.id}
              product={product}
              href={`${hrefBase}/${product.id}`}
              hidePrices={hidePrices}
              retail={purchasable}
              bestseller={bestsellers.has(product.id)}
              action={purchasable ? <QuickAddToCart variant="icon" product={product} productHref={`${hrefBase}/${product.id}`} /> : undefined}
              footer={purchasable ? undefined : <CorporateQuoteAction product={product} access={quoteAccess} returnTo={returnTo} />}
            />
          ))}
        </div>
      ) : (
        <div className="divide-y divide-[#E6DCCD] border-y border-[#E6DCCD]">
          {visibleProducts.map((product) => (
            <div key={product.id} className="grid grid-cols-[5rem_1fr_auto] items-center gap-4 py-4 sm:grid-cols-[6.5rem_1fr_auto] sm:gap-5">
              <Link href={`${hrefBase}/${product.id}`} className="relative aspect-square overflow-hidden rounded-md catalogue-studio-field">
                <ProductImage
                  thumb
                  src={product.image_url}
                  placeholder={productPlaceholder(product)}
                  alt={product.name}
                  size="sm"
                  fit="contain"
                  fadeEdges
                  className="absolute inset-0 h-full w-full bg-transparent"
                  imgClassName="catalogue-product-img"
                />
              </Link>
              <Link href={`${hrefBase}/${product.id}`} className="min-w-0 text-inherit hover:text-inherit">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#5B5B66]">{product.category_name}</p>
                <p className="mt-1 truncate font-medium text-[#14141F]">{product.name}</p>
                {product.code ? <p className="mt-1 font-mono text-[10px] text-[#5B5B66]">{product.code}</p> : null}
              </Link>
              <div className="flex flex-col items-end gap-2 text-right">
                {hidePrices ? (
                  <p className="text-[12px] text-[#5B5B66]">Sign in to see price</p>
                ) : purchasable ? (
                  <PriceDisplay price={product.price} mrp={product.mrp} className="justify-end" />
                ) : (
                  <p className="text-sm font-semibold text-[#B08A4E]">{formatCurrency(product.price)}</p>
                )}
                {purchasable ? (
                  <div className="w-32">
                    <QuickAddToCart product={product} productHref={`${hrefBase}/${product.id}`} />
                  </div>
                ) : (
                  <Link href={`${hrefBase}/${product.id}`} className="text-[10px] uppercase tracking-[0.14em] text-[#5B5B66] hover:text-[#B08A4E]">
                    View
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {hasMore ? (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((count) => count + LOAD_MORE_STEP)}
            className="inline-flex items-center justify-center rounded-full border border-[var(--rg-line)] bg-white px-8 py-3 text-[13px] font-medium text-[var(--rg-ink)] transition hover:border-[var(--rg-ink)]"
          >
            Show more gifts ({products.length - visibleCount} left)
          </button>
        </div>
      ) : null}
    </div>
  )
}
