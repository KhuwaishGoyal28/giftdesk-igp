import Link from 'next/link'
import { ArrowRight, BadgeCheck, Briefcase, FileText, Heart, Lock, PenTool, Truck } from 'lucide-react'
import { Container, MobileSeeAll, SectionHead } from '@/components/store/section'
import { HeroCarousel, type HeroSlideData } from '@/components/store/hero-carousel'
import { ArchRow, BudgetSignboard, CelebrationTiles, ExploreBlobs, SealBand, TallPhotoCards } from '@/components/store/showcase'
import { Rail } from '@/components/store/rail'
import { StoreProductCard } from '@/components/store/product-card'
import { GiftStories, type StoryCard } from '@/components/store/gift-stories'
import { MakeItYours, OrderSteps, PillLink } from '@/components/store/blocks'
import { Reveal } from '@/components/store/reveal'
import { QuickBulkForm } from '@/components/site/quick-bulk-form'
import { LogoOnEveryPiece } from '@/components/store/logo-on-every-piece'
import { TrustSection } from '@/components/site/trust-section'
import { getStorefrontContent } from '@/lib/site/storefront-content-server'
import { QuickAddToCart } from '@/components/site/quick-add-to-cart'
import { CorporateQuoteAction } from '@/components/store/corporate-quote-action'
import { filterProductsForMode, getPublicCatalogueProducts, type PublicProduct } from '@/lib/catalogue/products'
import { BUDGET_BANDS, CATALOGUE_OCCASIONS, PERSONAL_OCCASIONS, productsForOccasion } from '@/lib/catalogue/collections'
import { curateTrendingProducts } from '@/lib/catalogue/curate'
import { mergeTrending } from '@/lib/catalogue/trending'
import { getBestsellerIds, getTrendingProductIds } from '@/lib/catalogue/trending-data'
import { lineByKey, lineOf, summariseLines } from '@/lib/catalogue/product-lines'
import { GIFT_STORIES } from '@/lib/site/gift-stories'
import { getLiveBanners } from '@/lib/site/banners'
import { catalogueHref, productHref, type GiftMode } from '@/lib/site/gift-mode'
import { applyCorporatePrices, corporateAccess, type CorporatePriceView } from '@/lib/site/corporate-prices'
import { formatCurrency } from '@/lib/utils'
import { media, occasionTileMedia, type HeroKey } from '@/lib/placeholder-media'

/**
 * Editorial copy for the hero banners and programme cards. GENERATED for the redesign (not business records):
 * it names product types and services the catalogue and CRM really have, and makes no numeric or customer claims.
 * Art in public/site/hero was art-directed for the previous storefront and is reused here.
 */
type HeroCopy = Omit<HeroSlideData, 'cta' | 'art' | 'alt' | 'fallback'> & { media: HeroKey; cta: { label: string; to: { line?: string; path?: string } } }
/** Art for a hero slide, from lib/placeholder-media.ts (alt text lives with the image). */
const heroArt = (key: HeroKey) => {
  const entry = media('heroes', key)
  return { art: entry.src, fallback: entry.fallback, alt: entry.alt || '' }
}
const HERO: Record<GiftMode, HeroCopy[]> = {
  personalized: [
    { key: 'p-sets', media: 'personal-gift-sets', eyebrow: 'Gift sets', title: 'Boxed, bowed and', highlight: 'ready to give', line: 'Three to seven piece gift sets, put together from things people actually use.', cta: { label: 'Shop gift sets', to: { line: 'sets' } } },
    { key: 'p-personal', media: 'personal-keepsakes', eyebrow: 'Keepsakes', title: 'Gifts that', highlight: 'last for years', line: 'Diaries, bottles and desk pieces people use every day.', cta: { label: 'Explore diaries', to: { line: 'diaries' } } },
    { key: 'p-festive', media: 'personal-festive', eyebrow: 'Festive', title: 'Festive gifting,', highlight: 'sorted early', line: 'Hampers and sets for the season, for one person or the whole family.', cta: { label: 'Shop festive', to: { path: '/collections/festival-gifting' } } },
    { key: 'p-thanks', media: 'personal-thank-you', eyebrow: 'Thank you', title: 'Say thank you,', highlight: 'properly', line: 'Thoughtful gifts for the people who helped along the way.', cta: { label: 'Thank-you gifts', to: { path: '/collections/thank-you-gifts' } } },
  ],
  corporate: [
    { key: 'c-welcome', media: 'corporate-welcome-kit', eyebrow: 'Employee onboarding', title: 'Welcome kits', highlight: 'they keep using', line: 'Three and four piece sets, branded with your logo and packed for day one.', cta: { label: 'See welcome sets', to: { line: 'sets-3' } } },
    { key: 'c-corporate', media: 'corporate-events', eyebrow: 'Corporate gifting', title: 'Gifts with', highlight: 'your logo on them', line: 'Bottles, diaries, gadgets and complete sets, branded and dispatched across India.', cta: { label: 'Browse the catalogue', to: { path: '/catalogue' } } },
    { key: 'c-festive', media: 'corporate-festive-bulk', eyebrow: 'Festive programmes', title: 'Festive gifting', highlight: 'at any scale', line: 'Lock the brief early and every gift lands before the festival week.', cta: { label: 'Festive collection', to: { path: '/collections/festival-gifting' } } },
    { key: 'c-clients', media: 'corporate-client-appreciation', eyebrow: 'Client appreciation', title: 'Thank your clients', highlight: 'in style', line: 'Premium six and seven piece sets for leadership and key accounts.', cta: { label: 'See premium sets', to: { line: 'sets-6-7' } } },
  ],
}

const PROGRAMMES = [
  { title: 'Employee onboarding', text: 'Branded welcome sets for every new batch, sent to the office or to homes.', line: 'sets-3', art: media('occasions', 'employee-onboarding') },
  { title: 'Client appreciation', text: 'Fuller sets with subtle branding for leadership and key partners.', line: 'sets-6-7', art: media('occasions', 'client-appreciation') },
  { title: 'Festive gifting', text: 'One brief, one quotation, every gift packed and dispatched in time.', path: '/collections/festival-gifting', art: media('heroes', 'corporate-festive-bulk') },
  { title: 'Conferences & events', text: 'Bottles, diaries and keychains in bulk, delivered to the venue.', path: '/collections/conference-and-events', art: media('occasions', 'conferences-events') },
]

/** Round-robin across product lines so a rail never shows ten near-identical neighbours. */
/**
 * Products per home rail. Each rail links to its full listing, and every extra card adds to the page size that
 * phones have to download and lay out before the page is usable (10 keeps two full desktop rows' worth).
 */
const RAIL_SIZE = 10

function mixByLine(list: PublicProduct[], limit: number) {
  const queues = new Map<string, PublicProduct[]>()
  for (const p of list) {
    const key = lineOf(p)?.key || p.category_id || 'other'
    queues.set(key, [...(queues.get(key) || []), p])
  }
  const lanes = [...queues.values()]
  const out: PublicProduct[] = []
  for (let i = 0; out.length < limit && lanes.some((q) => q.length > i); i++) for (const q of lanes) if (q[i] && out.length < limit) out.push(q[i])
  return out
}

export async function StoreHome({ mode, priceView }: { mode: GiftMode; priceView?: CorporatePriceView }) {
  const personal = mode === 'personalized'
  const hidePrices = !personal && (!priceView || priceView.kind === 'hidden')
  const showPrices = !hidePrices
  const [all, trendingIds, banners, bestsellerIds, storefront] = await Promise.all([getPublicCatalogueProducts(), getTrendingProductIds().catch(() => []), getLiveBanners('public'), getBestsellerIds().catch(() => [] as string[]), getStorefrontContent()])
  // Corporate pages carry the viewer's corporate price (or none); personal pages keep the retail price.
  const inMode = filterProductsForMode(all, mode)
  const products = personal ? inMode : applyCorporatePrices(inMode, priceView ?? { kind: 'hidden', reason: 'anonymous', viewer: { kind: 'anonymous' } })
  const lines = summariseLines(products, 3)
  const sets = lines.filter((l) => l.group === 'sets').reverse()
  const lineHref = (key: string) => catalogueHref(mode, { line: key })
  const hrefOf = (p: PublicProduct) => productHref(mode, p.id)
  const priceLabel = (p: PublicProduct) => (showPrices ? formatCurrency(p.price) : null)

  // Photos are never repeated across the page's big tiles.
  const used = new Set<string>()
  const take = (list: PublicProduct[]) => {
    const pick = list.find((p) => p.image_url && !used.has(p.id))
    if (pick) used.add(pick.id)
    return pick || null
  }

  const newest = mixByLine([...products].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 80), RAIL_SIZE)
  const trending = mergeTrending(trendingIds, products, curateTrendingProducts(products, RAIL_SIZE), RAIL_SIZE)
  // Real activity keeps its ranking; the editorial fallback is mixed across ranges.
  const popular = trending.isReal ? trending.products : mixByLine(trending.products, RAIL_SIZE)
  const premium = mixByLine([...products].sort((a, b) => (b.price || 0) - (a.price || 0)).slice(0, 40), RAIL_SIZE)
  const setPool = products.filter((p) => lineOf(p)?.group === 'sets' && (hidePrices || (p.price || 0) > 0))
  const setBest = bestsellerIds.map((id) => setPool.find((p) => p.id === id)).filter((p): p is PublicProduct => Boolean(p))
  const setProducts = [...setBest, ...mixByLine(setPool.filter((p) => !setBest.includes(p)), RAIL_SIZE)].slice(0, RAIL_SIZE)
  const underBudget = mixByLine(products.filter((p) => (p.price || 0) > 0 && (p.price || 0) < 250), RAIL_SIZE)

  const occasionSource = personal ? PERSONAL_OCCASIONS : CATALOGUE_OCCASIONS
  const occasions = occasionSource
    .map((o) => {
      const list = productsForOccasion(products, o)
      return { slug: o.slug, title: o.title, line: o.line, href: o.href, count: list.length, list }
    })
    .map((o) => ({ ...o, sample: o.count > 0 ? take(mixByLine(o.list, 40).slice(3)) : null }))

  const bands = BUDGET_BANDS.map((b) => ({ id: b.id, label: b.label, count: products.filter((p) => (p.price || 0) >= b.min && (p.price || 0) < b.max).length })).filter((b) => b.count > 0)

  const stories: StoryCard[] = GIFT_STORIES.map((s) => {
    const inStory = s.skus.map((sku) => products.find((p) => p.sku === sku)).filter((p): p is PublicProduct => Boolean(p))
    const line = lineByKey(s.lineKey)
    const prices = inStory.map((p) => p.price || 0).filter((n) => n > 0)
    return {
      key: s.key,
      title: s.title,
      blurb: s.blurb,
      video: s.video,
      poster: s.poster,
      seeAllHref: lineHref(s.lineKey),
      seeAllLabel: `See all ${line?.label.toLowerCase() || 'gifts'}`,
      fromLabel: showPrices && prices.length ? `from ${formatCurrency(Math.min(...prices))}` : null,
      products: inStory.map((p) => ({ id: p.id, name: p.name, image_url: p.image_url, href: hrefOf(p), eyebrow: lineOf(p)?.label || p.category_name, priceLabel: priceLabel(p) })),
    }
  }).filter((s) => s.products.length > 0)

  const featurePiece = take(products.filter((p) => lineOf(p)?.key === 'diaries')) || take(products)

  const bannerSlides: HeroSlideData[] = banners
    .filter((b) => b.image_url)
    .map((b) => ({ key: `b-${b.id}`, art: b.image_url as string, alt: b.title, eyebrow: b.occasion, title: b.title, line: b.subtitle, cta: { href: b.link_url || catalogueHref(mode), label: b.cta_label || 'Shop now' }, remote: true }))
  const slides: HeroSlideData[] = [
    ...bannerSlides,
    ...HERO[mode].map(({ media: key, ...s }) => ({
      ...s,
      ...heroArt(key),
      // No prices on the rotating banners.
      fromLabel: null,
      cta: { label: s.cta.label, href: s.cta.to.line ? lineHref(s.cta.to.line) : s.cta.to.path || catalogueHref(mode) },
    })),
  ]


  const bestsellerSet = new Set(bestsellerIds)
  const card = (p: PublicProduct) => (
    <StoreProductCard
      key={p.id}
      product={p}
      href={hrefOf(p)}
      hidePrices={hidePrices}
      retail={personal}
      bestseller={bestsellerSet.has(p.id)}
      action={personal ? <QuickAddToCart variant="icon" product={p} productHref={hrefOf(p)} /> : undefined}
      footer={personal ? undefined : <CorporateQuoteAction product={p} access={corporateAccess(priceView)} returnTo="/home" />}
    />
  )

  // ── Section data (IGP-style home) ──────────────────────────────────────────
  const lineHrefOr = (key: string) => (lineByKey(key) && lines.some((l) => l.key === key) ? lineHref(key) : catalogueHref(mode))
  const lineFor = (key: string) => lines.find((l) => l.key === key)
  const photoFromLine = (key: string) => take(products.filter((p) => lineOf(p)?.key === key))
  const arches = [
    { key: 'new', title: 'New arrivals', href: catalogueHref(mode, { sort: 'newest' }), art: occasionTileMedia('new-arrivals'), photo: take(newest), badge: 'New' },
    // An occasion with no products yet still shows; it opens Request a Quote with the occasion filled in.
    ...occasions.map((o) => ({ key: o.slug, title: o.title, href: o.count > 0 ? o.href : `/request-quote?occasion=${o.slug}`, art: occasionTileMedia(o.slug), photo: o.sample, badge: o.count > 0 ? null : 'New' })),
    { key: 'sets', title: 'Gift sets', href: lineHrefOr('sets-6-7'), art: occasionTileMedia('gift-sets'), photo: photoFromLine('sets-6-7'), badge: null },
    { key: 'eco', title: 'Eco gifts', href: lineHrefOr('eco-notebooks'), art: occasionTileMedia('eco-gifts'), photo: photoFromLine('eco-notebooks'), badge: null },
  ].slice(0, 8)
  const celebration = ['sets-3', 'sets-4', 'sets-6-7', 'bottles', 'diaries', 'gadgets']
    .map((key) => lineFor(key))
    .filter((l): l is NonNullable<typeof l> => Boolean(l))
    .map((l) => ({
      key: l.key,
      title: l.label,
      href: lineHref(l.key),
      photo: take(products.filter((p) => lineOf(p)?.key === l.key).slice(2)),
      tag: null,
      note: showPrices && l.minPrice ? `from ${formatCurrency(l.minPrice)}` : personal ? null : 'Brand with your logo',
    }))
  const explore = [
    { key: 'x-new', title: 'New arrivals', href: catalogueHref(mode, { sort: 'newest' }), photo: take(newest.slice(4)), badge: 'New' },
    { key: 'x-sets', title: '5 in 1 gift sets', href: lineHrefOr('sets-5'), photo: photoFromLine('sets-5'), badge: null },
    { key: 'x-eco', title: 'Eco-friendly', href: lineHrefOr('eco-notebooks'), photo: photoFromLine('eco-notebooks'), badge: null },
    { key: 'x-tech', title: 'Gadgets', href: lineHrefOr('gadgets'), photo: photoFromLine('gadgets'), badge: null },
    { key: 'x-desk', title: 'Desk stands', href: lineHrefOr('desk-stands'), photo: photoFromLine('desk-stands'), badge: null },
    { key: 'x-bulk', title: personal ? 'Bulk orders' : 'Custom kits', href: '/request-quote', photo: photoFromLine('sets-4'), badge: null },
  ]
  const tallCards = personal
    ? [
        { key: 'm-festive', title: 'Festive gifting', text: 'Hampers and sets for the season.', href: '/collections/festival-gifting', art: media('heroes', 'personal-festive') },
        { key: 'm-thanks', title: 'Say thank you', text: 'For the people who helped along the way.', href: '/collections/thank-you-gifts', art: media('occasions', 'thank-you') },
        { key: 'm-personal', title: 'Timeless keepsakes', text: 'Diaries and desk pieces that last for years.', href: lineHrefOr('diaries'), art: media('heroes', 'personal-keepsakes') },
        { key: 'm-hamper', title: 'Ready-made sets', text: 'Boxed and bowed, ready to give.', href: lineHrefOr('sets-4'), art: media('occasions', 'gift-sets') },
      ]
    : PROGRAMMES.map((p) => ({ key: p.title, title: p.title, text: p.text, href: p.line ? lineHref(p.line) : p.path!, art: p.art }))
  const signs = showPrices
    ? [
        { key: '0-100', top: 'Under', big: '₹100' },
        { key: '100-250', top: '₹100 to', big: '₹250' },
        { key: '250-500', top: '₹250 to', big: '₹500' },
        { key: '500-1000', top: '₹500 to', big: '₹1000' },
        { key: '1000+', top: 'Premium', big: '₹1000+' },
      ]
        .filter((s) => bands.some((b) => b.id === s.key))
        .map((s) => ({ ...s, href: catalogueHref(mode, { budget: s.key }), count: null }))
    : [
        { key: 'h-25', top: 'For up to', big: '25 people', href: '/request-quote', count: 'Small teams' },
        { key: 'h-100', top: 'For', big: '25–100', href: '/request-quote', count: 'Departments & events' },
        { key: 'h-500', top: 'For', big: '100–500', href: '/request-quote', count: 'Company-wide' },
        { key: 'h-500p', top: 'For', big: '500+', href: '/request-quote', count: 'Large programmes' },
      ]

  return (
    <div className="pb-4">
      <h1 className="sr-only">{personal ? 'Robust Gifting — personal gifts, gift sets and everyday gifts delivered across India' : 'Robust Gifting — corporate gifts and gift sets, branded with your logo and delivered across India'}</h1>

      {/* Hero */}
      <div className="pt-5 sm:pt-6">
        <HeroCarousel slides={slides} />
      </div>

      {/* Promise strip */}
      <Container className="mt-6">
        <div className="flex flex-col items-start gap-3 rounded-2xl px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-7" style={{ background: 'linear-gradient(90deg,#FFFDF8,#F6EEDF)', boxShadow: 'inset 0 0 0 1px #E8DCC4' }}>
          <p className="text-[15px] text-[var(--rg-ink)] sm:text-[16px]">
            <span className="font-serif text-[18px] italic text-[var(--rg-gold-ink)]">Our promise —</span> {personal ? 'You choose the gift, we pack it with care and deliver it across India.' : 'You choose the gift, we take care of branding, packing and dispatch.'}
          </p>
          <div className="flex flex-wrap gap-2 text-[12px] text-[var(--rg-ink)]/70">
            {(personal ? ['Gift-ready packing', 'Secure online payment', 'Tracked delivery', 'GST invoice'] : ['Logo branding', 'Mockup before print', 'Tracked delivery', 'GST invoice']).map((t) => (
              <span key={t} className="rounded-full border border-[var(--rg-line)] bg-white px-3 py-1">{t}</span>
            ))}
          </div>
        </div>
      </Container>

      {!personal && priceView?.kind === 'client' ? (
        <Container className="mt-6">
          <div className="flex flex-col gap-2 rounded-2xl bg-[var(--rg-gold-soft)] px-5 py-4 text-[var(--rg-ink)] sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <p className="text-[14px]">You are signed in. Prices shown are your company&apos;s corporate prices.</p>
            <Link href="/portal/catalogue" className="text-[13px] font-medium underline underline-offset-4">Open your client portal</Link>
          </div>
        </Container>
      ) : null}

      {hidePrices ? (
        <Container className="mt-6">
          <div className="flex flex-col gap-3 rounded-2xl bg-[var(--rg-ink)] px-5 py-4 text-white sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <p className="flex items-center gap-3 text-[14px] text-white/80">
              <Lock size={16} className="shrink-0 text-[var(--rg-gold-2)]" />
              {priceView?.kind === 'hidden' && priceView.reason === 'pending'
                ? 'Your account is waiting to be linked to your company. Prices appear as soon as our team links it.'
                : 'Corporate prices are shown after you sign in with your work email. Browse everything freely until then.'}
            </p>
            <Link href={priceView?.kind === 'hidden' && priceView.reason === 'pending' ? '/request-quote' : '/login?corporate=1&next=%2Fhome'} className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-[13px] font-medium text-[var(--rg-ink)] hover:bg-[var(--rg-gold-2)]">
              {priceView?.kind === 'hidden' && priceView.reason === 'pending' ? 'Contact us' : 'Sign in for prices'} <ArrowRight size={14} />
            </Link>
          </div>
        </Container>
      ) : null}

      <Reveal>
      {/* Arched occasion row */}
      {arches.length ? (
        <Container className="mt-10 sm:mt-12">
          <ArchRow items={arches} />
        </Container>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Celebration tiles */}
      {celebration.length ? (
        <section className="mt-14 border-y border-[var(--rg-line)]/70 bg-white py-12 sm:mt-20 sm:py-16"><Container>
          <SectionHead eyebrow="Shop by range" title={personal ? 'Something for every celebration' : 'Gift sets & ranges for every team'} line={personal ? 'Gift sets and everyday pieces, chosen to go together.' : 'Complete sets and everyday pieces, ready for your logo.'} href={catalogueHref(mode)} linkLabel="View all" />
          <CelebrationTiles items={celebration} />
        </Container></section>
      ) : null}
      </Reveal>

      {/* Your logo on every piece (corporate) */}
      {!personal ? (
        <Reveal className="mt-14 sm:mt-20">
          <LogoOnEveryPiece />
        </Reveal>
      ) : null}

      {/* Client logos, numbers and testimonials from CRM > Settings; hidden until something is entered. */}
      <TrustSection content={storefront} />

      <Reveal>
      {/* New arrivals */}
      {newest.length ? (
        <Container className="mt-12 sm:mt-16">
          <SectionHead eyebrow="Just in" title="Newly added gifts" line="The latest picks for every occasion." href={catalogueHref(mode, { sort: 'newest' })} />
          <Rail label="New arrivals">{newest.map((p) => card(p))}</Rail>
          <MobileSeeAll href={catalogueHref(mode, { sort: 'newest' })} />
        </Container>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Budget signboard */}
      {signs.length ? (
        <Container className="mt-12 sm:mt-16">
          <SectionHead eyebrow="Shop by budget" title={showPrices ? 'Budget-friendly gifts' : 'Plan by headcount'} line={showPrices ? 'Price per piece. Bulk quantities can be quoted lower.' : 'Tell us how many people you are gifting; we will suggest gifts that fit.'} />
          <BudgetSignboard signs={signs} />
        </Container>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Gift sets by size: best sets as a priced carousel, with the sizes as quick links */}
      {setProducts.length ? (
        <section className="mt-12 py-10 sm:mt-16 sm:py-14" style={{ background: 'linear-gradient(180deg,#F4EBDD 0%,#F9F4EB 60%,#FBF7F0 100%)' }}>
          <Container>
            <SectionHead eyebrow="Ready to gift" title={personal ? 'Gift sets, by how much is inside' : 'Ready-made corporate gift sets'} line={personal ? 'Three to seven pieces, boxed together and ready to give.' : 'Three to seven piece sets, ready for your logo.'} href={catalogueHref(mode, { line: 'sets' })} linkLabel="All gift sets" />
            <div className="-mt-1 mb-5 flex flex-wrap gap-2" aria-label="Gift set sizes">
              {sets.map((l) => (
                <Link key={l.key} href={lineHref(l.key)} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rg-line)] bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[var(--rg-ink)] transition hover:border-[var(--rg-ink)]">
                  {l.short}
                  {showPrices && l.minPrice ? <span className="font-normal text-[var(--rg-muted)]">· from {formatCurrency(l.minPrice)}</span> : null}
                </Link>
              ))}
            </div>
            <Rail label="Best gift sets">{setProducts.map((p) => card(p))}</Rail>
            <MobileSeeAll href={catalogueHref(mode, { line: 'sets' })} />
          </Container>
        </section>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Gift Stories (video) */}
      {stories.length ? (
        <section className={personal ? 'mt-14 sm:mt-20' : 'mt-0 bg-[var(--rg-sand)] py-14 sm:py-20'}>
          <Container>
            <SectionHead eyebrow="Gift Stories" title="See the gifts up close" line="Short films of real pieces from the catalogue. Tap one to watch and shop what's in it." />
            <GiftStories stories={stories} />
          </Container>
        </section>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Popular */}
      {popular.length ? (
        <Container className="mt-14 sm:mt-20">
          <SectionHead eyebrow={trending.isReal ? 'Popular' : 'Hand-picked'} title={trending.isReal ? 'Popular picks' : "Editor's picks"} line={trending.isReal ? 'Based on recent orders and shortlists.' : 'A mix from across the ranges.'} href={catalogueHref(mode)} />
          <Rail label="Popular gifts">{popular.map((p) => card(p))}</Rail>
          <MobileSeeAll href={catalogueHref(mode)} />
        </Container>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Under 250 / premium */}
      {personal && underBudget.length ? (
        <Container className="mt-14 sm:mt-20">
          <SectionHead eyebrow="Small & thoughtful" title="Gifts under ₹250" href={catalogueHref(mode, { budget: '100-250' })} />
          <Rail label="Gifts under 250">{underBudget.map((p) => card(p))}</Rail>
        </Container>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Premium rail (corporate) */}
      {!personal && premium.length ? (
        <Container className="mt-14 sm:mt-20">
          <SectionHead eyebrow="Leadership & key clients" title="The premium shelf" line="The fuller sets and higher-value pieces in the range." href={catalogueHref(mode, { sort: hidePrices ? 'newest' : 'price_high' })} />
          <Rail label="Premium gifts">{premium.map((p) => card(p))}</Rail>
        </Container>
      ) : null}
      </Reveal>

      <Reveal>
      {/* Explore more */}
      <section className="mt-14 border-y border-[var(--rg-line)]/70 bg-white py-12 sm:mt-20 sm:py-16"><Container>
        <SectionHead eyebrow="Discover" title="Explore more gifting choices" line={personal ? 'A wide range of gifts for personal moments and small teams.' : 'A wide range of gifts for teams, clients and events.'} />
        <ExploreBlobs items={explore} />
      </Container></section>
      </Reveal>

      <Reveal>
      {/* Tall cards */}
      <Container className="mt-12 sm:mt-16">
        <SectionHead eyebrow="Occasions" title={personal ? 'Gifts for every moment' : 'Programmes we put together'} line={personal ? 'Pick the moment, we will help with the gift.' : 'Tell us the occasion and the headcount; we suggest the gifts, brand them and get them there.'} href={personal ? '/collections' : '/request-quote'} linkLabel={personal ? 'All occasions' : 'Start a brief'} />
        <TallPhotoCards items={tallCards} />
      </Container>
      </Reveal>

      <Reveal>
      {/* Personalisation */}
      <Container className="mt-14 sm:mt-20">
          <MakeItYours
            mode={mode}
            product={featurePiece}
            showPrice={showPrices}
            cta={
              personal ? (
                <>
                  <PillLink href={catalogueHref(mode, { line: 'sets' })} variant="gold">Shop gift sets</PillLink>
                  <PillLink href={catalogueHref(mode)} variant="ghost">Browse all gifts</PillLink>
                </>
              ) : (
                <>
                  <PillLink href="/request-quote" variant="gold">Request a branded quote</PillLink>
                  <PillLink href="/catalogue" variant="ghost">Browse the catalogue</PillLink>
                </>
              )
            }
          />
      </Container>
      </Reveal>

      <Reveal>
      {/* Brand seal band */}
      <Container className="mt-12 sm:mt-16">
        <SealBand
          tagline={['Gifts that feel', 'personal']}
          points={[
            ...(personal
              ? [
                  { title: 'Hand-picked, gift-ready', icon: <BadgeCheck size={18} /> },
                  { title: 'Secure online payment', icon: <Lock size={18} /> },
                ]
              : [
                  { title: 'Logo branding on request', icon: <PenTool size={18} /> },
                  { title: 'Mockup before printing', icon: <BadgeCheck size={18} /> },
                ]),
            { title: 'Tracked delivery across India', icon: <Truck size={18} /> },
            { title: 'GST invoice with every order', icon: <FileText size={18} /> },
          ]}
        />
      </Container>
      </Reveal>

      <Reveal>
      {/* How it works / Why us */}
      <Container className="mt-14 sm:mt-20">
        <SectionHead eyebrow="Why Robust Gifting" title={personal ? 'Gifting, handled end to end' : 'How it works'} line={personal ? 'From choosing the gift to tracked delivery at the door.' : 'Four steps from choosing the gift to delivery, with your approval before anything is printed.'} />
        <OrderSteps variant={personal ? 'personal' : 'corporate-short'} />
      </Container>
      </Reveal>

      <Reveal>
      {/* Enquiry */}
      <section id="enquire" className="mt-14 scroll-mt-28 sm:mt-20">
        <Container>
          <div className="isolate grid overflow-hidden rounded-[28px] bg-[var(--rg-ink)] [clip-path:inset(0_round_28px)] lg:grid-cols-[1fr_1.05fr]">
            <div className="relative p-7 sm:p-10 lg:p-14">
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-2)]">{personal ? 'Buying in bulk?' : 'Bulk & corporate enquiry'}</p>
              <h2 className="mt-2 font-serif text-[30px] leading-[1.1] text-white sm:text-[40px]">
                {personal ? (
                  <>
                    Gifting for a whole team? <span className="rg-foil italic">Let&apos;s talk.</span>
                  </>
                ) : (
                  <>
                    Tell us the occasion. <span className="rg-foil italic">We&apos;ll build the quote.</span>
                  </>
                )}
              </h2>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">
                {personal ? 'Share the quantity, budget and date. Our team comes back with bulk pricing and a quotation. No checkout needed for bulk orders.' : 'Share the quantity, budget and date. An account manager comes back with options, branding and a quotation you can accept line by line. No checkout needed for bulk orders.'}
              </p>
              <ul className="mt-7 space-y-3 text-[14px] text-white/80">
                {(personal ? ['Quantities, budgets and dates discussed with you', 'Bulk pricing in one quotation', 'One point of contact through delivery'] : ['Quantities, budgets and dates discussed with you', 'Branding and packing options in the quotation', 'One point of contact through delivery']).map((t) => (
                  <li key={t} className="flex items-start gap-3">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rg-gold-2)]" />
                    {t}
                  </li>
                ))}
              </ul>
              <div className="mt-8 flex flex-wrap items-center gap-3 text-[13px] text-white/60">
                <Link href={personal ? '/' : '/personalized'} className="inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-white hover:bg-white hover:text-[var(--rg-ink)]">
                  {personal ? <Briefcase size={14} /> : <Heart size={14} />}
                  {personal ? 'Visit corporate gifting' : 'Shopping for one person?'}
                </Link>
              </div>
            </div>
            <div className="bg-[var(--rg-paper)] p-6 ring-1 ring-inset ring-[var(--rg-line)] sm:p-10 lg:p-12">
              <QuickBulkForm mode={mode} />
              <p className="mt-5 text-[13px] text-[var(--rg-muted)]">
                {personal ? 'Need it for a company?' : 'Prefer to share a detailed brief?'}{' '}
                <Link href="/request-quote" className="font-medium text-[var(--rg-ink)] underline underline-offset-4">
                  {personal ? 'Request a corporate quote' : 'Open the full quote form'}
                </Link>
              </p>
            </div>
          </div>
        </Container>
      </section>
      </Reveal>
    </div>
  )
}
