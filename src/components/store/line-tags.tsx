import Link from 'next/link'
import { ProductImage } from '@/components/ui/product-image'
import { formatCurrency } from '@/lib/utils'
import type { LineSummary } from '@/lib/catalogue/product-lines'

/**
 * Top-of-page shortcut strip: one tile per product line, each with a real photo and real count.
 * The brand's own take on the category-icon row of big gifting stores.
 */
export function LineTagStrip({ lines, hrefFor }: { lines: LineSummary[]; hrefFor: (key: string) => string }) {
  if (!lines.length) return null
  return (
    <nav aria-label="Shop by product" className="rg-scroll -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 pt-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-12 lg:gap-3 lg:overflow-visible lg:px-0">
      {lines.map((line) => (
        <Link key={line.key} href={hrefFor(line.key)} className="group w-[92px] shrink-0 text-center lg:w-auto">
          <span className="block rounded-[20px] bg-white p-1.5 ring-1 ring-[var(--rg-line)] transition group-hover:-translate-y-1 group-hover:shadow-[0_12px_24px_-14px_rgba(22,21,43,0.35)] group-hover:ring-[var(--rg-gold-2)] motion-reduce:transition-none">
            <span className="relative block aspect-square overflow-hidden rounded-[14px] bg-[var(--rg-sand)]">
              {line.samples[0] ? (
                <ProductImage thumb src={line.samples[0].image_url} alt="" size="md" fit="cover" sizes="96px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-110" />
              ) : null}
            </span>
          </span>
          <span className="mt-2 block text-[12px] font-medium leading-tight text-[var(--rg-ink)]">{line.short}</span>
        </Link>
      ))}
    </nav>
  )
}

/** Larger tiles for the gift-set sizes (3, 4, 5, 6–7 piece), with a starting price when prices may be shown. */
export function GiftSetTiles({ lines, hrefFor, showPrices }: { lines: LineSummary[]; hrefFor: (key: string) => string; showPrices: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
      {lines.map((line) => (
        <Link key={line.key} href={hrefFor(line.key)} className="group relative block overflow-hidden rounded-[22px] bg-[var(--rg-ink)]">
          <div className="relative aspect-[4/5]">
            {line.samples[0] ? (
              <ProductImage thumb src={line.samples[0].image_url} alt={line.label} size="hero" fit="cover" sizes="(min-width: 1024px) 25vw, 50vw" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-105" />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--rg-ink)] via-[var(--rg-ink)]/10 to-transparent" />
            <span className="absolute left-3 top-3 flex h-12 w-12 flex-col items-center justify-center rounded-full bg-white/95 text-[var(--rg-ink)] shadow-sm sm:left-4 sm:top-4 sm:h-14 sm:w-14">
              <span className="font-serif text-[17px] leading-none sm:text-[20px]">{line.short.split(' ')[0]}</span>
              <span className="text-[8px] uppercase tracking-[0.14em] text-[var(--rg-gold-ink)] sm:text-[9px]">pieces</span>
            </span>
            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
              <p className="font-serif text-[19px] leading-tight text-white sm:text-[24px]">{line.label}</p>
              <p className="mt-1 text-[12px] text-white/75 sm:text-[13px]">
                {showPrices && line.minPrice ? `From ${formatCurrency(line.minPrice)}` : 'Ready to gift'}
              </p>
              <span className="mt-3 hidden items-center gap-1.5 text-[12px] font-medium text-[var(--rg-gold-2)] sm:inline-flex">
                Explore the range →
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}
