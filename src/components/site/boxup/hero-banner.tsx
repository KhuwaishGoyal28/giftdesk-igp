'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'

export type HeroSlide = {
  key: string
  /** A product photo from the catalogue; it fills the left of the banner and fades into the backdrop colour. */
  photo: string | null
  /** A full-width art-directed banner image (gifts on the left, empty dark space on the right for the words). Wins over `photo`. */
  art?: string
  alt: string
  /** Backdrop colour on the words side, picked to sit well with the photo. */
  tone: string
  eyebrow: string
  title: string
  highlight?: string
  subtitle?: string
  cta: { href: string; label: string }
}

/**
 * Full-width photo banner slider: wide photo on desktop (about 3.8:1), squarer photo on phones,
 * words and a button over the plain side of the photo, arrows, dots and auto-advance.
 */
export function HeroBanner({ slides }: { slides: HeroSlide[] }) {
  const [index, setIndex] = useState(0)
  const count = slides.length
  const go = useCallback((delta: number) => setIndex((i) => (i + delta + count) % count), [count])

  // Auto-advance every few seconds, always (like the reference store). The timer restarts after every
  // change, so a click on an arrow or dot gets a full interval before the next automatic slide.
  useEffect(() => {
    if (count < 2) return
    const timer = window.setTimeout(() => go(1), 4500)
    return () => window.clearTimeout(timer)
  }, [index, count, go])

  if (!count) return <div className="aspect-[1000/886] bg-[#EEE6D8] sm:aspect-[2500/662]" aria-hidden="true" />

  return (
    <section
      className="relative aspect-[1000/886] w-full overflow-hidden bg-[#2B2118] sm:aspect-[2500/662]"
      aria-roledescription="carousel"
      aria-label="Featured gifts"
    >
      {slides.map((slide, i) => {
        const active = i === index
        return (
          <div key={slide.key} className={`absolute inset-0 transition-opacity duration-1000 ${active ? 'z-[1] opacity-100' : 'pointer-events-none z-0 opacity-0'}`} aria-hidden={!active}>
            <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${slide.tone} 0%, ${slide.tone} 100%)` }} />
            {slide.art ? (
              <Image
                src={slide.art}
                alt={slide.alt}
                fill
                sizes="100vw"
                priority={i === 0}
                className={`object-cover object-[18%_center] transition-transform ease-out sm:object-center ${active ? 'scale-[1.06] duration-[6000ms]' : 'scale-100 duration-0'}`}
              />
            ) : null}
            <div className={`absolute inset-0 sm:right-auto sm:w-[62%] sm:[mask-image:linear-gradient(90deg,#000_62%,transparent_100%)] ${slide.art ? 'hidden' : ''}`}>
              {slide.photo ? (
                <ProductImage src={slide.photo} alt={slide.alt} size="hero" fit="cover" priority={i === 0} className="absolute inset-0 h-full w-full" imgClassName={`transition-transform ease-out ${active ? 'scale-[1.08] duration-[6000ms]' : 'scale-100 duration-0'}`} />
              ) : null}
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent sm:hidden" />
            <div className={`absolute inset-x-[6%] bottom-[12%] text-center text-white transition-all ${active ? 'translate-y-0 opacity-100 delay-300 duration-700' : 'translate-y-3 opacity-0 duration-200'} sm:inset-x-auto sm:bottom-auto sm:right-[2.5%] sm:top-[54%] sm:w-[46%] sm:-translate-y-1/2 sm:text-center`}>
                            <h2 className="font-serif text-[1.4rem] font-semibold leading-[1.15] drop-shadow-[0_2px_6px_rgba(0,0,0,0.35)] sm:text-[2.6vw]">
                {slide.title}
                {slide.highlight ? <span className="bg-gradient-to-r from-[#C9A66B] via-[#F0D89C] to-[#C9A66B] bg-clip-text text-transparent"> {slide.highlight}</span> : null}
              </h2>
              {slide.subtitle ? <p className="mt-2 text-[15px] font-light text-white drop-shadow sm:mt-[1.2vw] sm:text-[1.75vw] sm:leading-tight">{slide.subtitle}</p> : null}
              <Link
                href={slide.cta.href}
                tabIndex={active ? 0 : -1}
                className="lux-gold mt-4 inline-flex items-center gap-3 rounded-sm px-6 py-2.5 font-serif text-[16px] font-semibold tracking-wide text-[#14141F] shadow-[0_8px_20px_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 sm:mt-[1.4vw] sm:px-[1.6vw] sm:py-[0.6vw] sm:text-[1.25vw]"
              >
                {slide.cta.label} <span aria-hidden="true" className="font-normal">⟶</span>
              </Link>
            </div>
          </div>
        )
      })}
      {count > 1 ? (
        <>
          <button type="button" aria-label="Previous banner" onClick={() => go(-1)} className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/75 text-[#14141F] backdrop-blur hover:bg-white sm:hidden">
            <ChevronLeft size={20} />
          </button>
          <button type="button" aria-label="Next banner" onClick={() => go(1)} className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/75 text-[#14141F] backdrop-blur hover:bg-white sm:hidden">
            <ChevronRight size={20} />
          </button>
          <div className="absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 gap-2.5">
            {slides.map((slide, i) => (
              <button
                key={slide.key}
                type="button"
                aria-label={`Show banner ${i + 1}`}
                aria-current={i === index ? 'true' : undefined}
                onClick={() => setIndex(i)}
                className={`h-[2px] w-[26px] rounded-full transition-colors ${i === index ? 'bg-[#D8B478]' : 'bg-white/40'}`}
              />
            ))}
          </div>
        </>
      ) : null}
    </section>
  )
}
