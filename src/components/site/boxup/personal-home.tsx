import Link from 'next/link'
import { Gift } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'
import { StoreMarquee } from '@/components/site/store-marquee'
import { HeroBanner, type HeroSlide } from '@/components/site/boxup/hero-banner'
import { TabbedProducts } from '@/components/site/boxup/tabbed-products'
import { BoxupProductCard, EmptyTile } from '@/components/site/boxup/boxup-product-card'
import { TrendingReels } from '@/components/site/boxup/trending-reels'
import { buildReels } from '@/components/site/boxup/reels-data'
import { createPicker } from '@/components/site/boxup/unique-picker'
import { LuxuryPromise } from '@/components/site/boxup/luxury-promise'
import { ArtOfGifting } from '@/components/site/boxup/art-of-gifting'
import { GiftQuiz } from '@/components/site/boxup/gift-quiz'
import { BUDGET_BANDS, PERSONAL_OCCASIONS, productsForOccasion } from '@/lib/catalogue/collections'
import { filterProductsForMode, getPublicCatalogueProducts, getPublicCategories, type PublicProduct } from '@/lib/catalogue/products'
import { homeCategoryTiles, withLiveProducts } from '@/lib/catalogue/curate'
import { catalogueHref } from '@/lib/site/gift-mode'

/**
 * Personalised (B2C) home page, section for section like the reference storefront's personal home:
 * banners, strip, category arches, most-loved tabs, trending reels, budget cards, personalised picks,
 * make-your-own-hamper, gift quiz, celebration grid, photo wall and an about block.
 * Every product, price, category and occasion comes from the live catalogue; empty spots stay empty.
 */

const BUDGET_TIERS = [
  { band: '0-500', title: 'Elegant Finds', pill: 'Under ₹500' },
  { band: '500-1000', title: 'Premium Selections', pill: '₹500 - ₹1000' },
  { band: '1000-2000', title: 'Exquisite Indulgence', pill: '₹1000 - ₹2000' },
  { band: '2000-5000', title: 'Bespoke Luxury', pill: 'Above ₹2000' },
]

const SLIDES: HeroSlide[] = [
  { key: 'festive', photo: null, tone: '#14141F', alt: 'Festive hamper of dry fruits in jars with ribbons', eyebrow: '', title: 'This festive season,', highlight: 'let the gift glow too', subtitle: 'Festive Gift Hampers', cta: { href: '/personalized/catalogue', label: 'Explore Now' } },
  { key: 'personal', photo: null, tone: '#1C1A22', alt: 'Leather bag, bottle, notebook and earbuds with a gift box', eyebrow: '', title: 'Thoughtfully Personalised', highlight: 'to leave a lasting impression', subtitle: 'Personalise Your Gift', cta: { href: '/personalized/catalogue', label: 'Personalise Your Gift' } },
  { key: 'hamper', photo: null, tone: '#17161D', alt: 'Black gift box with bottle, notebook, pen and mug', eyebrow: '', title: 'Make it', highlight: 'YOUR way!', subtitle: 'Make your Own Hamper', cta: { href: '/personalized/catalogue', label: 'Discover Now' } },
  { key: 'thanks', photo: null, tone: '#1E1B17', alt: 'Gold gift box with a thank-you card, sparkling juice and chocolates', eyebrow: '', title: 'Every thank-you,', highlight: 'beautifully wrapped', subtitle: 'Thank You Gifts', cta: { href: '/collections/thank-you-gifts', label: 'Explore More' } },
]

function Title({ title, line, small = false }: { title: string; line?: string; small?: boolean }) {
  return (
    <div className="mx-auto max-w-5xl text-center">
      <h2 className={`font-serif font-normal tracking-[0.01em] text-[#14141F] ${small ? 'text-[1.6rem] sm:text-[30px]' : 'text-[1.75rem] sm:text-[34px]'}`}>{title}</h2>
      <div className="lux-rule" aria-hidden="true"><span className="text-[8px]">◆</span></div>
      {line ? <p className="mt-2 text-[15px] leading-relaxed text-[#14141F]">{line}</p> : null}
    </div>
  )
}

/** Products added in the last 45 days get the "New Arrival" badge. */
function newArrivalIds(products: PublicProduct[]) {
  const cutoff = Date.now() - 45 * 24 * 60 * 60 * 1000
  return products.filter((p) => p.created_at && new Date(p.created_at).getTime() >= cutoff).map((p) => p.id)
}

function withImage(products: PublicProduct[]) {
  return products.filter((p) => Boolean(p.image_url?.trim()))
}

export async function PersonalHome() {
  const all = await getPublicCatalogueProducts()
  const products = filterProductsForMode(all, 'personalized')
  const pictured = withImage(products)
  const categories = homeCategoryTiles(withLiveProducts(await getPublicCategories(), products), 5)
    const newIds = newArrivalIds(products)

  // Every photo on this page comes from the catalogue, and no product or photo appears twice.
  // Products are mixed across categories first so neighbouring tiles are not near-identical variants.
  const byCategory = new Map<string, PublicProduct[]>()
  for (const p of pictured) byCategory.set(p.category_id || 'other', [...(byCategory.get(p.category_id || 'other') || []), p])
  const queues = [...byCategory.values()]
  const mixed: PublicProduct[] = []
  for (let i = 0; queues.some((q) => q.length > i); i++) for (const q of queues) if (q[i]) mixed.push(q[i])
  const picker = createPicker(mixed)
  const inCategory = (id: string) => mixed.filter((p) => p.category_id === id)
  const inOccasion = (o: (typeof PERSONAL_OCCASIONS)[number]) => {
    const ids = new Set(productsForOccasion(products, o).map((p) => p.id))
    return mixed.filter((p) => ids.has(p.id))
  }

  // Banners use the art-directed images in public/site/hero, so every catalogue photo stays free for the sections below.
  const slides: HeroSlide[] = SLIDES.map((slide) => ({ ...slide, art: `/site/hero/p-${slide.key}.webp` }))
  const categorySamples = new Map(categories.map((c) => [c.id, picker.one(inCategory(c.id))]))
  const tabs = PERSONAL_OCCASIONS.map((o) => ({ slug: o.slug, label: o.title, href: o.href, products: picker.take(inOccasion(o), 8, false) }))
    // Occasions with products open first; an occasion with nothing yet stays as a tab with blank tiles.
    .sort((a, b) => Number(b.products.length > 0) - Number(a.products.length > 0))
  const reels = buildReels(PERSONAL_OCCASIONS.slice(0, 5).map((o) => ({ key: o.slug, title: o.title, href: o.href, products: productsForOccasion(products, o), frames: picker.take(inOccasion(o), 4) })))
  const tiers = BUDGET_TIERS.map((tier) => {
    const band = BUDGET_BANDS.find((b) => b.id === tier.band) ?? { min: 0, max: Infinity }
    const max = tier.band === '2000-5000' ? Infinity : band.max
    return { ...tier, sample: picker.one(mixed.filter((p) => (p.price || 0) >= band.min && (p.price || 0) < max), false) }
  })
  // Gifts that take a name, photo or message come first in the personalised section.
  const personalisedPicks = picker.take(mixed.filter((p) => p.customizationEnabled), 4)
  const hamperPhotos = picker.take(inCategory(categories[0]?.id ?? ''), 2)
  const quizPhoto = picker.one(mixed)
  const artPhoto = picker.one(mixed)
  const celebrations = PERSONAL_OCCASIONS.map((o) => ({ ...o, count: productsForOccasion(products, o).length, sample: picker.one(inOccasion(o)) }))
  const wall = picker.take(mixed, 24)
  const quizOccasions = PERSONAL_OCCASIONS.map((o) => ({ label: o.title, value: o.slug, href: o.href }))
  const quizBudgets = BUDGET_TIERS.map((t) => ({ label: t.pill, value: t.band }))

  return (
    <div className="bg-white">
      {/* 1. Banners */}
      <HeroBanner slides={slides} />

      {/* 2. Strip */}
      <StoreMarquee items={['Customise your Gifts', 'Pan-India delivery available']} />
      <LuxuryPromise />

      {/* 3. Gifts by categories: cream band, arch photos with a label plaque, small gift marks between */}
      <section className="relative overflow-hidden bg-[#F3EDE3] py-12">
        <Title title="Gifts By Categories" />
        <div className="mx-auto mt-9 flex max-w-6xl items-start justify-start gap-3 overflow-x-auto px-4 [scrollbar-width:none] sm:justify-center sm:px-8">
          {(categories.length ? categories : Array.from({ length: 5 }, () => null)).map((category, i, list) => (
            <div key={category ? category.id : `c-${i}`} className="flex shrink-0 items-start gap-3">
              {category ? (
                <Link href={catalogueHref('personalized', { category: category.id })} className="group block w-[150px] text-center sm:w-[198px]">
                  <span className="relative block aspect-[198/174] overflow-hidden rounded-t-full bg-[#EEE6D8]">
                    <ProductImage src={categorySamples.get(category.id)?.image_url ?? null} alt={category.name} size="md" fit="cover" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-105" />
                  </span>
                  <span className="relative -mt-0.5 block bg-white px-2 py-2.5 font-serif text-[15px] text-[#14141F] shadow-[0_2px_6px_rgba(0,0,0,0.06)]">{category.name}</span>
                </Link>
              ) : (
                <span className="block w-[150px] sm:w-[198px]"><span className="block aspect-[198/174] rounded-t-full bg-[#EEE6D8]" /><span className="block h-10 bg-white" /></span>
              )}
              {i < list.length - 1 ? <Gift size={18} strokeWidth={1.2} className="mt-[70px] hidden shrink-0 text-[#B08A4E] sm:block" aria-hidden="true" /> : null}
            </div>
          ))}
        </div>
      </section>

      {/* 4. Most loved */}
      <section className="py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-[80px]">
          <Title title="Most Loved Gift Hampers" line="Explore thoughtful gifts for parents, family, partners, siblings and friends, and make every occasion more memorable with gifts chosen with care." />
          <div className="mt-6">
            <TabbedProducts tabs={tabs} newIds={newIds} hrefBase="/personalized/product" />
          </div>
        </div>
      </section>

      {/* 5. Trending reels */}
      <section className="py-8">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Trending Gifts for You" />
          <TrendingReels reels={reels} />
        </div>
      </section>

      {/* 6. Budget cards */}
      <section className="py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-[80px]">
          <Title title="Luxury Gift Hampers in India for Every Occasion" />
          <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-8">
            {tiers.map((tier) => (
              <Link key={tier.band} href={catalogueHref('personalized', { budget: tier.band })} className="group relative block aspect-[296/360] overflow-hidden bg-[#F6F1E8]">
                {tier.sample ? <ProductImage src={tier.sample.image_url} alt="" size="md" fit="cover" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-105" /> : null}
                <span className="absolute inset-x-[10%] top-4 bg-[#F6F1E8]/95 py-1.5 text-center font-serif text-[15px] text-[#14141F]">{tier.title}</span>
                <span className="absolute inset-x-[10%] bottom-4 bg-black py-2 text-center text-[14px] text-white">{tier.pill}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Personalised picks on a cream band */}
      <section className="bg-[#F3EDE3] py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-[80px]">
          <Title small title="Unique Personalized & Customized Gifts for Loved Ones" line="Make every celebration memorable with unique personalized & customized gifts. Explore thoughtful gift ideas created especially for your loved ones." />
          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-2">
            {Array.from({ length: 4 }, (_, i) => personalisedPicks[i] || null).map((product, i) =>
              product ? <BoxupProductCard key={product.id} product={product} href={`/personalized/product/${product.id}`} isNew={newIds.includes(product.id)} /> : <EmptyTile key={`p-${i}`} />,
            )}
          </div>
          <div className="mt-8 text-center">
            <Link href="/personalized/catalogue" className="inline-flex rounded-md bg-white px-8 py-2.5 font-serif text-sm text-[#14141F] hover:bg-[#F6F1E8]">View all</Link>
          </div>
        </div>
      </section>

      {/* 8. Make your own hamper: two photos with a round button in the middle */}
      <section className="py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-[80px]">
          <Title title="Make your Own Hamper" line="Make your own gifts hamper with personalized choices. Pick your favorite gifts, create a unique hamper, and make every occasion extra special." />
          <div className="relative mt-7 grid grid-cols-2 gap-5">
            {[0, 1].map((i) => (
              <div key={i} className="relative aspect-[630/420] overflow-hidden bg-[#F6F1E8]">
                {hamperPhotos[i] ? <ProductImage src={hamperPhotos[i].image_url} alt={hamperPhotos[i].name} size="hero" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
              </div>
            ))}
            <Link
              href="/personalized/catalogue"
              className="absolute left-1/2 top-1/2 flex h-28 w-28 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-8 border-[#B08A4E]/30 bg-white px-3 text-center font-serif text-[15px] leading-tight text-[#B08A4E] shadow-lg transition-transform hover:scale-105 sm:h-36 sm:w-36 sm:text-lg"
            >
              Make your Own Hamper
            </Link>
          </div>
        </div>
      </section>

      {/* 8b. The art of gifting: how it works, on midnight */}
      <ArtOfGifting
        photo={artPhoto ?? null}
        steps={[
          { title: 'Choose the gift', text: 'Browse by occasion, category or budget, or let the gift finder narrow it down for you.' },
          { title: 'Make it personal', text: 'Add a name, a photo or a message on the gifts that can carry one.' },
          { title: 'We wrap and deliver', text: 'Your order is packed and sent across India, tracked from dispatch to the doorstep.' },
        ]}
        cta={{ href: '/personalized/catalogue', label: 'Start Gifting' }}
      />

      {/* 9. Gift quiz */}
      <section className="py-12">
        <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 sm:px-[80px] lg:grid-cols-[1fr_1.1fr]">
          <div className="relative aspect-[4/3] overflow-hidden bg-[#F6F1E8]">
            {quizPhoto ? <ProductImage src={quizPhoto.image_url} alt={quizPhoto.name} size="hero" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
          </div>
          <GiftQuiz occasions={quizOccasions} budgets={quizBudgets} catalogue="/personalized/catalogue" />
        </div>
      </section>

      {/* 10. Celebrations: an edge-to-edge bento grid (one feature tile, four smaller) with no gaps left over */}
      <section className="py-14">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-[80px]">
          <Title title="Elegant Gifts for Every Celebration" line="Find elegant and thoughtful gifts for every special occasion. Explore unique birthday, anniversary, housewarming and thank-you gifts designed to make celebrations memorable." />
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:h-[640px] lg:grid-cols-4 lg:grid-rows-2">
            {celebrations.slice(0, 5).map((o, i) => (
              <Link
                key={o.slug}
                href={o.href}
                className={`group relative block overflow-hidden bg-[#14141F] ${i === 0 ? 'col-span-2 aspect-[4/3] lg:row-span-2 lg:aspect-auto' : 'aspect-square lg:aspect-auto'}`}
              >
                {o.sample ? (
                  <ProductImage src={o.sample.image_url} alt={o.title} size={i === 0 ? 'hero' : 'md'} fit="cover" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-[1200ms] ease-out group-hover:scale-110" />
                ) : null}
                <span className="absolute inset-0 bg-gradient-to-t from-[#0B0B12]/90 via-[#0B0B12]/25 to-transparent" />
                <span className="pointer-events-none absolute inset-3 border border-[#D8B478]/0 transition-colors duration-500 group-hover:border-[#D8B478]/70" />
                <span className="absolute inset-x-5 bottom-5 text-white sm:inset-x-6 sm:bottom-6">
                  <span className="block text-[10px] uppercase tracking-[0.28em] text-[#D8B478]">{o.count} gifts</span>
                  <span className={`mt-1 block font-serif leading-tight ${i === 0 ? 'text-3xl sm:text-[40px]' : 'text-xl sm:text-2xl'}`}>{o.title}</span>
                  <span className="mt-3 inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.22em] text-white/85 transition-colors group-hover:text-[#D8B478]">
                    Explore <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">⟶</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Photo wall: two rows of portrait photos drifting in opposite directions */}
      <section className="overflow-hidden bg-[#F3EDE3] py-10" aria-label="Gift photos">
        {[0, 1].map((row) => {
          const items = (wall.length ? wall : Array.from({ length: 12 }, () => null)).filter((_, i) => i % 2 === row)
          const loop = [...items, ...items]
          return (
            <div key={row} className={`flex w-max gap-5 ${row ? 'photo-wall-reverse mt-5' : 'photo-wall'}`} aria-hidden="true">
              {loop.map((p, i) => (
                <span key={`${row}-${i}`} className="relative block h-[266px] w-[200px] shrink-0 overflow-hidden rounded-md bg-[#EEE6D8]">
                  {p ? <ProductImage src={p.image_url} alt="" size="md" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
                </span>
              ))}
            </div>
          )
        })}
      </section>

      {/* 12. About block */}
      <section className="py-10">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-[80px]">
          <h2 className="font-serif text-2xl text-[#121212]">Personalised Gift Hampers in India for Every Occasion</h2>
          <p className="mt-4 text-[14px] leading-relaxed text-[#14141F]">
            Discover personalised gifts and hampers from Robust Gifting, with {products.length} gifts across {categories.length} categories. Add names, photos and messages to make each one feel made for the person receiving it, whether it is a birthday, an anniversary, a housewarming or just because.
          </p>
          <details className="group mt-2 text-[14px] leading-relaxed text-[#14141F]">
            <summary className="cursor-pointer list-none text-[#B08A4E] underline underline-offset-2">
              <span className="group-open:hidden">Read more...</span>
              <span className="hidden group-open:inline">Read less</span>
            </summary>
            <p className="mt-3">Shop by occasion: {PERSONAL_OCCASIONS.map((o, i) => (
              <span key={o.slug}>{i ? ' | ' : ''}<Link href={o.href} className="text-[#B08A4E] hover:underline">{o.title}</Link></span>
            ))}.</p>
            <p className="mt-3">Shop by budget: {BUDGET_TIERS.map((t, i) => (
              <span key={t.band}>{i ? ' | ' : ''}<Link href={catalogueHref('personalized', { budget: t.band })} className="text-[#B08A4E] hover:underline">{t.title} ({t.pill})</Link></span>
            ))}.</p>
            <p className="mt-3">Every gift is packed with care and delivered across India, with tracking from dispatch to your door.</p>
          </details>
        </div>
      </section>
    </div>
  )
}
