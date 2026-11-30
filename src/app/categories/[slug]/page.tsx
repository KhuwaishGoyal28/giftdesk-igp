import { getBestsellerIds } from '@/lib/catalogue/trending-data'
import { applyCorporatePrices, corporateAccess, corporatePriceView } from '@/lib/site/corporate-prices'
import { Container } from '@/components/store/section'
import { ListingHeader } from '@/components/store/listing-header'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/site/site-shell'
import { CatalogueBrowser } from '@/components/site/catalogue-browser'
import { filterProductsForMode, getPublicCatalogueProducts } from '@/lib/catalogue/products'
import { PRODUCT_CATEGORY_ORDER } from '@/lib/products/categories'
import { slugify } from '@/lib/utils'
import { getGiftMode } from '@/lib/site/gift-mode-server'
import { productHrefBase } from '@/lib/site/gift-mode'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const products = await getPublicCatalogueProducts()
  const name =
    [...PRODUCT_CATEGORY_ORDER, ...products.map((p) => p.category_name || '')].find((item) => slugify(item) === slug) ||
    'Category'
  return { title: name, description: `${name} gifts from the Robust Gifting catalogue.` }
}

export default async function CategoryDetailPage({ params }: Props) {
  const { slug } = await params
  const [allProducts, mode] = await Promise.all([getPublicCatalogueProducts(), getGiftMode()])
  const priceView = mode === 'corporate' ? await corporatePriceView() : null
  const hidePrices = priceView?.kind === 'hidden'
  const products = filterProductsForMode(allProducts, mode)
  const names = Array.from(new Set([...PRODUCT_CATEGORY_ORDER, ...products.map((p) => p.category_name || '')])).filter(
    Boolean,
  )
  const name = names.find((item) => slugify(item) === slug)
  if (!name) notFound()
  const filtered = products.filter((product) => product.category_name === name)

  return (
    <SiteShell>
      <ListingHeader mode={mode} crumb={{ label: 'Categories', href: '/categories' }} eyebrow="Category" title={name} count={filtered.length} hidePrices={hidePrices} loginNext={`/categories/${slug}`} />
      <Container className="py-8 sm:py-10">
        {/* Prices are stripped before they reach the (client) browser component when they must stay hidden. */}
        <CatalogueBrowser bestsellerIds={await getBestsellerIds().catch(() => [] as string[])} products={priceView ? applyCorporatePrices(filtered, priceView) : filtered} hrefBase={productHrefBase(mode)} purchasable={mode === 'personalized'} quoteAccess={corporateAccess(priceView)} returnTo={`/categories/${slug}`} hidePrices={hidePrices} />
      </Container>
    </SiteShell>
  )
}
