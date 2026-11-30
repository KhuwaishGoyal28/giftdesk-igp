import Link from 'next/link'
import { ArrowRight, Package, PenTool, Stamp } from 'lucide-react'
import { Container } from '@/components/store/section'
import { MediaImage } from '@/components/ui/media-image'
import { media } from '@/lib/placeholder-media'

const POINTS = [
  { icon: Stamp, title: 'Logo branding', text: 'Printed, engraved or embossed on the gift itself, and on the sleeve or box if you like.' },
  { icon: PenTool, title: 'Mockup before print', text: 'You see your logo on the product and approve it before anything is made.' },
  { icon: Package, title: 'Packed and dispatched for you', text: 'Checked, packed and sent with tracking, to one office or many addresses.' },
]

/** Corporate home: "Your logo on every piece", the logo-branding visual with three points. */
export function LogoOnEveryPiece() {
  return (
    <Container>
      <section aria-labelledby="logo-every-piece" className="grid items-center gap-8 overflow-hidden rounded-[28px] bg-white ring-1 ring-[var(--rg-line)] lg:grid-cols-[1.05fr_1fr] lg:gap-0">
        <div className="relative aspect-[4/3] w-full lg:aspect-auto lg:h-full lg:min-h-[480px]">
          <MediaImage
            entry={media('corporate', 'logo-branding')}
            alt="A black gift box holding a bottle, notebook and pen, each with a gold logo plate"
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
        <div className="px-6 pb-8 sm:px-10 lg:py-12 lg:pl-12 lg:pr-14">
          <p className="flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--rg-gold-ink)]">
            <span aria-hidden="true" className="h-px w-7 bg-current opacity-60" /> Corporate branding
          </p>
          <h2 id="logo-every-piece" className="mt-2 font-serif text-[30px] font-normal leading-[1.1] text-[var(--rg-ink)] sm:text-[40px]">
            Your logo on every piece
          </h2>
          <ul className="mt-7 space-y-5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--rg-gold-soft)] text-[var(--rg-gold-ink)]">
                  <p.icon size={19} strokeWidth={1.6} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[16px] font-medium text-[var(--rg-ink)]">{p.title}</span>
                  <span className="mt-1 block text-[14px] leading-relaxed text-[var(--rg-muted)]">{p.text}</span>
                </span>
              </li>
            ))}
          </ul>
          <Link href="/request-quote" className="group mt-8 inline-flex min-h-12 items-center gap-2 rounded-full bg-[var(--rg-ink)] px-6 text-[14px] font-medium text-white transition hover:bg-[var(--rg-ink-2)]">
            Get a branded quote <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </Container>
  )
}
