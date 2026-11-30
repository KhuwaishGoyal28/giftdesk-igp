import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { SiteShell } from '@/components/site/site-shell'
import { Container } from '@/components/store/section'
import { POLICY_LINKS } from '@/components/store/store-footer'
import { getPolicies, getPolicy, POLICY_TERMS } from '@/lib/site/policies'
import { createAdminClient } from '@/lib/supabase/admin'
import { describeShippingSlabs, freeDeliveryThreshold, shippingSlabsFrom } from '@/lib/checkout/delivery'
import { formatCurrency } from '@/lib/utils'

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return getPolicies().map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const policy = getPolicy((await params).slug)
  return policy ? { title: policy.title, description: policy.description } : { title: 'Policy' }
}

/** The live shipping rates, read from the same settings the cart and checkout use. */
async function shippingRates() {
  const admin = createAdminClient()
  const { data: settings } = admin ? await admin.from('org_settings').select('*').limit(1).maybeSingle() : { data: null }
  return { slabs: describeShippingSlabs(shippingSlabsFrom(settings)), freeAbove: freeDeliveryThreshold(settings) }
}

export default async function PolicyPage({ params }: Props) {
  const policy = getPolicy((await params).slug)
  if (!policy) notFound()
  const rates = policy.slug === 'shipping' ? await shippingRates() : null

  return (
    <SiteShell>
      <Container className="py-10 sm:py-14">
        <div className="grid gap-10 lg:grid-cols-[15rem_minmax(0,1fr)]">
          <nav aria-label="Policies" className="lg:sticky lg:top-[156px] lg:self-start">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink)]">Policies</p>
            <ul className="mt-3 flex flex-wrap gap-2 lg:flex-col lg:gap-1">
              {POLICY_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    aria-current={l.href.endsWith(policy.slug) ? 'page' : undefined}
                    className={l.href.endsWith(policy.slug) ? 'block rounded-lg bg-[var(--rg-ink)] px-3 py-2 text-[13.5px] text-white' : 'block rounded-lg px-3 py-2 text-[13.5px] text-[var(--rg-ink)] hover:bg-[var(--rg-sand)]'}
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <article className="max-w-3xl">
            <h1 className="font-serif text-[34px] leading-tight text-[var(--rg-ink)] sm:text-[44px]">{policy.title}</h1>
            <p className="mt-2 text-[13px] text-[var(--rg-muted)]">Last updated {POLICY_TERMS.lastUpdated}</p>
            <div className="mt-8 space-y-8">
              {policy.sections.map((section) => (
                <section key={section.heading}>
                  <h2 className="font-serif text-[22px] text-[var(--rg-ink)]">{section.heading}</h2>
                  {section.body.map((para, i) => (
                    <p key={i} className="mt-2 text-[15px] leading-relaxed text-[var(--rg-muted)]">{para}</p>
                  ))}
                  {rates && section.heading.startsWith('Shipping charges') ? (
                    <div className="mt-4 overflow-hidden rounded-2xl border border-[var(--rg-line)] bg-white">
                      <table className="w-full text-left text-[14px]">
                        <thead className="bg-[var(--rg-sand)] text-[12px] text-[var(--rg-muted)]">
                          <tr><th className="px-4 py-2 font-medium">Items in the order</th><th className="px-4 py-2 font-medium">Shipping</th></tr>
                        </thead>
                        <tbody>
                          {rates.slabs.map((row) => (
                            <tr key={row.label} className="border-t border-[var(--rg-line)]"><td className="px-4 py-2.5 text-[var(--rg-ink)]">{row.label}</td><td className="px-4 py-2.5 text-[var(--rg-ink)]">{formatCurrency(row.charge)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                      {rates.freeAbove ? <p className="border-t border-[var(--rg-line)] px-4 py-2.5 text-[13px] text-[var(--rg-sage)]">Free delivery on orders of {formatCurrency(rates.freeAbove)} or more.</p> : null}
                    </div>
                  ) : null}
                </section>
              ))}
            </div>
          </article>
        </div>
      </Container>
    </SiteShell>
  )
}
