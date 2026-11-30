import Link from 'next/link'
import { ProductImage } from '@/components/ui/product-image'
import { StoreMarquee } from '@/components/site/store-marquee'
import { QuoteForm } from '@/components/site/quote-form'
import { HeroBanner, type HeroSlide } from '@/components/site/boxup/hero-banner'
import { BoxupProductCard, EmptyTile } from '@/components/site/boxup/boxup-product-card'
import { TrendingReels } from '@/components/site/boxup/trending-reels'
import { buildReels } from '@/components/site/boxup/reels-data'
import { createPicker } from '@/components/site/boxup/unique-picker'
import { LuxuryPromise } from '@/components/site/boxup/luxury-promise'
import { ArtOfGifting } from '@/components/site/boxup/art-of-gifting'
import { mergeTrending } from '@/lib/catalogue/trending'
import { getTrendingProductIds } from '@/lib/catalogue/trending-data'
import { CATALOGUE_COLLECTIONS, CATALOGUE_OCCASIONS, productsInCollection } from '@/lib/catalogue/collections'
import { filterProductsForMode, getPublicCatalogueProducts, getPublicCategories, type PublicProduct } from '@/lib/catalogue/products'
import { curatePublicHome, homeCategoryTiles, withLiveProducts } from '@/lib/catalogue/curate'
import { formatCurrency, slugify } from '@/lib/utils'

/**
 * Corporate (B2B) home page, laid out section-for-section like a premium corporate-gifting page:
 * collection circles, photo banners, figures strip, product grids (all, festive, best sellers), brand logos,
 * trending tiles, promotional categories, how we work, signature solutions, FAQs, figures with the enquiry form,
 * articles, success stories, reviews, why choose us and an about block. Products, prices, categories, collections
 * and every number come from the live catalogue; where there are no logos or reviews to show, those rows carry
 * programmes, guides and tips instead, never invented clients or testimonials.
 */

const SLIDES: (HeroSlide & { collection: string })[] = [
  { key: 'festive', collection: 'festival-gifting', photo: null, tone: '#14141F', alt: 'Festive hamper of dry fruits in jars with ribbons', eyebrow: '', title: 'Rooted in tradition,', highlight: 'made for celebrations', subtitle: 'Festive Corporate Hampers', cta: { href: '/collections/festival-gifting', label: 'Shop Now' } },
  { key: 'corporate', collection: 'premium-corporate-gifts', photo: null, tone: '#1C1A22', alt: 'Leather laptop bag, bottle, notebook and earbuds with a gift box', eyebrow: '', title: 'Corporate gifts', highlight: 'with your logo', subtitle: 'Branded and delivered across India', cta: { href: '/catalogue', label: 'Explore More' } },
  { key: 'welcome', collection: 'new-joiner-essentials', photo: null, tone: '#17161D', alt: 'Black welcome kit with bottle, notebook, pen and mug carrying a company logo', eyebrow: '', title: 'Welcome kits', highlight: 'new joiners remember', subtitle: 'Employee Onboarding', cta: { href: '/collections/welcome-kits', label: 'Explore More' } },
  { key: 'clients', collection: 'client-appreciation', photo: null, tone: '#1E1B17', alt: 'Gold gift box with a thank-you card, sparkling juice and chocolates', eyebrow: '', title: 'Thank-you season,', highlight: 'gifts with a reason', subtitle: 'Client Appreciation Gifts', cta: { href: '/collections/client-appreciation', label: 'Explore More' } },
]

const CATEGORY_COPY: Record<string, string> = {
  Drinkware: 'From mugs to bottles and tumblers, drinkware gets used every day and keeps your brand in sight.',
  'Tech & Electronics': 'Useful tech, from chargers to speakers, that earns a place on every desk.',
  'Bags & Travel': 'Carry pieces that travel with your team and take your brand along.',
  'Desk & Stationery': 'Notebooks, pens and desk kits that people reach for all day.',
  'Hampers & Gift Sets': 'Curated boxes ready to brand and send for any programme.',
  'Eco-Friendly Gifts': 'Sustainable gifts in cork, bamboo and recycled materials.',
}

const FAQS = [
  { q: 'What is corporate gifting?', a: 'Gifts a company sends to its employees, clients or partners, usually branded with the company logo, for onboarding, festivals, milestones and thank-yous.' },
  { q: 'Can corporate gifts carry our company logo?', a: 'Yes. Most products in the catalogue can be branded. We share a mockup for approval before production starts.' },
  { q: 'Is there a minimum order quantity?', a: 'Each product shows its minimum order quantity (MOQ) on its page. Pricing improves as quantities go up.' },
  { q: 'How do I get a quotation?', a: 'Shortlist products or tell us your brief through the enquiry form. Our team prepares a quotation you can accept item by item.' },
  { q: 'What is a good budget per gift?', a: 'Anything from under ₹500 per person for large teams to premium hampers for leadership and key clients. You can filter the catalogue by budget.' },
  { q: 'Do you deliver across India?', a: 'Yes. Orders are dispatched with courier tracking, and you can follow progress on the Track your order page.' },
  { q: 'Can I track my order?', a: 'Yes. Every order moves through procurement, printing, quality check, dispatch and delivery, and you can see its stage at any time.' },
  { q: 'How do invoices and payments work?', a: 'An invoice is raised against each delivered order. Partial payments are recorded and the balance is always shown.' },
]

const PROGRAMMES = ['Employee Onboarding', 'Diwali & Festive', 'Client Thank-yous', 'Work Anniversaries', 'Annual Meets', 'Conferences & Events', 'Leadership Offsites', 'Sales Kick-offs']

const GUIDES = [
  { collection: 'desk-essentials', tag: 'Onboarding', title: 'Building a welcome kit new joiners actually keep', text: 'Start with one hero piece people use every day, a bottle or a notebook, then add two smaller essentials and a printed note from the team.' },
  { collection: 'festival-gifting', tag: 'Festive', title: 'Festive gifting for large teams without losing the warmth', text: 'Pick one hamper, brand the sleeve rather than every item, and lock quantities early so dispatch lands before the festival week.' },
  { collection: 'client-appreciation', tag: 'Clients', title: 'Client thank-you gifts that feel personal, not promotional', text: 'Keep the logo small, choose something premium they would buy for themselves, and add a handwritten line from the account owner.' },
  { collection: 'sustainable-gifting', tag: 'Sustainability', title: 'Sustainable gifting: cork, bamboo and recycled materials', text: 'Low-waste gifts with plastic-free packing say as much about your company as the logo does.' },
]

const PLANS = [
  { collection: 'desk-essentials', title: 'Onboarding a new batch', brief: 'Every joiner gets the same branded kit on day one, packed and sent to the office or to their homes.' },
  { collection: 'executive-edit', title: 'Recognising leadership', brief: 'A smaller run of premium pieces for senior teams and key partners, with subtle branding and gift wrap.' },
  { collection: 'conference-and-events', title: 'Gifting at an event', brief: 'Useful takeaways for delegates and speakers, branded in bulk and delivered to the venue on schedule.' },
]

const TIPS = [
  'A small logo on a piece people love gets used far more than a big logo on something forgettable.',
  'Order samples of your top two options before you confirm a large quantity.',
  'Fix the delivery date first and plan branding and packing back from it.',
  'For remote teams, collect home addresses early; individual dispatch takes longer than bulk.',
]

function Title({ title, line }: { title: string; line?: string }) {
  return (
    <div className="mx-auto max-w-4xl text-center">
      <h2 className="font-serif text-[1.75rem] font-normal tracking-[0.01em] text-[#14141F] sm:text-[34px]">{title}</h2>
      <div className="lux-rule" aria-hidden="true"><span className="text-[8px]">◆</span></div>
      {line ? <p className="mt-2 font-serif text-base text-[#14141F]/85">{line}</p> : null}
    </div>
  )
}

function withImage(products: PublicProduct[]) {
  return products.filter((p) => Boolean(p.image_url?.trim()))
}

function Grid({ products, count = 8, hidePrices = false }: { products: PublicProduct[]; count?: number; hidePrices?: boolean }) {
  return (
    <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
      {Array.from({ length: count }, (_, i) => products[i] || null).map((product, i) =>
        product ? <BoxupProductCard key={product.id} product={product} href={`/catalogue/${product.id}`} hidePrices={hidePrices} /> : <EmptyTile key={`e-${i}`} />,
      )}
    </div>
  )
}

function ViewAll({ href, label = 'View All' }: { href: string; label?: string }) {
  return (
    <div className="mt-8 text-center">
      <Link href={href} className="inline-flex rounded-md bg-[#F6F1E8] px-8 py-2.5 font-serif text-sm text-[#14141F] hover:bg-[#EEE6D8]">{label}</Link>
    </div>
  )
}

export async function CorporateHome({ hidePrices = false }: { hidePrices?: boolean } = {}) {
  const products = filterProductsForMode(await getPublicCatalogueProducts(), 'corporate')
  const allCategories = withLiveProducts(await getPublicCategories(), products)
  const categories = homeCategoryTiles(allCategories, 6)
  const { trending: curatedTrending } = curatePublicHome(products, categories, CATALOGUE_COLLECTIONS, CATALOGUE_OCCASIONS)
  const { products: trending } = mergeTrending(await getTrendingProductIds(), products, curatedTrending)
  const pictured = withImage(products)

  // Every photo on this page comes from the catalogue, and no product or photo appears twice.
  // Products are mixed across categories first so neighbouring tiles are not near-identical variants.
  const byCategory = new Map<string, PublicProduct[]>()
  for (const p of pictured) byCategory.set(p.category_id || 'other', [...(byCategory.get(p.category_id || 'other') || []), p])
  const queues = [...byCategory.values()]
  const mixed: PublicProduct[] = []
  for (let i = 0; queues.some((q) => q.length > i); i++) for (const q of queues) if (q[i]) mixed.push(q[i])
  const picker = createPicker(mixed)
  const order = (list: PublicProduct[]) => {
    const ids = new Set(list.map((p) => p.id))
    return mixed.filter((p) => ids.has(p.id))
  }
  const inCollection = (slug: string) => order(productsInCollection(products, slug))

  // Banners use the art-directed images in public/site/hero, so every catalogue photo stays free for the sections below.
  const slides: HeroSlide[] = SLIDES.map((slide) => ({ ...slide, art: `/site/hero/c-${slide.key}.webp` }))
  const circles = CATALOGUE_COLLECTIONS.slice(0, 6).map((c) => ({ slug: c.slug, title: c.title, sample: picker.one(inCollection(c.slug)) }))
  const newest = picker.take([...pictured].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), 8)
  const festive = picker.take(inCollection('festival-gifting'), 8)
  const bestSellers = picker.take(order(withImage(trending)), 8)
  const reels = buildReels(
    ['welcome-kits', 'executive-edit', 'desk-essentials', 'premium-tech', 'sustainable-gifting'].map((slug) => {
      const c = CATALOGUE_COLLECTIONS.find((x) => x.slug === slug)!
      return { key: slug, title: c.title, href: `/collections/${slug}`, products: productsInCollection(products, slug), frames: picker.take(inCollection(slug), 4) }
    }),
    hidePrices,
  )
  const promo = categories.slice(0, 5).map((c) => ({ ...c, sample: picker.one(mixed.filter((p) => p.category_id === c.id)) }))
  const uniquePhotos = picker.take(mixed, 3)
  const signature = CATALOGUE_COLLECTIONS.slice(5, 10).map((c) => ({ ...c, sample: picker.one(inCollection(c.slug)) }))
  const faqPhoto = picker.one(mixed)
  const artPhoto = picker.one(mixed)
  const priceFrom = (list: PublicProduct[]) => {
    const prices = list.map((p) => Number(p.price)).filter((n) => n > 0)
    return prices.length ? Math.min(...prices) : null
  }
  const guides = GUIDES.map((g) => ({ ...g, photo: picker.one(inCollection(g.collection)) }))
  const plans = PLANS.map((plan) => {
    const items = productsInCollection(products, plan.collection)
    return { ...plan, count: items.length, from: hidePrices ? null : priceFrom(items), photo: picker.one(inCollection(plan.collection)), picks: picker.take(inCollection(plan.collection), 3, false) }
  })
  const tipPhotos = picker.take(mixed, TIPS.length)

  // Only real figures from the catalogue itself; nothing is estimated.
  const figures = [
    { value: `${products.length}`, label: 'Corporate Gifting Options' },
    { value: `${allCategories.length}`, label: 'Product Categories' },
    { value: `${CATALOGUE_COLLECTIONS.length}`, label: 'Curated Collections' },
    { value: `${CATALOGUE_OCCASIONS.length}`, label: 'Gifting Occasions' },
  ]

  return (
    <div className="bg-white">
      {/* 1. Collection circles */}
      <section className="bg-white py-5">
        <div className="mx-auto flex max-w-5xl justify-start gap-6 overflow-x-auto px-4 [scrollbar-width:none] sm:justify-center sm:gap-10">
          {circles.map((c) => (
            <Link key={c.slug} href={`/collections/${c.slug}`} className="group w-[84px] shrink-0 text-center">
              <span className="relative mx-auto block h-[72px] w-[72px] overflow-hidden rounded-full bg-[#EEE6D8] ring-1 ring-[#E6DCCD]">
                {c.sample ? <ProductImage src={c.sample.image_url} alt="" size="sm" fit="cover" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-110" /> : null}
              </span>
              <span className="mt-2 block text-[11px] leading-tight text-[#14141F]">{c.title}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* 2. Photo banners */}
      <HeroBanner slides={slides} />

      {/* 3. Figures strip */}
      <StoreMarquee items={['Pan-India Delivery', `${products.length} Corporate Gifting Options`, 'Logo Branding on Every Order', `${allCategories.length} Product Categories`]} />

      <LuxuryPromise corporate />

      {/* 4. All corporate gifts */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Corporate Gifting & Corporate Gifts for Businesses in India" line="Premium corporate gifts with your logo, delivered across India" />
          <Grid hidePrices={hidePrices} products={newest} />
          <ViewAll href="/catalogue" />
        </div>
      </section>

      {/* 5. Festive corporate gifting */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Festive Corporate Gifting" line="Shop festive gifts for your employees and clients, ready to brand and ship." />
          <Grid hidePrices={hidePrices} products={festive} />
          <ViewAll href="/collections/festival-gifting" />
        </div>
      </section>

      {/* 6. Best sellers */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Best Selling Corporate Gifts" line="Our popular promotional corporate gifts" />
          <Grid hidePrices={hidePrices} products={bestSellers} />
          <ViewAll href="/catalogue?sort=newest" />
        </div>
      </section>

      {/* 7. Programmes we gift for (in place of client logos, which are not published) */}
      <section className="border-y border-[#E4D6BC] bg-[#FBF8F3] py-8">
        <p className="text-center text-[11px] font-medium uppercase tracking-[0.32em] text-[#B08A4E]">Gifting for every programme</p>
        <div className="mx-auto mt-5 flex max-w-6xl flex-wrap items-center justify-center gap-x-6 gap-y-3 px-4">
          {PROGRAMMES.map((name, i) => (
            <span key={name} className="flex items-center gap-6 font-serif text-[17px] text-[#14141F] sm:text-[19px]">
              {i ? <span className="text-[8px] text-[#D8B478]" aria-hidden="true">◆</span> : null}
              {name}
            </span>
          ))}
        </div>
      </section>

      {/* 8. Trending reels */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Trending Corporate Gifts" />
          <TrendingReels reels={reels} />
        </div>
      </section>

      {/* 9. Promotional categories */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Best-selling Promotional Products" line="Promote your brand with our custom promotional gifts" />
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
            {promo.map((c) => (
              <div key={c.id} className="flex flex-col overflow-hidden rounded-md bg-[#F6F1E8]">
                <div className="relative aspect-[4/3] bg-[#EEE6D8]">
                  {c.sample ? <ProductImage src={c.sample.image_url} alt={c.name} size="md" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <p className="font-serif text-lg text-[#14141F]">{c.name}</p>
                  <p className="mt-2 flex-1 text-[13px] leading-relaxed text-[#14141F]/80">{CATEGORY_COPY[c.name] || 'Branded gifts from this category, ready to quote.'}</p>
                  <Link href={`/categories/${slugify(c.name)}`} className="mt-4 font-serif text-sm font-semibold text-[#B08A4E] hover:underline">View All</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10. How we work */}
      <section className="bg-[#F6F1E8] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="What Makes Us Unique?" line="We help companies send thoughtful, well branded gifts with a simple, stress-free process." />
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { title: 'Ready to Ship', photo: uniquePhotos[0], text: 'Pick from ready corporate gift options in the live catalogue, from onboarding kits to client thank-yous, and order in bulk.' },
              { title: 'Semi - Customised', photo: uniquePhotos[1], text: 'Like a product or set? We put your logo on it, share a mockup for approval and then produce it.' },
              { title: 'Custom Curated', photo: uniquePhotos[2], text: 'Tell us the brief and the budget per person and our team curates a box made just for your programme.' },
            ].map((card) => (
              <div key={card.title} className="overflow-hidden rounded-md bg-white">
                <div className="relative aspect-[390/410] bg-[#EEE6D8]">
                  {card.photo ? <ProductImage src={card.photo.image_url} alt={card.photo.name} size="hero" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
                </div>
                <div className="p-5 text-center">
                  <p className="font-serif text-xl text-[#14141F]">{card.title}</p>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#14141F]/80">{card.text}</p>
                  <Link href="/request-quote" className="mt-4 inline-flex rounded-md bg-[#14141F] px-5 py-2 font-serif text-sm text-white hover:bg-[#0B0B12]">Enquire Now</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10b. How a corporate order runs, on midnight */}
      <ArtOfGifting
        photo={artPhoto ?? null}
        steps={[
          { title: 'Share your brief', text: 'Tell us the occasion, the quantity and the budget per gift.' },
          { title: 'Approve the branding', text: 'Your logo goes on a mockup first, and nothing is produced until you approve it.' },
          { title: 'We pack and dispatch', text: 'Orders ship in bulk or to individual addresses across India, with tracking.' },
        ]}
        cta={{ href: '/request-quote', label: 'Start an Enquiry' }}
      />

      {/* 11. Signature solutions */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Our Signature Gifting Solutions" line="Premium, customised gifting that suits your corporate standards." />
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-5">
            {signature.map((c) => (
              <Link key={c.slug} href={`/collections/${c.slug}`} className="group block">
                <div className="relative aspect-square overflow-hidden rounded-lg bg-[#EEE6D8]">
                  {c.sample ? <ProductImage src={c.sample.image_url} alt={c.title} size="md" fit="cover" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-105" /> : null}
                </div>
                <p className="mt-3 font-serif text-base text-[#14141F]">{c.title}</p>
                <p className="mt-1 text-[12px] leading-relaxed text-[#14141F]/75">{c.description}</p>
              </Link>
            ))}
          </div>
          <ViewAll href="/catalogue" label="Browse Catalogue" />
        </div>
      </section>

      {/* 12. FAQs */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 sm:px-8 lg:grid-cols-[1fr_340px]">
          <div>
            <h2 className="font-serif text-[1.6rem] font-medium text-[#B08A4E] sm:text-[1.9rem]">Corporate Gifting FAQs</h2>
            <div className="mt-5 divide-y divide-[#E6DCCD] border-y border-[#E6DCCD]">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-serif text-[15px] text-[#14141F]">
                    {f.q}
                    <span className="text-xl text-[#B08A4E] group-open:hidden">+</span>
                    <span className="hidden text-xl text-[#B08A4E] group-open:inline">−</span>
                  </summary>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#14141F]/80">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
          <div className="relative hidden aspect-square overflow-hidden rounded-md bg-[#EEE6D8] lg:block">
            {faqPhoto ? <ProductImage src={faqPhoto.image_url} alt={faqPhoto.name} size="hero" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
          </div>
        </div>
      </section>

      {/* 13. Figures and enquiry form */}
      <section className="bg-[#14141F] py-12 text-white">
        <div className="mx-auto grid max-w-7xl items-start gap-10 px-4 sm:px-8 lg:grid-cols-2">
          <div className="grid grid-cols-2 gap-6 self-center">
            {figures.map((f) => (
              <div key={f.label} className="rounded-md border border-white/15 p-6 text-center">
                <p className="font-serif text-4xl text-[#D8B478]">{f.value}</p>
                <p className="mt-2 text-sm text-white/85">{f.label}</p>
              </div>
            ))}
          </div>
          <div className="rounded-md bg-white p-6 text-[#14141F] sm:p-8">
            <h2 className="font-serif text-2xl text-[#B08A4E]">Corporate Gifting Inquiry</h2>
            <div className="mt-4">
              <QuoteForm showContext={false} />
            </div>
          </div>
        </div>
      </section>

      {/* 14. Gifting guides: short editorial notes, each with a catalogue photo and its collection */}
      <section className="py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Corporate Gifting Guides" line="Short, practical notes for planning your next gifting programme." />
          <div className="mt-9 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {guides.map((g) => (
              <Link key={g.title} href={`/collections/${g.collection}`} className="group flex flex-col">
                <div className="relative aspect-[4/3] overflow-hidden bg-[#EEE6D8]">
                  {g.photo ? <ProductImage src={g.photo.image_url} alt={g.photo.name} size="md" fit="cover" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-[1.06]" /> : null}
                  <span className="absolute left-3 top-3 bg-[#14141F] px-2.5 py-1 text-[9px] uppercase tracking-[0.2em] text-[#D8B478]">{g.tag}</span>
                </div>
                <p className="mt-4 font-serif text-[18px] leading-snug text-[#14141F] group-hover:text-[#8E6B36]">{g.title}</p>
                <p className="mt-2 flex-1 text-[13px] leading-relaxed text-[#5B5B66]">{g.text}</p>
                <span className="mt-3 text-[11px] uppercase tracking-[0.22em] text-[#B08A4E]">Read the edit ⟶</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 15. Programme plans: how a typical brief comes together, with real counts and prices */}
      <section className="bg-[#F6F1E8] py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="How a Programme Comes Together" line="Three common briefs, and the part of the catalogue each one starts from." />
          <div className="mt-9 grid grid-cols-1 gap-6 lg:grid-cols-3">
            {plans.map((plan) => (
              <div key={plan.title} className="flex flex-col overflow-hidden bg-white">
                <div className="relative aspect-[16/10] bg-[#EEE6D8]">
                  {plan.photo ? <ProductImage src={plan.photo.image_url} alt={plan.photo.name} size="hero" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
                  <span className="absolute inset-0 bg-gradient-to-t from-[#0B0B12]/80 via-transparent to-transparent" />
                  <p className="absolute inset-x-5 bottom-4 font-serif text-[22px] text-white">{plan.title}</p>
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <p className="text-[13px] leading-relaxed text-[#14141F]/80">{plan.brief}</p>
                  {plan.picks.length ? (
                    <div className="mt-5 flex gap-2">
                      {plan.picks.map((p) => (
                        <div key={p.id} className="relative aspect-square w-1/3 overflow-hidden bg-[#F6F1E8]" title={p.name}>
                          <ProductImage src={p.image_url} alt={p.name} size="sm" fit="cover" className="absolute inset-0 h-full w-full" />
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <p className="mt-5 flex-1 text-[11px] uppercase tracking-[0.2em] text-[#B08A4E]">
                    {plan.count} {plan.count === 1 ? 'option' : 'options'}{!hidePrices && plan.from ? ` · from ${formatCurrency(plan.from)}` : ''}
                  </p>
                  <Link href={`/collections/${plan.collection}`} className="mt-4 inline-flex w-max items-center gap-2 border-b border-[#14141F] pb-0.5 font-serif text-[15px] text-[#14141F] hover:border-[#B08A4E] hover:text-[#8E6B36]">
                    See the collection ⟶
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 16. Gifting notes: advice cards in the shape of the reviews row (no reviews are invented) */}
      <section className="py-12 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <Title title="Notes from Our Gifting Desk" />
          <div className="mt-9 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {TIPS.map((tip, i) => (
              <div key={tip} className="flex flex-col items-center border border-[#E4D6BC] bg-[#FBF8F3] p-6 text-center">
                <div className="relative h-[92px] w-[92px] overflow-hidden rounded-full bg-[#EEE6D8] ring-1 ring-[#D8B478] ring-offset-4 ring-offset-[#FBF8F3]">
                  {tipPhotos[i] ? <ProductImage src={tipPhotos[i].image_url} alt={tipPhotos[i].name} size="md" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
                </div>
                <p className="mt-5 font-serif text-[34px] leading-none text-[#D8B478]" aria-hidden="true">“</p>
                <p className="mt-1 font-serif text-[16px] leading-relaxed text-[#14141F]">{tip}</p>
                <p className="mt-4 text-[10px] uppercase tracking-[0.24em] text-[#B08A4E]">Gifting tip {String(i + 1).padStart(2, '0')}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 17. Why choose us */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-8">
          <Title title="Why Choose Us for Corporate Gifting?" />
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {[
              { title: 'Better Prices in Bulk', text: 'Quantity-based pricing on every programme.' },
              { title: 'Tracked Delivery', text: 'Clear stages and courier tracking until delivery.' },
              { title: `${products.length} Gift Options`, text: 'A wide live catalogue to choose from.' },
            ].map((w) => (
              <div key={w.title} className="flex items-start gap-4 rounded-md border border-[#E6DCCD] p-5">
                <span className="mt-1 h-8 w-8 shrink-0 rounded-full bg-[#B08A4E]/15" aria-hidden="true" />
                <div>
                  <p className="font-serif text-lg text-[#14141F]">{w.title}</p>
                  <p className="mt-1 text-[13px] text-[#14141F]/80">{w.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 18. About block */}
      <section className="py-10 sm:py-12">
        <div className="mx-auto max-w-5xl px-4 sm:px-8">
          <Title title="Premium Corporate Gifting Solutions in India" />
          <details className="group mt-6 text-sm leading-relaxed text-[#14141F]/85">
            <summary className="mx-auto w-max cursor-pointer list-none rounded-md bg-[#F6F1E8] px-5 py-2 font-serif text-[#14141F] group-open:mb-5">
              <span className="group-open:hidden">Read more</span>
              <span className="hidden group-open:inline">Read less</span>
            </summary>
            <p>Robust Gifting helps businesses choose, brand and deliver gifts for employees, clients and partners. Browse {products.length} products across {allCategories.length} categories, shortlist what you like and request a quotation in a few clicks.</p>
            <p className="mt-3">Every order can carry your logo. We share mockups before production, handle procurement and printing, and dispatch across India with tracking at every step.</p>
          </details>
        </div>
      </section>
    </div>
  )
}
