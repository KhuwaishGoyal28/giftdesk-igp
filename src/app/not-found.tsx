import type { Metadata } from 'next'
import Link from 'next/link'
import { SiteShell } from '@/components/site/site-shell'
import { Container } from '@/components/store/section'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page does not exist or is no longer available.',
}

/** Site-wide 404 with the normal header and footer, so visitors can carry on browsing. (CRM and portal keep their own.) */
export default function NotFound() {
  return (
    <SiteShell>
      <Container className="py-20 text-center sm:py-28">
        <p className="font-serif text-[64px] leading-none text-[var(--rg-gold-ink)] sm:text-[88px]">404</p>
        <h1 className="mt-4 font-serif text-[30px] text-[var(--rg-ink)] sm:text-[38px]">We couldn&apos;t find that page</h1>
        <p className="mx-auto mt-3 max-w-md text-[15px] text-[var(--rg-muted)]">
          It may have moved, or the product may no longer be in the catalogue. Try one of these instead.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/home" className="rounded-full bg-[var(--rg-ink)] px-6 py-3 text-[13.5px] font-medium text-white hover:bg-[var(--rg-ink-2)]">Corporate gifting</Link>
          <Link href="/personalized" className="rounded-full border border-[var(--rg-line)] bg-white px-6 py-3 text-[13.5px] font-medium text-[var(--rg-ink)] hover:border-[var(--rg-ink)]">Personal gifts</Link>
          <Link href="/request-quote" className="rounded-full border border-[var(--rg-line)] bg-white px-6 py-3 text-[13.5px] font-medium text-[var(--rg-ink)] hover:border-[var(--rg-ink)]">Request a quote</Link>
        </div>
      </Container>
    </SiteShell>
  )
}
