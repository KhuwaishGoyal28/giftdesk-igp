import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteShell } from '@/components/site/site-shell'
import { CartPageContent } from '@/components/site/cart-page-content'
import { Container } from '@/components/store/section'

export const metadata: Metadata = {
  title: 'Your cart',
  description: 'Review your gifts, then check out or request a quote.',
}

export default function CartPage() {
  return (
    <SiteShell mode="personalized">
      <Container className="py-8 sm:py-12">
        <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--rg-muted)]">
          <Link href="/personalized" className="hover:text-[var(--rg-ink)]">Home</Link>
          <span className="mx-2">/</span>
          <span className="text-[var(--rg-ink)]">Cart</span>
        </nav>
        <h1 className="mt-2 font-serif text-[32px] text-[var(--rg-ink)] sm:text-[42px]">Your cart</h1>
        <ol className="mt-4 flex flex-wrap items-center gap-2 text-[12.5px] text-[var(--rg-muted)]" aria-label="Checkout steps">
          {['Cart', 'Details', 'Review & pay', 'Confirmation'].map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              <span className={i === 0 ? 'flex h-6 w-6 items-center justify-center rounded-full bg-[var(--rg-ink)] text-[11px] text-white' : 'flex h-6 w-6 items-center justify-center rounded-full bg-[var(--rg-sand)] text-[11px]'}>{i + 1}</span>
              <span className={i === 0 ? 'font-medium text-[var(--rg-ink)]' : ''}>{step}</span>
              {i < 3 ? <span className="mx-1 h-px w-6 bg-[var(--rg-line)]" aria-hidden="true" /> : null}
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <CartPageContent />
        </div>
      </Container>
    </SiteShell>
  )
}
