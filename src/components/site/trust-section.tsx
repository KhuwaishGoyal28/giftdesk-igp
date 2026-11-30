import Image from 'next/image'
import { Container } from '@/components/store/section'
import { hasTrustContent, type StorefrontContent } from '@/lib/site/storefront-content'

/**
 * "Trusted by teams": client logos, headline numbers and testimonials, all entered in CRM > Settings.
 * Renders nothing until at least one of them has real content, and leaves out any empty slot.
 */
export function TrustSection({ content }: { content: StorefrontContent }) {
  if (!hasTrustContent(content)) return null
  const logos = content.logos.filter((l) => l.src)
  const stats = content.stats.filter((s) => s.value)
  const quotes = content.testimonials.filter((t) => t.quote)
  return (
    <section aria-labelledby="trust-title" className="mt-14 border-y border-[var(--rg-line)]/70 bg-white py-12 sm:mt-20 sm:py-16">
      <Container>
        <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink)]">Our clients</p>
        <h2 id="trust-title" className="mt-2 font-serif text-[28px] leading-tight text-[var(--rg-ink)] sm:text-[34px]">Trusted by teams across India</h2>

        {logos.length ? (
          <ul className="mt-8 grid grid-cols-3 items-center gap-6 sm:grid-cols-6" aria-label="Clients">
            {logos.map((l, i) => (
              <li key={i} className="flex h-14 items-center justify-center">
                <Image src={l.src} alt={l.name || 'Client logo'} width={140} height={56} className="max-h-12 w-auto object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0" />
              </li>
            ))}
          </ul>
        ) : null}

        {stats.length ? (
          <dl className={`mt-10 grid gap-6 border-t border-[var(--rg-line)] pt-8 ${stats.length === 3 ? 'sm:grid-cols-3' : stats.length === 2 ? 'sm:grid-cols-2' : ''}`}>
            {stats.map((s, i) => (
              <div key={i}>
                <dt className="sr-only">{s.label}</dt>
                <dd className="font-serif text-[40px] leading-none text-[var(--rg-ink)] sm:text-[48px]">{s.value}</dd>
                {s.label ? <dd className="mt-2 text-[13.5px] text-[var(--rg-muted)]">{s.label}</dd> : null}
              </div>
            ))}
          </dl>
        ) : null}

        {quotes.length ? (
          <ul className={`mt-10 grid gap-5 ${quotes.length >= 3 ? 'lg:grid-cols-3' : quotes.length === 2 ? 'md:grid-cols-2' : ''}`}>
            {quotes.map((t, i) => (
              <li key={i}>
                <figure className="h-full rounded-[22px] border border-[var(--rg-line)] bg-[var(--rg-sand)] p-6">
                  <blockquote className="text-[15px] leading-relaxed text-[var(--rg-ink)]">“{t.quote}”</blockquote>
                  {t.name || t.role || t.company ? (
                    <figcaption className="mt-5 text-[13px]">
                      {t.name ? <span className="block font-medium text-[var(--rg-ink)]">{t.name}</span> : null}
                      {t.role || t.company ? <span className="block text-[var(--rg-muted)]">{[t.role, t.company].filter(Boolean).join(', ')}</span> : null}
                    </figcaption>
                  ) : null}
                </figure>
              </li>
            ))}
          </ul>
        ) : null}
      </Container>
    </section>
  )
}
