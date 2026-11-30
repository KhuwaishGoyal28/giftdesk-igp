'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'
import { cn } from '@/lib/utils'
import { useReducedMotion } from '@/components/store/use-reduced-motion'

export type StoryProduct = { id: string; name: string; image_url: string | null; href: string; eyebrow: string | null; priceLabel: string | null }
export type StoryCard = {
  key: string
  title: string
  blurb: string
  video: string
  poster: string
  seeAllHref: string
  seeAllLabel: string
  fromLabel: string | null
  products: StoryProduct[]
}

/** One portrait video tile. Plays muted while mostly on screen; a still poster otherwise (and for reduced motion). */
function StoryTile({ story, onOpen, reduced }: { story: StoryCard; onOpen: () => void; reduced: boolean }) {
  const video = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const node = video.current
    if (!node || reduced) return
    // The file is only attached once the tile is on screen (nothing downloads for tiles never scrolled to),
    // plays while mostly visible and pauses as soon as it scrolls away.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!node.getAttribute('src')) node.src = story.video
          node.play().catch(() => {})
        } else if (!node.paused) node.pause()
      },
      { threshold: 0.6 },
    )
    io.observe(node)
    return () => io.disconnect()
  }, [reduced, story.video])

  return (
    <div className="group">
      <button type="button" onClick={onOpen} className="relative block aspect-[9/16] w-full overflow-hidden rounded-[18px] bg-[var(--rg-ink)] text-left shadow-[0_14px_30px_-18px_rgba(22,21,43,0.6)]" aria-label={`Watch: ${story.title}`}>
        <video ref={video} poster={story.poster} muted playsInline loop preload="none" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" aria-hidden="true" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/0 to-black/20" />
        <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 text-[10.5px] font-medium text-white backdrop-blur-sm">
          <Play size={10} className="fill-current" /> Watch
        </span>
        <span className="absolute inset-x-0 bottom-0 p-3.5">
          <span className="block font-serif text-[17px] leading-tight text-white">{story.title}</span>
        </span>
      </button>
      {story.products.length ? (
        <button type="button" onClick={onOpen} className="mt-2.5 flex w-full items-center gap-2 text-left">
          <span className="flex -space-x-2.5">
            {story.products.slice(0, 3).map((p) => (
              <span key={p.id} className="relative h-8 w-8 overflow-hidden rounded-full bg-[var(--rg-sand)] ring-2 ring-[var(--rg-paper)]">
                <ProductImage thumb src={p.image_url} alt="" size="sm" fit="cover" sizes="32px" className="absolute inset-0 h-full w-full" />
              </span>
            ))}
          </span>
          <span className="min-w-0 text-[12px] leading-tight text-[var(--rg-muted)]">
            <span className="block font-medium text-[var(--rg-ink)]">{story.products.length} gifts in this video</span>
            {story.fromLabel ? <span className="block">{story.fromLabel}</span> : null}
          </span>
        </button>
      ) : null}
    </div>
  )
}

/** Full-screen story player: the video with its shoppable product list, next/previous stories, keyboard support. */
function StoryPlayer({ stories, index, onClose, onIndex }: { stories: StoryCard[]; index: number; onClose: () => void; onIndex: (i: number) => void }) {
  const story = stories[index]
  const video = useRef<HTMLVideoElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const closeBtnWide = useRef<HTMLButtonElement>(null)
  const [playing, setPlaying] = useState(true)
  // Progress is stored with the story it belongs to, so switching stories starts from zero without an effect.
  const [tracked, setTracked] = useState({ key: story.key, value: 0 })
  const progress = tracked.key === story.key ? tracked.value : 0

  const next = useCallback(() => (index < stories.length - 1 ? onIndex(index + 1) : onClose()), [index, stories.length, onIndex, onClose])
  const prev = useCallback(() => onIndex(Math.max(0, index - 1)), [index, onIndex])

  useEffect(() => {
    ;(window.matchMedia('(min-width: 768px)').matches ? closeBtnWide : closeBtn).current?.focus()
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prevOverflow
    }
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, prev, onClose])

  useEffect(() => {
    const node = video.current
    if (node) {
      node.currentTime = 0
      node.play().catch(() => {})
    }
  }, [index])

  const toggle = () => {
    const node = video.current
    if (!node) return
    if (node.paused) node.play().catch(() => {})
    else node.pause()
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={story.title} className="fixed inset-0 z-[80] flex items-center justify-center bg-[rgba(12,11,26,0.86)] backdrop-blur-sm" onClick={onClose}>
      <div className="relative flex h-full w-full max-w-[980px] flex-col md:h-[min(86vh,820px)] md:flex-row md:overflow-hidden md:rounded-[26px] md:bg-[var(--rg-paper)]" onClick={(e) => e.stopPropagation()}>
        {/* Video */}
        <div className="relative min-h-0 flex-1 bg-black md:aspect-[9/16] md:flex-none md:h-full">
          <video
            key={story.key}
            ref={video}
            src={story.video}
            poster={story.poster}
            muted
            playsInline
            autoPlay
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onTimeUpdate={(e) => setTracked({ key: story.key, value: e.currentTarget.currentTime / (e.currentTarget.duration || 1) })}
            onEnded={next}
            className="absolute inset-0 h-full w-full object-contain md:object-cover"
          />
          <div className="absolute inset-x-3 top-3 flex gap-1">
            {stories.map((s, i) => (
              <span key={s.key} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/30">
                <span className="block h-full rounded-full bg-white" style={{ width: i < index ? '100%' : i === index ? `${Math.round(progress * 100)}%` : '0%' }} />
              </span>
            ))}
          </div>
          <div className="absolute inset-x-3 top-6 flex items-center justify-between">
            <p className="rounded-full bg-black/35 px-3 py-1 text-[11px] text-white backdrop-blur-sm">Gift Stories · {index + 1}/{stories.length}</p>
            <div className="flex gap-2">
              <button type="button" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'} className="flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm">
                {playing ? <Pause size={15} /> : <Play size={15} className="fill-current" />}
              </button>
              <button ref={closeBtn} type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-sm md:hidden">
                <X size={17} />
              </button>
            </div>
          </div>
          {/* Tap zones on phones, like a story viewer */}
          <button type="button" aria-label="Previous story" onClick={prev} className="absolute inset-y-16 left-0 w-1/4 md:hidden" />
          <button type="button" aria-label="Next story" onClick={next} className="absolute inset-y-16 right-0 w-1/4 md:hidden" />
        </div>

        {/* Shoppable panel */}
        <div className="max-h-[46%] shrink-0 overflow-y-auto rounded-t-[22px] bg-[var(--rg-paper)] p-5 md:max-h-none md:flex-1 md:rounded-none md:p-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink)]">Gift Stories</p>
              <h3 className="mt-1 font-serif text-[24px] leading-tight text-[var(--rg-ink)] md:text-[28px]">{story.title}</h3>
            </div>
            <button ref={closeBtnWide} type="button" onClick={onClose} aria-label="Close" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--rg-line)] bg-white md:flex">
              <X size={18} />
            </button>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--rg-muted)]">{story.blurb}</p>

          <p className="mt-6 text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--rg-ink)]">In this video</p>
          <ul className="mt-3 space-y-2.5">
            {story.products.map((p) => (
              <li key={p.id}>
                <Link href={p.href} className="flex items-center gap-3 rounded-2xl border border-[var(--rg-line)] bg-white p-2.5 pr-4 transition hover:border-[var(--rg-ink)]">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[var(--rg-sand)]">
                    <ProductImage thumb src={p.image_url} alt="" size="sm" fit="cover" sizes="56px" className="absolute inset-0 h-full w-full" />
                  </span>
                  <span className="min-w-0 flex-1">
                    {p.eyebrow ? <span className="block truncate text-[10px] uppercase tracking-[0.14em] text-[var(--rg-gold-ink)]">{p.eyebrow}</span> : null}
                    <span className="block truncate text-[14px] font-medium text-[var(--rg-ink)]">{p.name}</span>
                    <span className="block text-[12.5px] text-[var(--rg-muted)]">{p.priceLabel || 'Sign in for price'}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-[var(--rg-muted)]" />
                </Link>
              </li>
            ))}
          </ul>
          <Link href={story.seeAllHref} className="mt-5 flex w-full items-center justify-center rounded-full bg-[var(--rg-ink)] py-3.5 text-[13px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
            {story.seeAllLabel}
          </Link>

          <div className="mt-6 hidden items-center justify-between md:flex">
            <button type="button" onClick={prev} disabled={index === 0} className="inline-flex items-center gap-1.5 text-[13px] text-[var(--rg-muted)] hover:text-[var(--rg-ink)] disabled:opacity-30">
              <ChevronLeft size={16} /> Previous
            </button>
            <button type="button" onClick={next} className="inline-flex items-center gap-1.5 text-[13px] text-[var(--rg-muted)] hover:text-[var(--rg-ink)]">
              {index < stories.length - 1 ? 'Next story' : 'Close'} <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Shoppable video row (FNP-style idea, Robust Gifting execution): portrait clips, each linked to the gifts in it. */
export function GiftStories({ stories }: { stories: StoryCard[] }) {
  const [open, setOpen] = useState<number | null>(null)
  const reduced = useReducedMotion()
  const lastTrigger = useRef<HTMLElement | null>(null)

  const close = useCallback(() => {
    setOpen(null)
    lastTrigger.current?.focus()
  }, [])

  if (!stories.length) return null

  return (
    <>
      <div className="rg-scroll -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0">
        {stories.map((story, i) => (
          <div key={story.key} className={cn('w-[42%] shrink-0 snap-start sm:w-[27%] md:w-[21%] lg:w-[calc((100%-7*1rem)/6.4)]')}>
            <StoryTile
              story={story}
              reduced={reduced}
              onOpen={() => {
                lastTrigger.current = document.activeElement as HTMLElement
                setOpen(i)
              }}
            />
          </div>
        ))}
      </div>
      {open !== null ? <StoryPlayer stories={stories} index={open} onIndex={setOpen} onClose={close} /> : null}
    </>
  )
}
