import Image from 'next/image'
import Link from 'next/link'
import { BUDGET_BANDS, CATALOGUE_COLLECTIONS, CATALOGUE_OCCASIONS, PERSONAL_OCCASIONS } from '@/lib/catalogue/collections'
import { catalogueHref, type GiftMode } from '@/lib/site/gift-mode'

/**
 * Store footer: brand and enquiry block, three link columns, a "Popular Searches" block built from our own
 * occasions, collections and budget bands, then the copyright line. Every link points at a real page.
 */
export function SiteFooter({
  workspaceHref,
  workspaceLabel,
  mode = 'corporate',
}: {
  workspaceHref?: string | null
  workspaceLabel?: string | null
  mode?: GiftMode
}) {
  const personalized = mode === 'personalized'
  const occasions = personalized ? PERSONAL_OCCASIONS : CATALOGUE_OCCASIONS
  const columns = [
    {
      title: 'COMPANY',
      links: [
        { label: 'About Us', href: '/about' },
        { label: 'All Gifts', href: catalogueHref(mode) },
        { label: 'Collections', href: '/collections' },
        { label: 'Categories', href: '/categories' },
        { label: personalized ? 'Make your own Hamper' : 'Bulk Enquiry', href: personalized ? catalogueHref(mode) : '/request-quote' },
      ],
    },
    {
      title: 'HELP',
      links: [
        { label: 'Track Your Order', href: '/track-order' },
        { label: 'Request a Quote', href: '/request-quote' },
        { label: 'Wishlist', href: '/wishlist' },
        ...(personalized ? [{ label: 'Your Cart', href: '/cart' }] : []),
      ],
    },
    {
      title: 'CONNECT',
      links: [
        workspaceHref && workspaceLabel ? { label: workspaceLabel, href: workspaceHref } : { label: 'Client Login', href: '/login' },
        { label: 'Create an Account', href: '/signup' },
        { label: personalized ? 'Corporate Gifts' : 'Personalized Gifts', href: personalized ? '/home' : '/personalized' },
      ],
    },
  ]

  return (
    <footer className="store-skin bg-gradient-to-b from-[#FBF8F3] to-[#F3EDE3] text-[#14141F]">
      <div className="mx-auto max-w-[1280px] px-4 pb-8 pt-12 sm:px-[80px]">
        <div className="grid gap-10 md:grid-cols-[1.2fr_2fr]">
          <div>
            <Image src="/logo.png" alt="Robust Gifting" width={600} height={600} className="h-16 w-16" />
            <p className="mt-4 font-serif text-[22px] text-[#B08A4E]">{personalized ? 'Gifts made personal' : 'Corporate gifting, done properly'}</p>
            <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-[#14141F]/80">
              {personalized
                ? 'Thoughtful, personalised gifts for every occasion, packed with care and delivered across India.'
                : 'Branded gifts for employees, clients and partners: catalogue, quotation, mockups and delivery in one place.'}
            </p>
            <Link href="/request-quote" className="mt-5 inline-flex rounded-md bg-[#B08A4E] px-6 py-2.5 font-serif text-sm text-white hover:bg-[#8E6B36]">
              {personalized ? 'Ask us anything' : 'Enquire Now'}
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {columns.map((col) => (
              <div key={col.title}>
                <p className="text-[12px] font-semibold tracking-[0.12em] text-[#14141F]">{col.title}</p>
                <ul className="mt-4 space-y-2.5 text-[13px] text-[#14141F]/80">
                  {col.links.map((l) => (
                    <li key={l.label}><Link href={l.href} className="hover:text-[#B08A4E]">{l.label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12">
          <p className="font-serif text-[22px] text-[#14141F]">Popular Searches</p>
          <div className="mt-4 space-y-2 text-[12px] leading-relaxed">
            <p>
              <span className="font-serif text-[15px] text-[#B08A4E]">Gifts by Occasion</span>
              <span className="text-[#14141F]/50"> - </span>
              {occasions.map((o, i) => (
                <span key={o.slug}>{i ? <span className="text-[#14141F]/40"> | </span> : null}<Link href={o.href} className="hover:text-[#B08A4E]">{o.title}</Link></span>
              ))}
            </p>
            <p>
              <span className="font-serif text-[15px] text-[#B08A4E]">Collections</span>
              <span className="text-[#14141F]/50"> - </span>
              {CATALOGUE_COLLECTIONS.slice(0, 8).map((c, i) => (
                <span key={c.slug}>{i ? <span className="text-[#14141F]/40"> | </span> : null}<Link href={`/collections/${c.slug}`} className="hover:text-[#B08A4E]">{c.title}</Link></span>
              ))}
            </p>
            <p>
              <span className="font-serif text-[15px] text-[#B08A4E]">Gifts by Budget</span>
              <span className="text-[#14141F]/50"> - </span>
              {BUDGET_BANDS.map((b, i) => (
                <span key={b.id}>{i ? <span className="text-[#14141F]/40"> | </span> : null}<Link href={catalogueHref(mode, { budget: b.id })} className="hover:text-[#B08A4E]">{b.label}</Link></span>
              ))}
            </p>
          </div>
        </div>

        <div className="mt-10 border-t border-[#E6DCCD] pt-5 text-center text-[11px] text-[#14141F]/70">
          <p>© {new Date().getFullYear()}, Robust Gifting</p>
        </div>
      </div>
    </footer>
  )
}
