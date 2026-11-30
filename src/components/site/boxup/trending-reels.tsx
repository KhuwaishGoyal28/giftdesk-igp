'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Play } from 'lucide-react'
import { ProductImage } from '@/components/ui/product-image'

export type Reel = {
  key: string
  title: string
  caption: string
  href: string
  frames: { id: string; name: string; image_url: string | null; price: string }[]
}

const FRAME_MS = 2600
// Each frame drifts in a different direction so a reel feels like a slow camera move, not a slideshow.
const MOVES = ['reel-move-a', 'reel-move-b', 'reel-move-c', 'reel-move-d']

/** One 9:16 story-style reel: photos cross-fade with a slow camera move, progress bars on top, product info below. */
function ReelTile({ reel, playing, offset }: { reel: Reel; playing: boolean; offset: number }) {
  const [frame, setFrame] = useState(0)
  const count = reel.frames.length

  useEffect(() => {
    if (!playing || count < 2) return
    // Tiles start at different moments so the row never changes all at once.
    let timer = 0
    const start = window.setTimeout(() => {
      setFrame((f) => (f + 1) % count)
      timer = window.setInterval(() => setFrame((f) => (f + 1) % count), FRAME_MS)
    }, offset)
    return () => {
      window.clearTimeout(start)
      window.clearInterval(timer)
    }
  }, [playing, count, offset])

  const current = reel.frames[frame]

  return (
    <Link href={reel.href} className="group relative block aspect-[9/16] w-[46vw] max-w-[230px] shrink-0 overflow-hidden rounded-xl bg-[#1E1A16] shadow-[0_12px_30px_rgba(0,0,0,0.18)] sm:w-[230px]">
      {reel.frames.map((f, i) => (
        <div key={`${f.id}-${i}`} className={`absolute inset-0 transition-opacity duration-1000 ${i === frame ? 'opacity-100' : 'opacity-0'}`} aria-hidden={i !== frame}>
          <div className={`absolute inset-0 ${playing && i === frame ? MOVES[(i + offset) % MOVES.length] : ''}`}>
            <ProductImage src={f.image_url} alt={i === frame ? f.name : ''} size="md" fit="cover" priority className="absolute inset-0 h-full w-full" />
          </div>
        </div>
      ))}

      {/* story progress bars */}
      <div className="absolute inset-x-3 top-3 flex gap-1">
        {reel.frames.map((f, i) => (
          <span key={`bar-${f.id}-${i}`} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
            <span
              className={`block h-full rounded-full bg-white ${i < frame ? 'w-full' : i === frame && playing ? 'reel-progress' : 'w-0'}`}
              style={i === frame && playing ? { animationDuration: `${FRAME_MS}ms` } : undefined}
            />
          </span>
        ))}
      </div>

      <span className="absolute right-3 top-6 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white backdrop-blur-sm transition-transform group-hover:scale-110">
        <Play size={14} className="fill-current" />
      </span>

      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3 pt-16 text-white">
        <p className="font-serif text-lg leading-tight">{reel.title}</p>
        <p className="mt-0.5 text-[11px] text-white/80">{reel.caption}</p>
        {current ? (
          <div className="mt-3 flex items-center gap-2 rounded-lg bg-white/95 p-1.5 text-[#14141F]">
            <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-md bg-[#EEE6D8]">
              <ProductImage src={current.image_url} alt="" size="xs" fit="cover" className="absolute inset-0 h-full w-full" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-medium">{current.name}</span>
              <span className="block text-[12px] text-[#B08A4E]">{current.price}</span>
            </span>
          </div>
        ) : null}
      </div>
    </Link>
  )
}

/** Row of reels built from the live catalogue; they only play while the row is on screen. */
export function TrendingReels({ reels }: { reels: Reel[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(media.matches)
    sync()
    media.addEventListener('change', sync)
    const node = ref.current
    if (!node) return () => media.removeEventListener('change', sync)
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.25 })
    io.observe(node)
    return () => {
      io.disconnect()
      media.removeEventListener('change', sync)
    }
  }, [])

  const tiles = Array.from({ length: 5 }, (_, i) => reels[i] || null)

  return (
    <div ref={ref} className="mt-8 flex gap-4 overflow-x-auto pb-3 [scrollbar-width:none] xl:justify-center">
      {tiles.map((reel, i) =>
        reel && reel.frames.length ? (
          <ReelTile key={reel.key} reel={reel} playing={visible && !reduced} offset={i * 520} />
        ) : (
          <div key={`empty-${i}`} className="aspect-[9/16] w-[46vw] max-w-[230px] shrink-0 rounded-xl bg-[#EEE6D8] sm:w-[230px]" aria-hidden="true" />
        ),
      )}
    </div>
  )
}
