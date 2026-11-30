import { media } from '@/lib/placeholder-media'
import { MediaImage } from '@/components/ui/media-image'
import type { MediaEntry } from '@/lib/placeholder-media'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'
import { cn } from '@/lib/utils'

/**
 * Home-page sections with Robust Gifting's own gifting theme. The section types follow big gifting stores
 * (shortcut bar, occasion row, celebration tiles, budget picker, product shelves…), but every visual is ours:
 * gift-box lids with bows, ribbon-tied parcels, polaroids with gold tape, price tags hanging from a gold ribbon,
 * a gold display shelf and a wax seal. Photos are real catalogue photos.
 */

export const PASTELS = ['#F4ECDF', '#F3E6E8', '#EAEDE6', '#F1E8D6', '#ECE8EF', '#F4EAE1'] as const
type Photo = { image_url: string | null } | null | undefined

/* small drawings ----------------------------------------------------------- */
function Sparkle({ className, color = '#DDBA74' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M12 0c1 6 4 10 12 12-8 2-11 6-12 12-1-6-4-10-12-12 8-2 11-6 12-12Z" fill={color} />
    </svg>
  )
}

/* ── 1. Shortcut bar: light app-style category tiles ───────────────────── */
export function ShortcutBar({ items }: { items: { key: string; label: string; href: string; photo: Photo; note?: string }[] }) {
  return (
    <nav aria-label="Shop by product" className="relative">
      <ul className="rg-scroll -mx-4 flex gap-2.5 overflow-x-auto px-4 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:gap-3 lg:overflow-visible lg:px-0" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
        {items.map((item) => (
          <li key={item.key} className="w-[92px] shrink-0 lg:w-auto">
            <Link href={item.href} className="group flex h-full flex-col items-center rounded-[20px] bg-white p-2 pb-3 text-center ring-1 ring-[var(--rg-line)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_30px_-20px_rgba(22,21,43,.45)] hover:ring-[var(--rg-gold-2)]">
              <span className="relative block aspect-square w-full overflow-hidden rounded-[14px] bg-[var(--rg-sand)]">
                {item.photo ? <ProductImage thumb src={item.photo.image_url} alt="" size="md" fit="cover" sizes="110px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-110" /> : null}
              </span>
              <span className="mt-2 text-[12px] font-medium leading-tight text-[var(--rg-ink)]">{item.label}</span>
              <span aria-hidden="true" className="mt-1.5 h-[2px] w-0 rounded-full bg-[var(--rg-gold)] transition-all duration-300 group-hover:w-6" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/* ── 2. Occasions: editorial portrait cards with an inset gold frame ──────── */
export function ArchRow({ items }: { items: { key: string; title: string; href: string; art?: MediaEntry | null; photo: Photo; badge?: string | null }[] }) {
  return (
    <div className="rg-scroll -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:overflow-visible lg:px-0" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
      {items.map((item) => (
        <Link key={item.key} href={item.href} className="group relative block aspect-[3/4] w-[140px] shrink-0 overflow-hidden rounded-[18px] bg-[#16152B] shadow-[0_18px_34px_-22px_rgba(22,21,43,.75)] lg:w-auto">
          {item.art ? (
            <MediaImage entry={item.art} alt="" fill sizes="(min-width:1024px) 14vw, 140px" className="object-cover object-center transition-transform duration-[900ms] ease-out group-hover:scale-110" />
          ) : item.photo ? (
            <ProductImage thumb src={item.photo.image_url} alt="" size="md" fit="cover" sizes="(min-width:1024px) 14vw, 140px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-[900ms] ease-out group-hover:scale-110" />
          ) : (
            // Placeholder until products are added to this occasion.
            <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center" style={{ background: 'radial-gradient(120% 90% at 50% 20%,#3A3762 0%,#16152B 70%)' }}>
              <Sparkle className="h-10 w-10 opacity-80" />
            </span>
          )}
          {/* Dark at the bottom so the title always reads, whatever the photo. */}
          <span className="absolute inset-0 bg-gradient-to-t from-[#16152B] from-5% via-[#16152B]/55 via-35% to-transparent to-65%" />
          {/* inset gold frame, brighter on hover */}
          <span aria-hidden="true" className="absolute inset-[7px] rounded-[13px] border border-[#E9D29E]/35 transition-colors duration-300 group-hover:border-[#E9D29E]/80" />
          {item.badge ? <span className="absolute left-3 top-3 rounded-full bg-[#F2DDA9] px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#16152B]">{item.badge}</span> : null}
          <span className="absolute inset-x-0 bottom-0 px-3 pb-4 text-center">
            <span aria-hidden="true" className="mx-auto mb-1.5 block h-px w-6 bg-[#E9D29E]/70 transition-all duration-300 group-hover:w-12" />
            <span className="block font-serif text-[16px] leading-tight text-white [text-shadow:0_1px_8px_rgba(0,0,0,.45)] sm:text-[17px]">{item.title}</span>
          </span>
        </Link>
      ))}
    </div>
  )
}

/* ── 3. Ranges: editorial bento (one hero tile + four) ────────────────────── */
export function CelebrationTiles({ items }: { items: { key: string; title: string; href: string; photo: Photo; tag?: string | null; note?: string | null }[] }) {
  const tiles = items.slice(0, 5)
  return (
    <div className="grid auto-rows-[190px] grid-cols-2 gap-3 sm:auto-rows-[220px] sm:gap-4 lg:grid-cols-4 lg:auto-rows-[250px]">
      {tiles.map((item, i) => {
        const hero = i === 0
        return (
          <Link key={item.key} href={item.href} className={cn('group relative block overflow-hidden rounded-[22px] bg-[#16152B] shadow-[0_24px_44px_-30px_rgba(22,21,43,.8)]', hero && 'col-span-2 row-span-2')}>
            {item.photo ? <ProductImage thumb src={item.photo.image_url} alt="" size="hero" fit="cover" sizes={hero ? '(min-width:1024px) 50vw, 100vw' : '(min-width:1024px) 25vw, 50vw'} className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-[1100ms] ease-out group-hover:scale-[1.06]" /> : null}
            <span className="absolute inset-0 bg-gradient-to-t from-[#16152B] via-[#16152B]/35 to-transparent" />
            <span aria-hidden="true" className="absolute inset-[10px] rounded-[16px] border border-[#E9D29E]/0 transition-colors duration-500 group-hover:border-[#E9D29E]/60" />
            {item.tag ? (
              <span className="absolute left-4 top-4 rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F2DDA9] backdrop-blur-md sm:left-5 sm:top-5">{item.tag}</span>
            ) : null}
            <span className={cn('absolute inset-x-0 bottom-0 flex items-end justify-between gap-3', hero ? 'p-6 sm:p-8' : 'p-4 sm:p-5')}>
              <span className="min-w-0">
                {hero ? <span className="mb-2 block text-[11px] font-semibold uppercase tracking-[0.26em] text-[#E9D29E]">Most loved range</span> : null}
                <span className={cn('block font-serif leading-[1.05] text-white', hero ? 'text-[34px] sm:text-[46px]' : 'text-[19px] sm:text-[24px]')}>{item.title}</span>
                {item.note ? <span className={cn('mt-1.5 block uppercase tracking-[0.14em] text-white/70', hero ? 'text-[12px]' : 'text-[10.5px]')}>{item.note}</span> : null}
              </span>
              <span className={cn('flex shrink-0 items-center justify-center rounded-full bg-white/10 text-white ring-1 ring-white/30 backdrop-blur-md transition-all duration-300 group-hover:bg-[#F2DDA9] group-hover:text-[#16152B]', hero ? 'h-12 w-12' : 'h-9 w-9')}>
                <ArrowRight size={hero ? 18 : 15} className="transition-transform group-hover:-rotate-45" />
              </span>
            </span>
          </Link>
        )
      })}
    </div>
  )
}

/* ── 4. Explore: photos in soft shapes with sparkles ──────────────────────── */
const BLOBS = ['58% 42% 47% 53% / 46% 52% 48% 54%', '44% 56% 60% 40% / 55% 44% 56% 45%', '52% 48% 38% 62% / 41% 58% 42% 59%', '61% 39% 52% 48% / 52% 41% 59% 48%', '47% 53% 44% 56% / 60% 47% 53% 40%', '40% 60% 56% 44% / 48% 56% 44% 52%']
export function ExploreBlobs({ items }: { items: { key: string; title: string; href: string; photo: Photo; badge?: string | null }[] }) {
  return (
    <div className="rg-scroll -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:gap-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-6 lg:overflow-visible lg:px-0">
      {items.map((item, i) => (
        <Link key={item.key} href={item.href} className="group w-[150px] shrink-0 text-center lg:w-auto">
          <span className="relative mx-auto block aspect-square w-full">
            <span className="absolute inset-[6%] transition-transform duration-500 group-hover:rotate-6" style={{ background: PASTELS[i % PASTELS.length], borderRadius: BLOBS[i % BLOBS.length] }} aria-hidden="true" />
            <span className="absolute inset-[14%] overflow-hidden shadow-[0_18px_30px_-18px_rgba(22,21,43,0.5)]" style={{ borderRadius: BLOBS[(i + 3) % BLOBS.length] }}>
              {item.photo ? <ProductImage thumb src={item.photo.image_url} alt="" size="md" fit="cover" sizes="180px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-700 group-hover:scale-110" /> : null}
            </span>
            <Sparkle className="absolute left-[8%] top-[14%] h-3 w-3 opacity-80 transition-transform duration-500 group-hover:rotate-90 group-hover:scale-125" />
            <Sparkle className="absolute bottom-[12%] right-[10%] h-2.5 w-2.5 opacity-70 transition-transform duration-500 group-hover:-rotate-90" />
            {item.badge ? <span className="absolute right-[2%] top-[2%] flex h-11 w-11 rotate-12 items-center justify-center rounded-full bg-[var(--rg-ink)] text-[10px] font-bold uppercase text-[var(--rg-gold-2)] shadow-md">{item.badge}</span> : null}
          </span>
          <span className="mt-1 block text-[13.5px] font-medium text-[var(--rg-ink)]">{item.title}</span>
        </Link>
      ))}
    </div>
  )
}

/* ── 5. Moments / programmes: polaroids with gold tape ────────────────────── */
export function TallPhotoCards({ items }: { items: { key: string; title: string; text?: string; href: string; art?: MediaEntry; photo?: Photo }[] }) {
  const tilt = ['-rotate-1', 'rotate-[0.6deg]', '-rotate-[0.6deg]', 'rotate-1']
  return (
    <div className="rg-scroll -mx-4 flex gap-5 overflow-x-auto px-4 pb-4 pt-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-7 lg:overflow-visible lg:px-0">
      {items.map((item, i) => (
        <Link key={item.key} href={item.href} className={cn('group relative block w-[64%] shrink-0 bg-white p-3 pb-4 shadow-[0_22px_40px_-24px_rgba(22,21,43,.55)] ring-1 ring-black/5 transition-transform duration-300 hover:rotate-0 hover:-translate-y-1 sm:w-[42%] lg:w-auto', tilt[i % tilt.length])}>
          {/* tape */}
          <span aria-hidden="true" className="absolute -top-3 left-1/2 z-10 h-6 w-20 -translate-x-1/2 rotate-[-3deg] opacity-90" style={{ background: 'linear-gradient(90deg,rgba(221,186,116,.85),rgba(242,221,169,.9),rgba(221,186,116,.85))' }} />
          <span className="relative block aspect-[4/5] overflow-hidden bg-[var(--rg-ink)]">
            {item.art ? (
              <MediaImage entry={item.art} alt="" fill sizes="(min-width:1024px) 25vw, 60vw" className="object-cover object-[28%_50%] transition-transform duration-700 group-hover:scale-105" />
            ) : item.photo ? (
              <ProductImage thumb src={item.photo.image_url} alt="" size="hero" fit="cover" className="absolute inset-0 h-full w-full" />
            ) : null}
          </span>
          <span className="mt-3 block font-serif text-[21px] italic leading-tight text-[var(--rg-ink)]">{item.title}</span>
          {item.text ? <span className="mt-1 block text-[12.5px] leading-snug text-[var(--rg-muted)]">{item.text}</span> : null}
          <span className="mt-2 inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--rg-berry)]">
            Explore <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      ))}
    </div>
  )
}

/* ── 6. Budget: price tags hanging from a gold ribbon ─────────────────────── */
export function BudgetSignboard({ signs, eyebrow }: { signs: { key: string; top: string; big: string; href: string; count?: string | null }[]; eyebrow?: string }) {
  const tagStyles = [
    { bg: 'linear-gradient(180deg,#FFF8EC,#F1E3C8)', fg: '#16152B', sub: 'rgba(22,21,43,.6)' },
    { bg: 'linear-gradient(180deg,#E9566E,#B92B47)', fg: '#FFFFFF', sub: 'rgba(255,255,255,.75)' },
    { bg: 'linear-gradient(180deg,#F4E2B8,#D7B36C)', fg: '#16152B', sub: 'rgba(22,21,43,.6)' },
    { bg: 'linear-gradient(180deg,#2B2A4A,#16152B)', fg: '#F2DDA9', sub: 'rgba(242,221,169,.7)' },
    { bg: 'linear-gradient(180deg,#E9566E,#B92B47)', fg: '#FFFFFF', sub: 'rgba(255,255,255,.75)' },
  ]
  const drops = ['mt-6', 'mt-10', 'mt-5', 'mt-9', 'mt-6']
  return (
    <div className="relative overflow-hidden rounded-[28px] px-3 pb-10 pt-6 sm:px-8" style={{ background: 'radial-gradient(120% 90% at 50% 0%,#2C2A4E 0%,#16152B 60%)' }}>
      {/* confetti + sparkles */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-70" style={{ backgroundImage: 'radial-gradient(rgba(221,186,116,.55) 1px,transparent 1.4px),radial-gradient(rgba(221,186,116,.3) 1px,transparent 1.4px)', backgroundSize: '46px 46px,70px 70px', backgroundPosition: '0 0,20px 30px' }} />
      <Sparkle className="absolute left-[6%] top-[18%] h-5 w-5 opacity-80" />
      <Sparkle className="absolute right-[7%] top-[12%] h-4 w-4 opacity-70" />
      <Sparkle className="absolute bottom-[12%] left-[46%] h-3 w-3 opacity-60" />
      {eyebrow ? <p className="relative mb-2 text-center text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--rg-gold-2)]">{eyebrow}</p> : null}
      {/* the gold ribbon the tags hang from */}
      <svg aria-hidden="true" viewBox="0 0 1000 60" preserveAspectRatio="none" className="absolute inset-x-0 top-8 hidden h-14 w-full md:block">
        <path d="M0 18 C 200 58, 320 8, 500 30 S 820 56, 1000 14" fill="none" stroke="#B4873A" strokeWidth="7" />
        <path d="M0 18 C 200 58, 320 8, 500 30 S 820 56, 1000 14" fill="none" stroke="#F2DDA9" strokeWidth="2" opacity=".8" />
      </svg>
      <div className="rg-scroll relative flex gap-4 overflow-x-auto px-1 pt-2 md:grid md:gap-5 md:overflow-visible md:px-4" style={{ gridTemplateColumns: `repeat(${signs.length}, minmax(0,1fr))` }}>
        {signs.map((sign, i) => {
          const t = tagStyles[i % tagStyles.length]
          return (
            <Link key={sign.key} href={sign.href} className={cn('group relative block w-[150px] shrink-0 origin-top transition-transform duration-500 hover:rotate-[-4deg] md:w-auto', drops[i % drops.length])}>
              {/* string */}
              <span aria-hidden="true" className="absolute -top-10 left-1/2 hidden h-12 w-px -translate-x-1/2 bg-[#DDBA74] md:block" />
              {/* tag: notched top with an eyelet */}
              <span
                className="relative flex flex-col items-center px-4 pb-5 pt-9 text-center shadow-[0_18px_30px_-16px_rgba(0,0,0,.7)]"
                style={{ background: t.bg, color: t.fg, clipPath: 'polygon(22% 0,78% 0,100% 16%,100% 100%,0 100%,0 16%)', borderRadius: '0 0 16px 16px' }}
              >
                <span aria-hidden="true" className="absolute left-1/2 top-3 h-3.5 w-3.5 -translate-x-1/2 rounded-full" style={{ background: '#16152B', boxShadow: 'inset 0 0 0 2px #DDBA74' }} />
                <span className="text-[11px] font-bold uppercase tracking-[0.16em]" style={{ color: t.sub }}>{sign.top}</span>
                <span className="mt-1 font-serif text-[30px] font-semibold leading-none sm:text-[34px]">{sign.big}</span>
                {sign.count ? <span className="mt-2 text-[11px] font-medium" style={{ color: t.sub }}>{sign.count}</span> : null}
                <span className="mt-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/10 transition-transform group-hover:translate-x-1">
                  <ArrowRight size={16} strokeWidth={2.5} />
                </span>
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

/* ── 7. Product rows on a gold display shelf ──────────────────────────────── */
export function SquircleRow({ items }: { items: { key: string; title: string; href: string; photo: Photo }[] }) {
  return (
    <div className="relative">
      <div className="rg-scroll relative z-10 -mx-4 flex gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
        {items.map((item, i) => (
          <Link key={item.key} href={item.href} className="group w-[108px] shrink-0 text-center sm:w-[122px]">
            <span className="relative block aspect-[4/5] overflow-hidden rounded-t-[999px] rounded-b-[10px] border-[3px] border-white shadow-[0_14px_22px_-14px_rgba(22,21,43,.6)] transition-transform duration-300 group-hover:-translate-y-1.5" style={{ background: PASTELS[i % PASTELS.length] }}>
              {item.photo ? <ProductImage thumb src={item.photo.image_url} alt="" size="md" fit="cover" sizes="122px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover:scale-110" /> : null}
            </span>
            <span className="mt-4 line-clamp-2 block text-[12.5px] leading-tight text-[var(--rg-ink)]">{item.title}</span>
          </Link>
        ))}
      </div>
      {/* shelf under the items */}
      <span aria-hidden="true" className="pointer-events-none absolute left-0 right-0 top-[calc(108px*1.25+4px)] h-2.5 rounded-full sm:top-[calc(122px*1.25+4px)]" style={{ background: 'linear-gradient(180deg,#E7D3AA,#B4873A)', boxShadow: '0 10px 14px -6px rgba(150,110,40,.55)' }} />
    </div>
  )
}

/* ── 8. Brand seal band ───────────────────────────────────────────────────── */
export function SealBand({ points, tagline }: { points: { title: string; icon: React.ReactNode }[]; tagline: [string, string] }) {
  return (
    <div className="relative overflow-hidden rounded-[28px] px-5 py-7 sm:px-10" style={{ background: 'linear-gradient(100deg,#FFFDF8 0%,#F6EEDF 55%,#EFE2C9 100%)', boxShadow: 'inset 0 0 0 1px #E8DCC4' }}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-white/40" />
      <div className="relative flex flex-col items-center gap-6 lg:flex-row lg:justify-between">
        <span className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full p-[2px] shadow-[0_14px_26px_-12px_rgba(22,21,43,.6)]" style={{ background: 'linear-gradient(140deg,#F2DDA9,#9A7230 55%,#E9D29E)' }}>
          <MediaImage entry={media('site', 'logo')} alt="Robust Gifting" className="h-full w-full rounded-full" />
        </span>
        <ul className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-4 lg:px-8">
          {points.map((p) => (
            <li key={p.title} className="flex flex-col items-center gap-2 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--rg-gold-ink)] shadow-sm ring-1 ring-[var(--rg-line)]">{p.icon}</span>
              <span className="text-[12.5px] font-medium leading-tight text-[var(--rg-ink)]">{p.title}</span>
            </li>
          ))}
        </ul>
        <p className="text-center font-serif text-[26px] leading-tight text-[var(--rg-ink)] lg:text-right">
          {tagline[0]}
          <br />
          <span className="rg-foil italic">{tagline[1]}</span>
        </p>
      </div>
    </div>
  )
}
