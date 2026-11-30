import Link from 'next/link'
import { Building2, KeyRound, ListFilter, ShieldCheck } from 'lucide-react'
import { HeroBanner, type HeroSlide } from '@/components/site/boxup/hero-banner'
import { LuxuryPromise } from '@/components/site/boxup/luxury-promise'
import { ArtOfGifting } from '@/components/site/boxup/art-of-gifting'
import { QuoteForm } from '@/components/site/quote-form'
import { corporateLoginHref } from '@/lib/site/corporate-gate'

/**
 * Corporate Gifts for a visitor who is not signed in. The corporate catalogue is login-only, so this page shows no
 * products and no prices: it explains the programme and leads to sign-in, work-email sign-up, or an access request.
 */
const SIGN_IN = corporateLoginHref('/portal/catalogue')
const SIGN_UP = '/signup?corporate=1'

const SLIDES: HeroSlide[] = [
  { key: 'corporate', photo: null, art: '/site/hero/c-corporate.webp', tone: '#1C1A22', alt: 'Leather laptop bag, bottle, notebook and earbuds with a gift box', eyebrow: '', title: 'Corporate gifts', highlight: 'with your logo', subtitle: 'Sign in to see your company catalogue', cta: { href: SIGN_IN, label: 'Sign in' } },
  { key: 'welcome', photo: null, art: '/site/hero/c-welcome.webp', tone: '#17161D', alt: 'Black welcome kit with bottle, notebook, pen and mug carrying a company logo', eyebrow: '', title: 'Welcome kits', highlight: 'new joiners remember', subtitle: 'Employee onboarding', cta: { href: SIGN_IN, label: 'Sign in' } },
  { key: 'festive', photo: null, art: '/site/hero/c-festive.webp', tone: '#14141F', alt: 'Festive hamper of dry fruits in jars with ribbons', eyebrow: '', title: 'Rooted in tradition,', highlight: 'made for celebrations', subtitle: 'Festive corporate hampers', cta: { href: SIGN_IN, label: 'Sign in' } },
]

const FAQS = [
  { q: 'Why do I need to sign in?', a: 'Every company gets its own catalogue, prices and minimum quantities. Signing in with your work email shows exactly what is available to your company.' },
  { q: 'Who can get access?', a: 'Employees of companies onboarded with Robust Gifting. Access can be limited to your company email domain (for example @yourcompany.com), and your company admin can add colleagues.' },
  { q: 'My company is not onboarded yet. What now?', a: 'Create an account with your work email or send an enquiry below. Our team will set up your company catalogue and get back to you.' },
  { q: 'Can I still buy a single gift?', a: 'Yes. Personalized Gifts is open to everyone: browse, add to cart and pay online.' },
]

export function CorporateLanding() {
  return (
    <div className="bg-white">
      <HeroBanner slides={SLIDES} />

      {/* Sign-in panel: the only way into the corporate catalogue. */}
      <section className="border-b border-[#E4D6BC] bg-[#FBF8F3] py-10 sm:py-14">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 sm:px-8 lg:grid-cols-[1.1fr_1fr]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#B08A4E]">Corporate Gifts</p>
            <h1 className="mt-2 font-serif text-3xl text-[#14141F] sm:text-4xl">Your company&apos;s gifting catalogue, behind one sign-in</h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#14141F]/80">
              Corporate catalogues, prices and budgets are available to authorised company users only. Sign in with your work
              email to browse by category and budget, shortlist gifts and request a quotation.
            </p>
            <ul className="mt-6 grid gap-3 text-sm text-[#14141F] sm:grid-cols-2">
              {[
                { icon: Building2, text: 'A catalogue assigned to your company' },
                { icon: ListFilter, text: 'Filter by category and budget' },
                { icon: ShieldCheck, text: 'Access limited to your work email domain' },
                { icon: KeyRound, text: 'Company admins invite colleagues' },
              ].map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <Icon size={16} className="mt-0.5 shrink-0 text-[#B08A4E]" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-md border border-[#E6DCCD] bg-white p-6 shadow-[0_8px_30px_rgba(20,20,31,0.06)] sm:p-8">
            <p className="font-serif text-xl text-[#14141F]">Sign in to Corporate Gifts</p>
            <p className="mt-1 text-xs text-[#5B5B66]">Use the work email your company registered with us.</p>
            <div className="mt-6 space-y-3">
              <Link href={SIGN_IN} className="flex min-h-11 w-full items-center justify-center bg-[#14141F] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-white hover:bg-[#0B0B12] hover:text-white">
                Sign in
              </Link>
              <Link href={SIGN_UP} className="flex min-h-11 w-full items-center justify-center border border-[#14141F] px-6 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#14141F] hover:bg-[#F6F1E8]">
                Create an account with your work email
              </Link>
            </div>
            <p className="mt-5 text-xs text-[#5B5B66]">
              Not onboarded yet?{' '}
              <a href="#corporate-enquiry" className="font-semibold text-[#B08A4E] hover:underline">
                Request access
              </a>{' '}
              or{' '}
              <Link href="/personalized" className="font-semibold text-[#B08A4E] hover:underline">
                shop Personalized Gifts
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <LuxuryPromise corporate />

      <ArtOfGifting
        photo={null}
        steps={[
          { title: 'Sign in', text: 'Open your company catalogue with your work email.' },
          { title: 'Pick by category and budget', text: 'Filter bottles, mugs, pens, diaries and more by price per piece.' },
          { title: 'Request a quotation', text: 'Shortlist gifts, approve the branding mockup, and we pack and dispatch with tracking.' },
        ]}
        cta={{ href: SIGN_IN, label: 'Sign in' }}
      />

      <section className="py-10 sm:py-12">
        <div className="mx-auto grid max-w-6xl items-start gap-10 px-4 sm:px-8 lg:grid-cols-2">
          <div>
            <h2 className="font-serif text-[1.6rem] font-medium text-[#B08A4E] sm:text-[1.9rem]">Corporate access FAQs</h2>
            <div className="mt-5 divide-y divide-[#E6DCCD] border-y border-[#E6DCCD]">
              {FAQS.map((f) => (
                <details key={f.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-serif text-[15px] text-[#14141F]">
                    {f.q}
                    <span className="text-xl text-[#B08A4E] group-open:hidden">+</span>
                    <span className="hidden text-xl text-[#B08A4E] group-open:inline">−</span>
                  </summary>
                  <p className="mt-2 text-[13px] leading-relaxed text-[#14141F]/80">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
          <div id="corporate-enquiry" className="scroll-mt-28 rounded-md border border-[#E6DCCD] bg-white p-6 text-[#14141F] sm:p-8">
            <h2 className="font-serif text-2xl text-[#B08A4E]">Request corporate access</h2>
            <p className="mt-1 text-xs text-[#5B5B66]">Tell us about your company and gifting plans; our team will set up your catalogue.</p>
            <div className="mt-4">
              <QuoteForm showContext={false} />
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
