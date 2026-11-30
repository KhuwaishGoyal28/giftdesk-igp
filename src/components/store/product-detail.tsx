import Link from 'next/link'
import { BadgeCheck, PenTool, Truck } from 'lucide-react'
import { ProductGallerySlot, ColorSelectorSlot, SizeSelectorSlot } from '@/components/site/product-detail-view'
import { Container, SectionHead } from '@/components/store/section'
import { Rail } from '@/components/store/rail'
import { StoreProductCard } from '@/components/store/product-card'
import { QuickAddToCart } from '@/components/site/quick-add-to-cart'
import { CorporateQuoteAction } from '@/components/store/corporate-quote-action'
import { filterProductsForMode, getPublicCatalogueProducts, type PublicProductDetail } from '@/lib/catalogue/products'
import { lineOf } from '@/lib/catalogue/product-lines'
import { describeProduct } from '@/lib/catalogue/product-description'
import { catalogueBase, catalogueHref, productHref, type GiftMode } from '@/lib/site/gift-mode'
import { applyCorporatePrices, corporateAccess, type CorporatePriceView } from '@/lib/site/corporate-prices'

/**
 * Product page body shared by the corporate (/catalogue/[id]) and personalized (/personalized/product/[id]) routes.
 * The route decides the price block and the actions; everything else is the product record.
 */
export function ProductDetailLayout({
  product,
  mode,
  priceBlock,
  actions,
  aside,
}: {
  product: PublicProductDetail
  mode: GiftMode
  priceBlock: React.ReactNode
  actions: React.ReactNode
  aside?: React.ReactNode
}) {
  const line = lineOf(product)
  const description = describeProduct(product)

  return (
    <Container className="py-6 sm:py-10">
      <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--rg-muted)]">
        <Link href={mode === 'personalized' ? '/personalized' : '/home'} className="hover:text-[var(--rg-ink)]">Home</Link>
        <span className="mx-2">/</span>
        <Link href={catalogueBase(mode)} className="hover:text-[var(--rg-ink)]">{mode === 'personalized' ? 'Shop gifts' : 'Corporate catalogue'}</Link>
        {line ? (
          <>
            <span className="mx-2">/</span>
            <Link href={catalogueHref(mode, { line: line.key })} className="hover:text-[var(--rg-ink)]">{line.label}</Link>
          </>
        ) : null}
        <span className="mx-2">/</span>
        <span className="text-[var(--rg-ink)]">{product.name}</span>
      </nav>

      <div className="mt-5 grid gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
        <div className="lg:sticky lg:top-[156px] lg:self-start">
          <div className="overflow-hidden rounded-[24px] border border-[var(--rg-line)] bg-white">
            <ProductGallerySlot className="aspect-square w-full bg-transparent" />
          </div>
        </div>

        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">{line?.label || product.category_name}</p>
          <h1 className="mt-2 font-serif text-[32px] leading-[1.1] text-[var(--rg-ink)] sm:text-[42px]">{product.name}</h1>

          <div className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-[var(--rg-line)]">{priceBlock}</div>

          <div className="mt-6 max-w-xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[var(--rg-ink)]">Description</p>
            <p className="mt-2 text-[15px] leading-relaxed text-[var(--rg-muted)]">{description.text}</p>
          </div>

          {product.variants.length > 1 ? (
            <div className="mt-6 max-w-md">
              <ColorSelectorSlot />
            </div>
          ) : null}

          {product.sizes?.length ? (
            <div className="mt-6 max-w-md">
              <SizeSelectorSlot />
            </div>
          ) : null}

          <div className="mt-7">{actions}</div>

          {/* Branding and mockups are corporate-only services. */}
          {mode === 'corporate' ? (
          <ul className="mt-7 grid gap-2.5 sm:grid-cols-3">
              {[
                { icon: PenTool, title: 'Branding on request', text: 'Ask about logo options' },
                { icon: BadgeCheck, title: 'Mockup first', text: 'Approve before printing' },
                { icon: Truck, title: 'Tracked dispatch', text: 'Across India' },
              ].map((item) => (
                <li key={item.title} className="flex items-start gap-3 rounded-2xl bg-[var(--rg-sand)] p-3.5">
                  <item.icon size={18} strokeWidth={1.6} className="mt-0.5 shrink-0 text-[var(--rg-gold-ink)]" />
                  <span>
                    <span className="block text-[13px] font-medium text-[var(--rg-ink)]">{item.title}</span>
                    <span className="block text-[12px] text-[var(--rg-muted)]">{item.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}


          {aside ? <div className="mt-7">{aside}</div> : null}
        </div>
      </div>
    </Container>
  )
}

/** "More from this range" and "You may also like", from the live catalogue. */
export async function RelatedRails({ product, mode, priceView }: { product: PublicProductDetail; mode: GiftMode; priceView?: CorporatePriceView }) {
  const hidePrices = mode === 'corporate' && (!priceView || priceView.kind === 'hidden')
  const inMode = filterProductsForMode(await getPublicCatalogueProducts(), mode).filter((p) => p.id !== product.id)
  const products = mode === 'corporate' ? applyCorporatePrices(inMode, priceView ?? { kind: 'hidden', reason: 'anonymous', viewer: { kind: 'anonymous' } }) : inMode
  const line = lineOf(product)
  const sameLine = line ? products.filter((p) => lineOf(p)?.key === line.key).slice(0, 12) : []
  const seen = new Set(sameLine.map((p) => p.id))
  const alsoLike = products.filter((p) => !seen.has(p.id) && p.category_id === product.category_id && lineOf(p)?.key !== line?.key).slice(0, 12)
  const personal = mode === 'personalized'
  const card = (p: (typeof products)[number]) => (
    <StoreProductCard
      key={p.id}
      product={p}
      href={productHref(mode, p.id)}
      hidePrices={hidePrices}
      retail={personal}
      action={personal ? <QuickAddToCart variant="icon" product={p} productHref={productHref(mode, p.id)} /> : undefined}
      footer={personal ? undefined : <CorporateQuoteAction product={p} access={corporateAccess(priceView)} returnTo={`/catalogue/${product.id}`} />}
    />
  )
  return (
    <>
      {sameLine.length ? (
        <Container className="mt-6 sm:mt-10">
          <SectionHead eyebrow="Same range" title={`More ${line!.label.toLowerCase()}`} href={catalogueHref(mode, { line: line!.key })} />
          <Rail label={`More ${line!.label}`}>{sameLine.map(card)}</Rail>
        </Container>
      ) : null}
      {alsoLike.length ? (
        <Container className="mt-14">
          <SectionHead eyebrow="You may also like" title={`More in ${product.category_name}`} href={product.category_id ? catalogueHref(mode, { category: product.category_id }) : catalogueBase(mode)} />
          <Rail label="You may also like">{alsoLike.map(card)}</Rail>
        </Container>
      ) : null}
    </>
  )
}
