import type { Metadata } from 'next'
import Link from 'next/link'
import { Clock, Mail, MessageCircle, Phone } from 'lucide-react'
import { SiteShell } from '@/components/site/site-shell'
import { QuoteForm } from '@/components/site/quote-form'
import { Container } from '@/components/store/section'
import { ORDER_STEPS } from '@/components/store/blocks'
import { getProfile } from '@/lib/auth'
import { getPublicProduct } from '@/lib/catalogue/products'
import { BUSINESS, telHref, whatsappHref } from '@/lib/site/business-info'
import { isUuid } from '@/lib/utils'
import { CATALOGUE_COLLECTIONS, CATALOGUE_OCCASIONS, PERSONAL_OCCASIONS } from '@/lib/catalogue/collections'

/** Occasion named by ?occasion=<slug> (only known occasions/collections, so the URL cannot inject arbitrary text). */
function occasionTitle(slug: string | undefined): string | null {
  if (!slug) return null
  const found = [...PERSONAL_OCCASIONS, ...CATALOGUE_OCCASIONS, ...CATALOGUE_COLLECTIONS].find((o) => o.slug === slug)
  return found?.title || null
}

export const metadata: Metadata = {
  title: 'Request a Quote',
  description: 'Tell us the occasion, quantity and date. Robust Gifting replies with a quotation including branding, packing and delivery.',
}

export default async function RequestQuotePage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string; occasion?: string }>
}) {
  const { product: productId, occasion: occasionSlug } = await searchParams
  const occasion = occasionTitle(occasionSlug)
  const profile = await getProfile()
  const product = productId && isUuid(productId) ? await getPublicProduct(productId) : null
  const portalHref = profile?.role === 'client_admin' || profile?.role === 'client_user' ? '/portal/requirements/new' : null
  const wa = whatsappHref()
  const tel = telHref()

  return (
    <SiteShell>
      <div className="border-b border-[var(--rg-line)] bg-white">
        <Container className="py-8 sm:py-10">
          <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--rg-muted)]">
            <Link href="/home" className="hover:text-[var(--rg-ink)]">Home</Link>
            <span className="mx-2">/</span>
            <span className="text-[var(--rg-ink)]">Request a quote</span>
          </nav>
          {occasion ? <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[var(--rg-gold-soft)] px-3 py-1 text-[12px] font-medium text-[var(--rg-ink)]">Occasion: {occasion}</p> : null}
          <h1 className="mt-3 font-serif text-[32px] leading-tight text-[var(--rg-ink)] sm:text-[42px]">Tell us about your gifting plan</h1>
          <p className="mt-2 max-w-2xl text-[15px] text-[var(--rg-muted)]">
            Share the occasion, quantity, budget and date. We reply with a quotation that includes branding, packing and delivery. Asking costs nothing.
          </p>
        </Container>
      </div>

      <Container className="grid gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_1.1fr] lg:gap-14">
        <div className="space-y-6">
          {BUSINESS.responseTime || BUSINESS.hours ? (
            <div className="flex items-start gap-3 rounded-2xl bg-[var(--rg-gold-soft)] p-5">
              <Clock size={20} className="mt-0.5 shrink-0 text-[var(--rg-gold-ink)]" />
              <div className="text-[14px] text-[var(--rg-ink)]">
                {BUSINESS.responseTime ? <p className="font-medium">We reply {BUSINESS.responseTime}.</p> : null}
                {BUSINESS.hours ? <p className="mt-0.5 text-[var(--rg-muted)]">{BUSINESS.hours}</p> : null}
              </div>
            </div>
          ) : null}

          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink)]">What happens next</p>
            <ol className="mt-3 space-y-3">
              {ORDER_STEPS.slice(0, 4).map((step, i) => (
                <li key={step.title} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--rg-ink)] text-[12px] text-white">{i + 1}</span>
                  <span>
                    <span className="block text-[14.5px] font-medium text-[var(--rg-ink)]">{step.title}</span>
                    <span className="block text-[13.5px] text-[var(--rg-muted)]">{step.text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {tel || wa || BUSINESS.email ? (
            <div className="rounded-2xl border border-[var(--rg-line)] bg-white p-5">
              <p className="text-[14px] font-medium text-[var(--rg-ink)]">Prefer to talk?</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {tel ? (
                  <a href={tel} className="inline-flex items-center gap-2 rounded-full border border-[var(--rg-line)] px-4 py-2 text-[13px] text-[var(--rg-ink)] hover:border-[var(--rg-ink)]"><Phone size={14} /> {BUSINESS.phone}</a>
                ) : null}
                {wa ? (
                  <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-[#1F7A4D] px-4 py-2 text-[13px] text-white hover:brightness-110"><MessageCircle size={14} /> WhatsApp</a>
                ) : null}
                {BUSINESS.email ? (
                  <a href={`mailto:${BUSINESS.email}`} className="inline-flex items-center gap-2 rounded-full border border-[var(--rg-line)] px-4 py-2 text-[13px] text-[var(--rg-ink)] hover:border-[var(--rg-ink)]"><Mail size={14} /> {BUSINESS.email}</a>
                ) : null}
              </div>
            </div>
          ) : null}

          <p className="text-[13px] text-[var(--rg-muted)]">
            Buying for yourself? <Link href="/personalized" className="font-medium text-[var(--rg-ink)] underline underline-offset-4">Shop personal gifts</Link> and check out online.
          </p>
        </div>

        <div className="rounded-[24px] border border-[var(--rg-line)] bg-white p-6 shadow-[0_24px_50px_-34px_rgba(22,21,43,0.4)] sm:p-8">
          <h2 className="font-serif text-[24px] text-[var(--rg-ink)]">Request a quote</h2>
          <p className="mb-5 mt-1 text-[13px] text-[var(--rg-muted)]">Takes about a minute.</p>
          <QuoteForm productId={product?.id} productName={product?.name} portalHref={portalHref} defaultMessage={occasion ? `Occasion: ${occasion}\n` : undefined} />
        </div>
      </Container>
    </SiteShell>
  )
}
