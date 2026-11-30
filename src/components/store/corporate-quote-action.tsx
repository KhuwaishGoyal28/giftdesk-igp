import Link from 'next/link'
import { Lock } from 'lucide-react'
import { QuoteDialog } from '@/components/store/quote-dialog'
import { cn } from '@/lib/utils'
import type { CorporateAccess } from '@/lib/site/corporate-prices'

/**
 * The corporate "request a quote" action, following the platform's corporate sign-in gate:
 * - signed out: sign in first (quotations are for company accounts), then come back to this page;
 * - signed in but not yet linked to a company: the portal, which shows the access-pending state;
 * - linked client: the product in their portal, where they shortlist it and create a requirement for a quotation;
 * - staff: the quote form (records a website enquiry), handy for testing and walk-in enquiries.
 */
export function CorporateQuoteAction({
  product,
  access,
  returnTo,
  variant = 'compact',
  colourSlot,
}: {
  product: { id: string; name: string; code: string | null }
  access: CorporateAccess
  /** Page to come back to after sign-in. */
  returnTo: string
  variant?: 'compact' | 'solid'
  /** Staff on a product page: the colour-aware quote button from the page, used instead of the plain dialog. */
  colourSlot?: React.ReactNode
}) {
  const compact = variant === 'compact'
  const linkClass = cn(
    'relative z-10 inline-flex items-center justify-center gap-2 rounded-full font-medium transition',
    compact
      ? 'min-h-10 w-full border border-[var(--rg-ink)] px-3 text-[12px] text-[var(--rg-ink)] hover:bg-[var(--rg-ink)] hover:text-white'
      : 'min-h-12 bg-[var(--rg-ink)] px-7 text-[14px] text-white hover:bg-[var(--rg-ink-2)]',
  )

  if (access === 'anonymous') {
    // Cards show a small "Sign in for price" line with a lock instead of a large button.
    if (compact) return null
    return (
      <Link href={`/login?corporate=1&next=${encodeURIComponent(returnTo)}`} data-price-gate="" className={linkClass}>
        <Lock size={compact ? 12 : 15} /> Sign in to request a quote
      </Link>
    )
  }
  if (access === 'pending') {
    return (
      <Link href="/portal" className={linkClass}>
        Account pending — view status
      </Link>
    )
  }
  if (access === 'client') {
    return (
      <Link href={`/portal/catalogue/product/${product.id}`} className={linkClass}>
        Shortlist &amp; request quote
      </Link>
    )
  }
  return colourSlot ?? <QuoteDialog variant={variant} label="Request a quote" title={product.name} subtitle={product.code} productId={product.id} productName={product.name} />
}
