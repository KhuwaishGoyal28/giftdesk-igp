import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SiteShell } from '@/components/site/site-shell'
import { ProductImage } from '@/components/ui/product-image'
import { MediaImage } from '@/components/ui/media-image'
import { occasionTileMedia } from '@/lib/placeholder-media'
import { Container } from '@/components/store/section'
import { CATALOGUE_COLLECTIONS } from '@/lib/catalogue/collections'
import { filterProductsForMode, getPublicCatalogueProducts, type PublicProduct } from '@/lib/catalogue/products'
import { getGiftMode } from '@/lib/site/gift-mode-server'

export const metadata: Metadata = {
  title: 'Collections',
  description: 'Robust Gifting collections and occasions, grouped from the live catalogue.',
}

export default async function CollectionsPage() {
  const [allProducts, mode] = await Promise.all([getPublicCatalogueProducts(), getGiftMode()])
  const products = filterProductsForMode(allProducts, mode)
  const personal = mode === 'personalized'
  const used = new Set<string>()
  // A different photo for every tile, picked from the middle of each list so neighbouring tiles differ.
  const pick = (list: PublicProduct[]) => {
    const start = Math.floor(list.length / 3)
    const found = [...list.slice(start), ...list.slice(0, start)].find((p) => p.image_url && !used.has(p.id)) || null
    if (found) used.add(found.id)
    return found
  }

  const collections = CATALOGUE_COLLECTIONS.filter((c) => (personal ? c.kicker === 'Personalized' : c.kicker === 'Collection'))
    .map((c) => {
      const list = products.filter(c.match)
      // An empty collection still shows: it opens Request a Quote with the occasion filled in.
      return { ...c, count: list.length, sample: pick(list), art: occasionTileMedia(c.slug), href: list.length ? `/collections/${c.slug}` : `/request-quote?occasion=${c.slug}` }
    })

  return (
    <SiteShell>
      <div className="border-b border-[var(--rg-line)] bg-white">
        <Container className="py-8 sm:py-10">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink)]">Collections</p>
          <h1 className="mt-1 font-serif text-[32px] leading-tight text-[var(--rg-ink)] sm:text-[42px]">{personal ? 'Occasions' : 'Programmes'}</h1>
          <p className="mt-2 max-w-2xl text-[14px] text-[var(--rg-muted)]">{personal ? 'Pick the moment and find a gift for it.' : 'Gift programmes for every part of the year.'}</p>
        </Container>
      </div>

      <Container className="py-10 sm:py-14">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <Link key={c.slug} href={c.href} className="group flex h-full min-h-[204px] overflow-hidden rounded-[22px] border border-[var(--rg-line)] bg-white transition hover:-translate-y-0.5 hover:shadow-[0_18px_38px_-18px_rgba(22,21,43,0.35)]">
              <div className="relative min-h-[190px] w-[42%] shrink-0 overflow-hidden bg-[var(--rg-sand)]">
                {c.art ? (
                  <MediaImage entry={c.art} alt="" fill sizes="(min-width: 1024px) 170px, 42vw" className="object-cover transition-transform duration-700 group-hover:scale-105" />
                ) : c.sample ? (
                  <ProductImage thumb src={c.sample.image_url} alt="" size="md" fit="cover" sizes="200px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-700 group-hover:scale-105" />
                ) : null}
                {c.count === 0 ? <span className="absolute left-3 top-3 rounded-full bg-[#F2DDA9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#16152B]">New</span> : null}
              </div>
              <div className="flex min-h-[170px] flex-1 flex-col p-5">
                <p className="text-[10.5px] font-medium uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">{personal ? 'Occasion' : 'Programme'}</p>
                <p className="mt-1.5 font-serif text-[22px] leading-tight text-[var(--rg-ink)]">{c.title}</p>
                <p className="mt-2 text-[13px] leading-relaxed text-[var(--rg-muted)]">{c.description}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-[13px] font-medium text-[var(--rg-ink)]">
                  {c.count > 0 ? 'Explore' : 'Ask for a quote'} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>

      </Container>
    </SiteShell>
  )
}
