import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Page-width wrapper used by every storefront section. */
export function Container({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn('mx-auto w-full max-w-[1320px] px-4 sm:px-6 lg:px-10', className)}>{children}</div>
}

/** Left-aligned heading with an optional "see all" link, in the shopping-site manner. */
export function SectionHead({
  eyebrow,
  title,
  line,
  href,
  linkLabel = 'View all',
  tone = 'light',
  className,
}: {
  eyebrow?: string
  title: string
  line?: string
  href?: string
  linkLabel?: string
  tone?: 'light' | 'dark'
  className?: string
}) {
  const dark = tone === 'dark'
  return (
    <div className={cn('mb-7 flex items-end justify-between gap-6 sm:mb-9', className)}>
      <div className="min-w-0">
        {eyebrow ? (
          <p className={cn('flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.26em]', dark ? 'text-[var(--rg-gold-2)]' : 'text-[var(--rg-gold-ink)]')}>
            <span aria-hidden="true" className="h-px w-7 bg-current opacity-60" />
            {eyebrow}
          </p>
        ) : null}
        <h2 className={cn('mt-2 font-serif text-[28px] font-normal leading-[1.12] tracking-[-0.01em] sm:text-[38px]', dark ? 'text-white' : 'text-[var(--rg-ink)]')}>{title}</h2>
        {line ? <p className={cn('mt-2.5 max-w-xl text-[14px] leading-relaxed sm:text-[15px]', dark ? 'text-white/65' : 'text-[var(--rg-muted)]')}>{line}</p> : null}
      </div>
      {href ? (
        <Link
          href={href}
          className={cn(
            'group hidden shrink-0 items-center gap-2 border-b pb-1 text-[13px] font-medium tracking-wide transition-colors sm:inline-flex',
            dark ? 'border-white/40 text-white hover:border-white' : 'border-[var(--rg-ink)]/30 text-[var(--rg-ink)] hover:border-[var(--rg-gold)] hover:text-[var(--rg-gold-ink)]',
          )}
        >
          {linkLabel}
          <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
        </Link>
      ) : null}
    </div>
  )
}

/** Mobile-only "see all" under a rail (the header link is hidden on phones). */
export function MobileSeeAll({ href, label = 'View all' }: { href: string; label?: string }) {
  return (
    <div className="mt-5 sm:hidden">
      <Link href={href} className="flex w-full items-center justify-center gap-2 rounded-full border border-[var(--rg-line)] bg-white py-3 text-[13px] font-medium text-[var(--rg-ink)]">
        {label} <ArrowRight size={15} />
      </Link>
    </div>
  )
}
