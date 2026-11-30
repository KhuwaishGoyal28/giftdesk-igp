'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

const GAP = 20

/**
 * Desktop filter sidebar with no inner scrollbar. It sticks under the header; when it is taller than the space
 * below the header it scrolls with the page and then sticks with its bottom edge in view, so every filter is
 * always reachable by scrolling the page itself.
 */
export function StickySidebar({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [top, setTop] = useState<number | undefined>(undefined)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    const update = () => {
      const header = document.querySelector('header')
      const headerBottom = (header?.getBoundingClientRect().height || 0) + GAP
      const fits = node.offsetHeight + headerBottom + GAP <= window.innerHeight
      setTop(fits ? headerBottom : Math.min(headerBottom, window.innerHeight - node.offsetHeight - GAP))
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(node)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [])

  return (
    <aside ref={ref} style={top === undefined ? undefined : { top }} className={cn('hidden lg:sticky lg:top-[156px] lg:block lg:self-start', className)}>
      {children}
    </aside>
  )
}
