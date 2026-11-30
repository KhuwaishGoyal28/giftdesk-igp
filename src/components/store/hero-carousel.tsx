'use client'

import Link from 'next/link'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { MediaImage } from '@/components/ui/media-image'
import { cn } from '@/lib/utils'
import { useReducedMotion } from '@/components/store/use-reduced-motion'

export type HeroSlideData = {
  key: string
  art: string
  /** Shown if `art` fails to load (lib/placeholder-media.ts). */
  fallback?: string | null
  alt: string
  eyebrow?: string | null
  title: string
  highlight?: string | null
  line?: string | null
  /** e.g. "From ₹249": the lowest price in the slide's collection (Personal mode only). */
  fromLabel?: string | null
  cta: { href: string; label: string }
  /** Banners managed in CRM > Banners may come from any host. */
  remote?: boolean
}

const INTERVAL = 6000
const SWIPE_DISTANCE = 40

/**
 * Peek carousel: the current banner fills most of the width and the next one shows at the edge.
 *
 * The track is NOT a scroll container (overflow is hidden and slides move with a transform), so the mouse wheel and
 * trackpad always scroll the page, never the slides. Slides change only by the arrows, the dots, a touch swipe or
 * autoplay (6 s, paused on hover, keyboard focus, a hidden tab and reduced motion).
 */
export function HeroCarousel({ slides }: { slides: HeroSlideData[] }) {
  const viewport = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const [offset, setOffset] = useState(0)
  const [drag, setDrag] = useState(0)
  const swipe = useRef<{ x: number; y: number; id: number; horizontal: boolean | null } | null>(null)
  const reduced = useReducedMotion()
  const count = slides.length

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count])

  // Where the track sits for the current slide: the slide's left edge, but never past the end of the row.
  const measure = useCallback(() => {
    const view = viewport.current
    const row = track.current
    if (!view || !row) return
    const first = row.children[0] as HTMLElement | undefined
    const current = row.children[index] as HTMLElement | undefined
    if (!first || !current) return
    const max = Math.max(0, row.scrollWidth - view.clientWidth)
    setOffset(Math.min(current.offsetLeft - first.offsetLeft, max))
  }, [index])

  useLayoutEffect(() => {
    measure()
  }, [measure])

  useEffect(() => {
    const view = viewport.current
    if (!view) return
    const observer = new ResizeObserver(() => measure())
    observer.observe(view)
    return () => observer.disconnect()
  }, [measure])

  useEffect(() => {
    if (paused || reduced || count < 2) return
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'visible') go(index + 1)
    }, INTERVAL)
    return () => window.clearTimeout(timer)
  }, [index, paused, reduced, count, go])

  // Touch and pen swipes only (a mouse drag selects text as usual). Vertical moves are left to the page.
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' || count < 2) return
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: null }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const s = swipe.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (s.horizontal === null && Math.abs(dx) + Math.abs(dy) > 8) s.horizontal = Math.abs(dx) > Math.abs(dy)
    if (s.horizontal) setDrag(dx)
  }
  const endSwipe = (e: React.PointerEvent) => {
    const s = swipe.current
    if (!s || s.id !== e.pointerId) return
    const dx = e.clientX - s.x
    swipe.current = null
    setDrag(0)
    if (s.horizontal && Math.abs(dx) > SWIPE_DISTANCE) go(index + (dx < 0 ? 1 : -1))
  }

  if (!count) return null

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured gifting"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1)
        else if (e.key === 'ArrowLeft') go(index - 1)
      }}
    >
      <div
        ref={viewport}
        className="overflow-hidden px-4 [touch-action:pan-y] sm:px-6 lg:px-10"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endSwipe}
        onPointerCancel={endSwipe}
      >
        <div
          ref={track}
          className={cn('flex gap-3 sm:gap-4', drag ? '' : 'transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)] motion-reduce:transition-none')}
          style={{ transform: `translate3d(${drag - offset}px,0,0)` }}
        >
          {slides.map((slide, i) => (
            <article
              key={slide.key}
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}`}
              aria-hidden={i !== index}
              // A tap on the peeking next banner brings it forward instead of following its link.
              onClickCapture={
                i !== index
                  ? (e) => {
                      e.preventDefault()
                      go(i)
                    }
                  : undefined
              }
              className={cn('relative w-[90%] shrink-0 overflow-hidden rounded-[22px] bg-[var(--rg-ink)] sm:w-[86%] lg:w-[82%]', i !== index && 'cursor-pointer')}
            >
              <div className="relative aspect-[4/5] sm:aspect-[16/8] lg:aspect-[2880/1234]">
                <MediaImage
                  entry={{ src: slide.art, fallback: slide.fallback ?? null, width: 2880, height: 1234 }}
                  alt={slide.alt}
                  blur={false}
                  fill
                  priority={i === 0}
                  unoptimized={slide.remote}
                  sizes="(min-width: 1024px) 82vw, 90vw"
                  draggable={false}
                  className="select-none object-cover object-left"
                />
                {/* Phones: dark gradient from the bottom under the text. Larger screens: the art's own dark right side, deepened a little. */}
                <div className="absolute inset-0 bg-gradient-to-t from-[var(--rg-ink)] from-10% via-[var(--rg-ink)]/70 via-45% to-transparent to-75% sm:bg-gradient-to-l sm:from-[var(--rg-ink)]/90 sm:from-0% sm:via-[var(--rg-ink)]/45 sm:via-35% sm:to-transparent sm:to-60%" />
                <div className="absolute inset-x-0 bottom-0 p-5 pb-6 sm:inset-y-0 sm:left-auto sm:right-0 sm:flex sm:w-[48%] sm:flex-col sm:justify-center sm:p-8 lg:w-[44%] lg:p-12 xl:p-14">
                  {slide.eyebrow ? <p className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--rg-gold-2)]">{slide.eyebrow}</p> : null}
                  <h2 className="mt-2 font-serif text-[29px] leading-[1.08] text-white sm:text-[30px] lg:text-[46px]">
                    {slide.title}
                    {slide.highlight ? (
                      <>
                        {' '}
                        <span className="rg-foil italic">{slide.highlight}</span>
                      </>
                    ) : null}
                  </h2>
                  {slide.line ? <p className="mt-3 max-w-md text-[14px] leading-relaxed text-white/80 lg:text-[15px]">{slide.line}</p> : null}
                  <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 lg:mt-7">
                    <Link
                      href={slide.cta.href}
                      tabIndex={i === index ? 0 : -1}
                      className="group inline-flex w-fit items-center gap-2 rounded-full bg-white px-5 py-3 text-[13px] font-medium text-[var(--rg-ink)] transition hover:bg-[var(--rg-gold-2)]"
                    >
                      {slide.cta.label}
                      <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
                    </Link>
                    {slide.fromLabel ? (
                      <p className="text-[13px] text-white/75">
                        <span className="text-[11px] uppercase tracking-[0.16em] text-white/55">From</span>{' '}
                        <span className="font-serif text-[20px] text-white">{slide.fromLabel}</span>
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>

      {count > 1 ? (
        <div className="mx-auto mt-4 flex max-w-[1320px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-1" role="tablist" aria-label="Choose banner">
            {slides.map((slide, i) => (
              <button
                key={slide.key}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Show banner ${i + 1}`}
                onClick={() => go(i)}
                className="group flex h-6 items-center px-1"
              >
                <span className={cn('relative block h-1.5 overflow-hidden rounded-full bg-[var(--rg-line)] transition-all', i === index ? 'w-10' : 'w-4 group-hover:bg-[var(--rg-gold-2)]')}>
                  {i === index ? (
                    <span
                      key={`${index}-${paused}`}
                      className={cn('absolute inset-0 rounded-full bg-[var(--rg-ink)]', !paused && !reduced ? 'rg-progress' : '')}
                      style={!paused && !reduced ? { animationDuration: `${INTERVAL}ms` } : undefined}
                    />
                  ) : null}
                </span>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" aria-label="Previous banner" onClick={() => go(index - 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--rg-line)] bg-white hover:border-[var(--rg-ink)]">
              <ChevronLeft size={17} />
            </button>
            <button type="button" aria-label="Next banner" onClick={() => go(index + 1)} className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--rg-line)] bg-white hover:border-[var(--rg-ink)]">
              <ChevronRight size={17} />
            </button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
