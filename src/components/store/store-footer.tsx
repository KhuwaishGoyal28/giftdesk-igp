import Image from 'next/image'
import Link from 'next/link'
import { BUDGET_BANDS, CATALOGUE_OCCASIONS, PERSONAL_OCCASIONS } from '@/lib/catalogue/collections'
import { catalogueBase, catalogueHref, type GiftMode } from '@/lib/site/gift-mode'
import type { HeaderLine } from '@/components/store/store-header'
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { BUSINESS } from '@/lib/site/business-info'
import { DEFAULT_STOREFRONT_CONTENT, type Contacts } from '@/lib/site/storefront-content'

/**
 * Footer. Every link goes to a real page. Contact details and social links come from CRM > Settings (storefront
 * copy), falling back to the BUSINESS environment values; anything still empty is simply left out. GSTIN comes from BUSINESS.
 */
export const POLICY_LINKS = [
  { label: 'Privacy policy', href: '/policies/privacy' },
  { label: 'Terms of use', href: '/policies/terms' },
  { label: 'Refund & cancellation', href: '/policies/refund' },
  { label: 'Shipping & delivery', href: '/policies/shipping' },
]

export function StoreFooter({ workspaceHref, workspaceLabel, mode = 'corporate', lines = [], contacts = DEFAULT_STOREFRONT_CONTENT.contacts }: { workspaceHref?: string | null; workspaceLabel?: string | null; mode?: GiftMode; lines?: HeaderLine[]; contacts?: Contacts }) {
  const personal = mode === 'personalized'
  const phone = contacts.phone || BUSINESS.phone || ''
  const email = contacts.email || BUSINESS.email || ''
  const whatsapp = (contacts.whatsapp || BUSINESS.whatsapp || '').replace(/\D/g, '')
  const address = contacts.address || BUSINESS.address || ''
  const socials: [string, string][] = [
    ['Instagram', contacts.instagram || BUSINESS.instagram || ''],
    ['LinkedIn', contacts.linkedin || BUSINESS.linkedin || ''],
    ['Facebook', contacts.facebook || BUSINESS.facebook || ''],
  ]
  const liveSocials = socials.filter(([, href]) => href)
  const occasions = personal ? PERSONAL_OCCASIONS : CATALOGUE_OCCASIONS
  const cols = [
    { title: 'Shop', links: [{ label: 'All gifts', href: catalogueBase(mode) }, ...lines.slice(0, 7).map((l) => ({ label: l.label, href: catalogueHref(mode, { line: l.key }) }))] },
    { title: 'Occasions', links: [...occasions.map((o) => ({ label: o.title, href: o.href })), { label: 'All collections', href: '/collections' }, { label: 'Categories', href: '/categories' }] },
    {
      title: 'Help',
      links: [
        { label: 'Track your order', href: '/track-order' },
        { label: 'Request a quote', href: '/request-quote' },
        { label: 'Wishlist', href: '/wishlist' },
        ...(personal ? [{ label: 'Your cart', href: '/cart' }] : []),
        { label: 'About us', href: '/about' },
      ],
    },
    {
      title: 'Account',
      links: [
        workspaceHref && workspaceLabel ? { label: workspaceLabel, href: workspaceHref } : { label: 'Sign in', href: '/login' },
        { label: 'Create an account', href: '/signup' },
        { label: 'Corporate client login', href: '/login?corporate=1&next=%2Fportal%2Fcatalogue' },
        { label: personal ? 'Corporate gifting' : 'Personal gifts', href: personal ? '/home' : '/personalized' },
      ],
    },
  ]

  return (
    <footer className="mt-16 bg-[var(--rg-ink)] text-white sm:mt-24">
      <div className="mx-auto max-w-[1320px] px-4 pb-24 pt-14 sm:px-6 sm:pb-8 lg:px-10">
        <div className="grid gap-12 lg:grid-cols-[1.1fr_2.4fr]">
          <div>
            <div className="flex items-center gap-3">
              <Image src="/logo.png" alt="Robust Gifting logo" width={112} height={112} className="h-14 w-14 rounded-full" />
              <span className="leading-none">
                <span className="block font-serif text-[24px]">Robust</span>
                <span className="mt-1 block text-[10px] font-medium uppercase tracking-[0.42em] text-[var(--rg-gold-2)]">Gifting</span>
              </span>
            </div>
            <p className="mt-5 max-w-sm text-[14px] leading-relaxed text-white/65">
              {personal
                ? 'Gift sets and everyday pieces, chosen with care, packed properly and sent across India.'
                : 'Corporate gifting from brief to delivery: curated products, your branding, one quotation and tracked dispatch.'}
            </p>
            {phone || whatsapp || email || address ? (
            <ul className="mt-5 space-y-2 text-[13.5px] text-white/75" aria-label="Contact">
              {phone ? (
                <li>
                  <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 hover:text-white"><Phone size={14} className="text-[var(--rg-gold-2)]" aria-hidden="true" />{phone}</a>
                </li>
              ) : null}
              {whatsapp ? (
                <li>
                  <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hi Robust Gifting, I would like a quote.')}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 hover:text-white"><MessageCircle size={14} className="text-[var(--rg-gold-2)]" aria-hidden="true" />WhatsApp us</a>
                </li>
              ) : null}
              {email ? (
                <li>
                  <a href={`mailto:${email}`} className="inline-flex items-center gap-2 hover:text-white"><Mail size={14} className="text-[var(--rg-gold-2)]" aria-hidden="true" />{email}</a>
                </li>
              ) : null}
              {address ? (
                <li className="flex items-start gap-2"><><MapPin size={14} className="mt-0.5 shrink-0 text-[var(--rg-gold-2)]" aria-hidden="true" /><span>{address}</span></></li>
              ) : null}
            </ul>
            ) : null}
            {liveSocials.length ? (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Social links">
                {liveSocials.map(([label, href]) => (
                  <li key={label}>
                    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex rounded-full border border-white/20 px-3 py-1 text-[12px] text-white/75 hover:border-white/50 hover:text-white">{label}</a>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="mt-6 flex flex-wrap gap-2">
              <Link href="/request-quote" className="rounded-full bg-white px-5 py-2.5 text-[13px] font-medium text-[var(--rg-ink)] hover:bg-[var(--rg-gold-2)]">Request a quote</Link>
              <Link href="/track-order" className="rounded-full border border-white/25 px-5 py-2.5 text-[13px] hover:bg-white/10">Track an order</Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {cols.map((col) => (
              <div key={col.title}>
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-2)]">{col.title}</p>
                <ul className="mt-4 space-y-2.5 text-[13.5px]">
                  {col.links.map((link) => (
                    <li key={link.href + link.label}>
                      <Link href={link.href} className="text-white/70 transition-colors hover:text-white">{link.label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {personal ? (
        <div className="mt-12 border-t border-white/10 pt-6">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/60">Shop by budget</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {BUDGET_BANDS.map((b) => (
              <Link key={b.id} href={catalogueHref(mode, { budget: b.id })} className="rounded-full border border-white/15 px-3 py-1.5 text-[12px] text-white/70 hover:border-white/40 hover:text-white">
                {b.label}
              </Link>
            ))}
          </div>
        </div>
        ) : null}

        <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-6 text-[12px] text-white/60 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {BUSINESS.legalName}. All rights reserved.{BUSINESS.gstin ? ` · GSTIN ${BUSINESS.gstin}` : ''}
          </p>
          <nav aria-label="Policies" className="flex flex-wrap gap-x-4 gap-y-1">
            {POLICY_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="hover:text-white">{l.label}</Link>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  )
}
