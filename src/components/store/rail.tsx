'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Horizontal rail: native touch scrolling with snap on phones, arrow buttons on larger screens.
 * Arrows hide themselves at either end so there is never a button that does nothing.
 */
export function Rail({
  children,
  itemClassName = 'w-[46%] sm:w-[32%] md:w-[24%] lg:w-[19%]',
  className,
  label,
}: {
  children: React.ReactNode[]
  itemClassName?: string
  className?: string
  label?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  const sync = useCallback(() => {
    const node = ref.current
    if (!node) return
    setEdges({ start: node.scrollLeft < 8, end: node.scrollLeft + node.clientWidth > node.scrollWidth - 8 })
  }, [])

  useEffect(() => {
    sync()
    const node = ref.current
    if (!node) return
    const ro = new ResizeObserver(sync)
    ro.observe(node)
    return () => ro.disconnect()
  }, [sync])

  const move = (dir: 1 | -1) => {
    const node = ref.current
    if (node) node.scrollBy({ left: dir * node.clientWidth * 0.85 })
  }

  const arrow = 'absolute top-[38%] z-20 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--rg-line)] bg-white text-[var(--rg-ink)] shadow-[0_8px_20px_-8px_rgba(22,21,43,0.35)] transition hover:bg-[var(--rg-ink)] hover:text-white md:flex'

  return (
    <div className={cn('relative', className)}>
      <div ref={ref} onScroll={sync} className="rg-scroll -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:scroll-px-6 sm:gap-4 sm:px-6 lg:mx-0 lg:scroll-px-0 lg:px-0" role="list" aria-label={label}>
        {children.map((child, i) => (
          <div key={i} role="listitem" className={cn('shrink-0 snap-start', itemClassName)}>
            {child}
          </div>
        ))}
      </div>
      {!edges.start ? (
        <button type="button" aria-label="Scroll back" onClick={() => move(-1)} className={cn(arrow, '-left-5')}>
          <ChevronLeft size={20} />
        </button>
      ) : null}
      {!edges.end ? (
        <button type="button" aria-label="Scroll forward" onClick={() => move(1)} className={cn(arrow, '-right-5')}>
          <ChevronRight size={20} />
        </button>
      ) : null}
    </div>
  )
}
