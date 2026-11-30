import { getBestsellerIds } from '@/lib/catalogue/trending-data'
import { applyCorporatePrices, corporateAccess, corporatePriceView } from '@/lib/site/corporate-prices'
import { MediaImage } from '@/components/ui/media-image'
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/site/site-shell'
import { CatalogueBrowser } from '@/components/site/catalogue-browser'
import { Container } from '@/components/store/section'
import { occasionTheme, patternCss } from '@/lib/site/occasion-themes'
import { collectionBySlug, productsInCollection } from '@/lib/catalogue/collections'
import { filterProductsForMode, getPublicCatalogueProducts } from '@/lib/catalogue/products'
import { getGiftMode } from '@/lib/site/gift-mode-server'
import { catalogueBase, productHrefBase } from '@/lib/site/gift-mode'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const collection = collectionBySlug(slug)
  return {
    title: collection?.title || 'Collection',
    description: collection?.description || 'A Robust Gifting catalogue collection.',
  }
}

export default async function CollectionDetailPage({ params }: Props) {
  const { slug } = await params
  const collection = collectionBySlug(slug)
  if (!collection) notFound()
  const [allProducts, mode] = await Promise.all([getPublicCatalogueProducts(), getGiftMode()])
  const priceView = mode === 'corporate' ? await corporatePriceView() : null
  const hidePrices = priceView?.kind === 'hidden'
  const products = productsInCollection(filterProductsForMode(allProducts, mode), slug)

  const theme = occasionTheme(slug)
  // The whole page takes the occasion's colours: storefront tokens are overridden inside this wrapper.
  const themeVars = { '--rg-gold': theme.accent, '--rg-paper': theme.paper, '--rg-sand': theme.sand, background: theme.paper } as React.CSSProperties

  return (
    <SiteShell>
      <div style={themeVars}>
        <section className="relative overflow-hidden text-white" style={{ background: theme.banner }}>
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-90" style={{ background: patternCss(theme.pattern, theme.glow) }} />
          {theme.art ? (
            <div className="absolute inset-y-0 right-0 hidden w-[52%] md:block">
              <MediaImage entry={theme.art} alt="" fill priority sizes="52vw" className="object-cover object-left opacity-80" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/20 to-transparent" />
            </div>
          ) : null}
          <Container className="relative py-14 sm:py-20">
            <nav aria-label="Breadcrumb" className="text-[12.5px] text-white/60">
              <Link href={mode === 'personalized' ? '/personalized' : '/home'} className="hover:text-white">Home</Link>
              <span className="mx-2">/</span>
              <Link href="/collections" className="hover:text-white">Occasions</Link>
            </nav>
            <p className="mt-6 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.3em]" style={{ color: theme.glow }}>
              <span aria-hidden="true" className="h-px w-8 bg-current opacity-70" /> {theme.eyebrow}
            </p>
            <h1 className="mt-3 max-w-xl font-serif text-[40px] font-normal leading-[1.03] sm:text-[60px]">{collection.title}</h1>
            <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/75">{theme.tagline}</p>
            {hidePrices ? (
              <Link href={`/login?corporate=1&next=${encodeURIComponent(`/collections/${slug}`)}`} className="mt-7 inline-flex rounded-full bg-white px-5 py-2.5 text-[13px] font-medium text-[var(--rg-ink)]">Sign in to see prices</Link>
            ) : null}
          </Container>
        </section>
        <Container className="py-10 sm:py-14">
          {products.length ? (
            // Prices are stripped before they reach the (client) browser component when they must stay hidden.
            <CatalogueBrowser bestsellerIds={await getBestsellerIds().catch(() => [] as string[])} products={priceView ? applyCorporatePrices(products, priceView) : products} hidePrices={hidePrices} hrefBase={productHrefBase(mode)} purchasable={mode === 'personalized'} quoteAccess={corporateAccess(priceView)} returnTo={`/collections/${slug}`} />
          ) : (
            <div className="relative overflow-hidden rounded-[28px] px-6 py-20 text-center text-white" style={{ background: theme.banner }}>
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-80" style={{ background: patternCss(theme.pattern, theme.glow) }} />
              <p className="relative text-[11px] font-semibold uppercase tracking-[0.3em]" style={{ color: theme.glow }}>New collection</p>
              <p className="relative mt-3 font-serif text-[30px] sm:text-[38px]">We&apos;re curating this collection</p>
              <p className="relative mx-auto mt-3 max-w-md text-[15px] text-white/70">Tell us what you need for this occasion and we will put a selection together for you.</p>
              <div className="relative mt-7 flex flex-wrap justify-center gap-3">
                <Link href={`/request-quote?occasion=${slug}`} className="rounded-full bg-white px-6 py-3 text-[13.5px] font-medium text-[var(--rg-ink)]">Ask for a quote</Link>
                <Link href={catalogueBase(mode)} className="rounded-full border border-white/40 px-6 py-3 text-[13.5px] font-medium text-white">Browse all gifts</Link>
              </div>
            </div>
          )}
        </Container>
      </div>
    </SiteShell>
  )
}
