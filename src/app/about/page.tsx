import type { Metadata } from 'next'
import { media } from '@/lib/placeholder-media'
import { MediaImage } from '@/components/ui/media-image'
import Link from 'next/link'
import { SiteShell } from '@/components/site/site-shell'
import { Container } from '@/components/store/section'
import { OrderSteps, PillLink } from '@/components/store/blocks'

export const metadata: Metadata = {
  title: 'About us',
  description: 'Robust Gifting puts together corporate and personal gifts: curated products, your branding, careful packing and tracked delivery across India.',
}

/**
 * About page. Describes only what the business and the site actually do; no figures are shown.
 * No founding year, client names or other claims that are not on record.
 */
export default function AboutPage() {

  return (
    <SiteShell>
      <section className="relative overflow-hidden bg-[var(--rg-ink)] text-white">
        <MediaImage entry={media('heroes', 'corporate-welcome-kit')} alt="" fill priority sizes="100vw" className="object-cover object-left opacity-60" />
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-[var(--rg-ink)]/60 to-[var(--rg-ink)]" />
        <Container className="relative py-20 sm:py-28">
          <div className="ml-auto max-w-xl">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[var(--rg-gold-2)]">About Robust Gifting</p>
            <h1 className="mt-2 font-serif text-[36px] leading-[1.08] sm:text-[52px]">
              Gifts people keep, <span className="rg-foil italic">delivered properly</span>
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-white/75 sm:text-[16px]">
              We put together gifts for companies and for individuals: welcome kits for new joiners, festive hampers, thank-you
              gifts for clients, and everyday pieces like bottles, diaries and gadgets, branded with your logo when you want it.
            </p>
          </div>
        </Container>
      </section>

      <Container className="py-14 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="font-serif text-[28px] leading-tight text-[var(--rg-ink)] sm:text-[34px]">For companies</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--rg-muted)]">
              Tell us the occasion, the headcount and the date. We suggest the gifts, send a quotation you can accept line by line,
              show you a mockup with your logo before anything is printed, and dispatch to your office or to each person&apos;s home with tracking.
              Signed-in company accounts see their own prices and can shortlist products and raise requirements in their client portal.
            </p>
            <div className="mt-6"><PillLink href="/home">Corporate gifting</PillLink></div>
          </div>
          <div>
            <h2 className="font-serif text-[28px] leading-tight text-[var(--rg-ink)] sm:text-[34px]">For personal gifting</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-[var(--rg-muted)]">
              Buy a single gift or a few, pay online and we pack and ship it across India. Prices include GST, shipping is shown in
              your cart before you pay, and for larger quantities or a personalised touch you can ask for a quote straight from the product page.
            </p>
            <div className="mt-6"><PillLink href="/personalized" variant="light">Shop personal gifts</PillLink></div>
          </div>
        </div>


        <div className="mt-14">
          <h2 className="mb-6 font-serif text-[28px] text-[var(--rg-ink)] sm:text-[34px]">How an order moves</h2>
          <OrderSteps />
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 rounded-[24px] bg-[var(--rg-sand)] p-7 sm:flex-row sm:items-center sm:p-10">
          <div>
            <p className="font-serif text-[24px] text-[var(--rg-ink)]">Planning gifts for a team or an event?</p>
            <p className="mt-1 text-[14px] text-[var(--rg-muted)]">Send us the brief and we&apos;ll come back with options and a quotation.</p>
          </div>
          <Link href="/request-quote" className="shrink-0 rounded-full bg-[var(--rg-ink)] px-6 py-3 text-[14px] font-medium text-white hover:bg-[var(--rg-ink-2)]">Request a quote</Link>
        </div>
      </Container>
    </SiteShell>
  )
}
