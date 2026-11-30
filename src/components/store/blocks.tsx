import Image from 'next/image'
import { media } from '@/lib/placeholder-media'
import { MediaImage } from '@/components/ui/media-image'
import Link from 'next/link'
import { ArrowRight, BadgeCheck, Boxes, FileText, PackageCheck, PenTool, Truck } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'
import { cn } from '@/lib/utils'
import type { PublicProduct } from '@/lib/catalogue/products'

/** Occasion cards: tall photo with a gift-tag label. Photos come from the products in that occasion. */
export function OccasionCards({ items }: { items: { slug: string; title: string; line: string; href: string; count: number; sample: PublicProduct | null }[] }) {
  return (
    <div
      className="rg-scroll -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:gap-4 sm:px-6 lg:mx-0 lg:grid lg:overflow-visible lg:px-0 lg:[grid-template-columns:repeat(var(--cols),minmax(0,1fr))]"
      style={{ '--cols': Math.max(items.length, 5) } as React.CSSProperties}
    >
      {items.map((item) => (
        <Link key={item.slug} href={item.href} className="group w-[44%] shrink-0 snap-start sm:w-[30%] lg:w-auto">
          <div className="relative aspect-[3/4] overflow-hidden rounded-t-[999px] rounded-b-[22px] bg-[var(--rg-sand)]">
            {item.sample ? (
              <ProductImage thumb src={item.sample.image_url} alt="" size="md" fit="cover" sizes="(min-width: 1024px) 16vw, 44vw" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-700 group-hover:scale-105" />
            ) : null}
            <div className="absolute inset-0 bg-gradient-to-t from-[var(--rg-ink)]/70 via-transparent to-transparent" />
            <span className="absolute inset-x-3 bottom-3 rounded-2xl bg-white/95 px-3 py-2.5 text-center shadow-sm backdrop-blur">
              <span className="block text-[13.5px] font-medium leading-tight text-[var(--rg-ink)]">{item.title}</span>
            </span>
          </div>
        </Link>
      ))}
    </div>
  )
}

/** Price-tag shaped budget links. Counts are live; bands are ₹ per piece. */
export function BudgetTags({ bands, hrefFor }: { bands: { id: string; label: string; count: number }[]; hrefFor: (id: string) => string }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {bands.map((band, i) => (
        <Link
          key={band.id}
          href={hrefFor(band.id)}
          className={cn(
            'group relative flex items-center gap-3 overflow-hidden rounded-2xl px-5 py-4 transition hover:-translate-y-0.5',
            i === 4 ? 'bg-[var(--rg-ink)] text-white' : 'bg-white text-[var(--rg-ink)] ring-1 ring-[var(--rg-line)]',
          )}
        >
          <span className="min-w-0">
            <span className={cn('block font-serif text-[20px] leading-tight sm:text-[22px]', i === 4 ? 'rg-foil' : '')}>{band.label}</span>
          </span>
          <ArrowRight size={16} className="ml-auto shrink-0 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
        </Link>
      ))}
    </div>
  )
}

/**
 * How an order moves, written from what the platform actually does (quotation with per-item decisions, logo
 * mockups for approval, staged production, courier tracking, GST invoice). No promises beyond that.
 */
export const ORDER_STEPS = [
  { icon: FileText, title: 'Share your brief', text: 'Pick products or describe the occasion, quantity and date.' },
  { icon: BadgeCheck, title: 'Approve the quotation', text: 'Accept the quotation line by line; nothing is ordered until you do.' },
  { icon: PenTool, title: 'Sign off the mockup', text: 'See your logo on the product before anything is printed.' },
  { icon: Boxes, title: 'Production & quality check', text: 'Procurement, printing and a quality check, stage by stage.' },
  { icon: Truck, title: 'Dispatch with tracking', text: 'Couriered across India with a tracking link for every shipment.' },
  { icon: PackageCheck, title: 'Delivered & invoiced', text: 'A GST invoice against each delivered order.' },
]

/** Corporate home "How it works": the four steps from the brief. */
export const CORPORATE_HOW_STEPS = [
  { icon: FileText, title: 'Choose', text: 'Pick gifts from the catalogue, or tell us the occasion, quantity and date.' },
  { icon: PenTool, title: 'Brand', text: 'We add your logo to the product, sleeve or box.' },
  { icon: BadgeCheck, title: 'Approve mockup', text: 'See your logo on the product and approve it before anything is printed.' },
  { icon: PackageCheck, title: 'Delivered', text: 'Packed, dispatched with tracking and invoiced with GST.' },
]

/** Personal store: no branding or mockups (those are corporate-only services). */
export const PERSONAL_STEPS = [
  { icon: FileText, title: 'Choose your gift', text: 'Browse gift sets and everyday pieces, filter by budget.' },
  { icon: BadgeCheck, title: 'Pay securely', text: 'Prices include GST; shipping is shown before you pay.' },
  { icon: Boxes, title: 'Packed with care', text: 'Every gift is checked and packed to arrive gift-ready.' },
  { icon: Truck, title: 'Dispatched with tracking', text: 'Couriered across India with a tracking link.' },
  { icon: PackageCheck, title: 'Delivered & invoiced', text: 'A GST invoice with every order.' },
  { icon: PenTool, title: 'Need it in bulk?', text: 'Ask for a quote for larger quantities.' },
]

export function OrderSteps({ tone = 'light', variant = 'corporate' }: { tone?: 'light' | 'dark'; variant?: 'personal' | 'corporate' | 'corporate-short' }) {
  const steps = variant === 'personal' ? PERSONAL_STEPS : variant === 'corporate-short' ? CORPORATE_HOW_STEPS : ORDER_STEPS
  const dark = tone === 'dark'
  return (
    <ol className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', steps.length === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3')}>
      {steps.map((step, i) => (
        <li key={step.title} className={cn('flex gap-4 rounded-2xl p-5', dark ? 'bg-white/[0.06] ring-1 ring-white/10' : 'bg-white ring-1 ring-[var(--rg-line)]')}>
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-full', dark ? 'bg-[var(--rg-gold-2)]/15 text-[var(--rg-gold-2)]' : 'bg-[var(--rg-gold-soft)] text-[var(--rg-gold-ink)]')}>
            <step.icon size={19} strokeWidth={1.6} />
          </span>
          <span>
            <span className={cn('block text-[11px] font-medium uppercase tracking-[0.18em]', dark ? 'text-white/45' : 'text-[var(--rg-muted)]')}>Step {i + 1}</span>
            <span className={cn('mt-0.5 block text-[16px] font-medium', dark ? 'text-white' : 'text-[var(--rg-ink)]')}>{step.title}</span>
            <span className={cn('mt-1 block text-[13.5px] leading-relaxed', dark ? 'text-white/65' : 'text-[var(--rg-muted)]')}>{step.text}</span>
          </span>
        </li>
      ))}
    </ol>
  )
}

/** Programme cards over the art-directed hero images (corporate). */
export function ProgrammeCards({ items }: { items: { title: string; text: string; href: string; art: string }[] }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {items.map((item) => (
        <Link key={item.title} href={item.href} className="group relative block overflow-hidden rounded-[22px] bg-black">
          <div className="relative aspect-[16/9]">
            <Image src={item.art} alt="" fill sizes="(min-width: 640px) 50vw, 100vw" className="object-cover object-left opacity-90 transition-transform duration-[900ms] group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/10 via-black/60 to-black/90" />
            <div className="absolute inset-y-0 right-0 flex w-[62%] flex-col justify-center bg-gradient-to-l from-[var(--rg-ink)]/85 to-transparent p-5 sm:p-7">
              <p className="font-serif text-[22px] leading-tight text-white sm:text-[26px]">{item.title}</p>
              <p className="mt-2 text-[13px] leading-relaxed text-white/70">{item.text}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--rg-gold-2)]">
                See gifts <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" />
              </span>
            </div>
          </div>
        </Link>
      ))}
    </div>
  )
}

/** Facts row. Every value is computed from the live catalogue by the caller. */
export function FactRow({ facts }: { facts: { value: string; label: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-[var(--rg-line)] ring-1 ring-[var(--rg-line)] lg:grid-cols-4">
      {facts.map((fact) => (
        <div key={fact.label} className="bg-white px-5 py-5 text-center">
          <dt className="sr-only">{fact.label}</dt>
          <dd className="font-serif text-[30px] leading-none text-[var(--rg-ink)] sm:text-[36px]">{fact.value}</dd>
          <dd className="mt-2 text-[12px] text-[var(--rg-muted)]">{fact.label}</dd>
        </div>
      ))}
    </dl>
  )
}

/** "Make it yours": branding/personalisation explainer using a real product photo. */
/**
 * Feature banner with the brand photograph. Corporate: logo branding and mockups. Personal: no branding claims
 * (branding and printing are corporate-only), just the gifting promise.
 */
export function MakeItYours({ mode = 'corporate', cta }: { mode?: 'personalized' | 'corporate'; product?: PublicProduct | null; showPrice?: boolean; cta: React.ReactNode }) {
  const personal = mode === 'personalized'
  const features = personal
    ? [
        ['Gift-ready packing', 'Checked, wrapped and boxed to be handed over as it arrives.'],
        ['Pieces that last', 'Diaries, pens and desk pieces people keep using for years.'],
        ['GST-inclusive prices', 'What you see is what you pay, shipping shown before checkout.'],
        ['Tracked delivery', 'Couriered across India with a tracking link.'],
      ]
    : [
        ['Logo branding', 'Printed or engraved on the product itself.'],
        ['Sleeves, boxes & notes', 'Your brand on the packaging, with a note in your words.'],
        ['Mockup before production', 'See the finished piece and approve it first.'],
        ['One brief, any quantity', 'From a handful of gifts to a company-wide programme.'],
      ]
  return (
    <div className="relative isolate overflow-hidden rounded-[32px] bg-[#120F0C] text-white shadow-[0_40px_80px_-50px_rgba(22,21,43,.9)]">
      {/* the photograph fills the right side and fades into the panel */}
      <div className="relative h-64 w-full sm:h-80 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[62%]">
        <MediaImage entry={media('site', 'personalise-diary')} alt="A leather diary with engraved initials, a pen, a keyring and a gift box on a wooden desk" fill sizes="(min-width:1024px) 62vw, 100vw" className="object-cover object-[60%_50%]" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#120F0C] via-[#120F0C]/50 to-transparent lg:bg-gradient-to-r lg:from-[#120F0C] lg:via-[#120F0C]/35 lg:to-transparent" />
      </div>
      <span aria-hidden="true" className="pointer-events-none absolute inset-3 z-10 rounded-[26px] border border-[#E9D29E]/20" />
      <div className="relative z-10 -mt-16 grid items-end p-6 sm:-mt-20 sm:p-10 lg:mt-0 lg:min-h-[560px] lg:grid-cols-[1fr_0.9fr] lg:items-center lg:p-14">
        <div className="max-w-xl">
          <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.28em] text-[#E9D29E]">
            <span aria-hidden="true" className="h-px w-7 bg-current opacity-60" /> {personal ? 'The Robust Gifting finish' : 'Corporate branding'}
          </p>
          <h2 className="mt-3 font-serif text-[36px] font-normal leading-[1.04] tracking-[-0.01em] sm:text-[52px]">
            {personal ? (
              <>Gifts with a <span className="rg-foil italic">timeless</span> finish</>
            ) : (
              <>Make it <span className="rg-foil italic">unmistakably</span> yours</>
            )}
          </h2>
          <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/70">
            {personal
              ? 'Rich textures, quiet gold details and pieces chosen to be used every day. Every gift leaves us ready to be handed over.'
              : 'Your logo on the gift, the sleeve or the box, finished the way your brand deserves, and approved by you before anything is made.'}
          </p>
          <ol className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {features.map(([title, text], i) => (
              <li key={title} className="flex gap-4 border-t border-white/12 pt-4">
                <span className="font-serif text-[22px] leading-none text-[#E9D29E]">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block text-[14.5px] font-medium text-white">{title}</span>
                  <span className="mt-1 block text-[13px] leading-snug text-white/55">{text}</span>
                </span>
              </li>
            ))}
          </ol>
          <div className="mt-9 flex flex-wrap items-center gap-3">{cta}</div>
        </div>
        {/* glass detail card over the photo */}
        <div className="pointer-events-none hidden justify-end self-end lg:flex">
          <div className="w-[230px] rounded-2xl border border-white/20 bg-white/10 p-4 backdrop-blur-md">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E9D29E]">{personal ? 'Gift-ready' : 'Mockup preview'}</p>
            <p className="mt-1 font-serif text-[20px] leading-tight">{personal ? 'Packed to impress' : <>Your <span className="rg-foil italic">logo</span> here</>}</p>
            <p className="mt-1 text-[12px] text-white/60">{personal ? 'Boxed, checked and tracked to the door.' : 'Approved by you before production.'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

export function PillLink({ href, children, variant = 'dark' }: { href: string; children: React.ReactNode; variant?: 'dark' | 'light' | 'gold' | 'ghost' }) {
  return (
    <Link
      href={href}
      className={cn(
        'group inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-[13.5px] font-medium transition',
        variant === 'dark' && 'bg-[var(--rg-ink)] text-white hover:bg-[var(--rg-ink-2)]',
        variant === 'light' && 'border border-[var(--rg-line)] bg-white text-[var(--rg-ink)] hover:border-[var(--rg-ink)]',
        variant === 'gold' && 'rg-foil-bg text-[var(--rg-ink)] shadow-[0_12px_24px_-12px_rgba(180,135,58,.7)] hover:brightness-105',
        variant === 'ghost' && 'border border-white/30 text-white hover:border-[#E9D29E] hover:text-[#F2DDA9]',
      )}
    >
      {children}
      <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
    </Link>
  )
}
