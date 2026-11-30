'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/**
 * Subtle fade-up as a section scrolls into view.
 *
 * Safe by default: the server renders the content visible. After hydration, only sections that are still below the
 * screen are hidden (data-reveal="pending") and they fade in once they enter it. Visitors who prefer reduced motion,
 * and browsers without IntersectionObserver, never have anything hidden.
 */
export function Reveal({ children, className, as: Tag = 'div', id }: { children: React.ReactNode; className?: string; as?: 'div' | 'section'; id?: string }) {
  const ref = useRef<HTMLElement | null>(null)
  const [state, setState] = useState<'idle' | 'pending' | 'in'>('idle')

  useEffect(() => {
    const node = ref.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (node.getBoundingClientRect().top < window.innerHeight * 0.92) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setState('in')
          observer.disconnect()
        }
      },
      { rootMargin: '0px 0px -8% 0px' },
    )
    // Hide it only once we know it is off screen and will be revealed.
    const frame = requestAnimationFrame(() => {
      setState('pending')
      observer.observe(node)
    })
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
    }
  }, [])

  return (
    <Tag ref={ref as React.Ref<HTMLDivElement>} id={id} data-reveal={state === 'idle' ? undefined : state} className={cn('rg-reveal', className)}>
      {children}
    </Tag>
  )
}
