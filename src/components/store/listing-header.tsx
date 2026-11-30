import Link from 'next/link'
import { Lock } from 'lucide-react'
import { Container } from '@/components/store/section'
import { catalogueBase, type GiftMode } from '@/lib/site/gift-mode'

/** Header band for collection and category pages, matching the catalogue listing. */
export function ListingHeader({
  mode,
  crumb,
  eyebrow,
  title,
  line,
  count,
  hidePrices = false,
  loginNext = '/home',
}: {
  mode: GiftMode
  crumb: { label: string; href: string }
  eyebrow: string
  title: string
  line?: string | null
  count: number
  hidePrices?: boolean
  /** Page to come back to after signing in. */
  loginNext?: string
}) {
  return (
    <div className="border-b border-[var(--rg-line)] bg-white">
      <Container className="py-6 sm:py-8">
        <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--rg-muted)]">
          <Link href={mode === 'personalized' ? '/personalized' : '/home'} className="hover:text-[var(--rg-ink)]">Home</Link>
          <span className="mx-2">/</span>
          <Link href={crumb.href} className="hover:text-[var(--rg-ink)]">{crumb.label}</Link>
          <span className="mx-2">/</span>
          <span className="text-[var(--rg-ink)]">{title}</span>
        </nav>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink)]">{eyebrow}</p>
            <h1 className="mt-1 font-serif text-[30px] leading-tight text-[var(--rg-ink)] sm:text-[38px]">{title}</h1>
            <p className="mt-1.5 max-w-2xl text-[14px] text-[var(--rg-muted)]">
              <span className="font-medium text-[var(--rg-ink)]">{count}</span> {count === 1 ? 'gift' : 'gifts'}
              {line ? ` · ${line}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {hidePrices ? (
              <Link href={`/login?corporate=1&next=${encodeURIComponent(loginNext)}`} className="inline-flex items-center gap-2 rounded-full bg-[var(--rg-ink)] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
                <Lock size={14} /> Sign in to see prices
              </Link>
            ) : null}
            <Link href={catalogueBase(mode)} className="inline-flex items-center rounded-full border border-[var(--rg-line)] bg-white px-5 py-2.5 text-[13px] font-medium text-[var(--rg-ink)] hover:border-[var(--rg-ink)]">
              Filter the full catalogue
            </Link>
          </div>
        </div>
      </Container>
    </div>
  )
}
