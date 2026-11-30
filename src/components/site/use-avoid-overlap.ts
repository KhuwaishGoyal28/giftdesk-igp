'use client'

import { useEffect, useState, type RefObject } from 'react'

const INTERACTIVE = 'a[href], button, input, select, textarea, label, [role="button"], [role="tab"]'

/**
 * For floating buttons (fixed position): true while a link, button or field of the page sits underneath `ref`'s area.
 * Checked while scrolling, on resize and when the page changes size, so the caller can fade the floating button
 * out instead of covering something the visitor may want to click. Only runs from `minWidth` up.
 */
export function useAvoidOverlap(ref: RefObject<HTMLElement | null>, minWidth = 1024) {
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    let timer = 0
    const check = () => {
      const node = ref.current
      if (!node || window.innerWidth < minWidth) return
      const r = node.getBoundingClientRect()
      if (!r.width || !r.height) return
      const inset = 4
      const points: [number, number][] = [
        [r.left + inset, r.top + inset],
        [r.right - inset, r.top + inset],
        [r.left + inset, r.bottom - inset],
        [r.right - inset, r.bottom - inset],
        [r.left + r.width / 2, r.top + r.height / 2],
      ]
      setBlocked(
        points.some(([x, y]) =>
          document.elementsFromPoint(x, y).some((el) => !node.contains(el) && el.closest(INTERACTIVE) && !el.closest('[aria-hidden="true"],[inert]')),
        ),
      )
    }
    // Checked on every animation frame while scrolling (five point lookups, cheap), so the button moves out of the way
    // as soon as something slides under it, plus once more after things settle.
    let frame = 0
    const soon = () => {
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0
        check()
      })
      window.clearTimeout(timer)
      timer = window.setTimeout(check, 150)
    }
    check()
    window.addEventListener('scroll', soon, { passive: true })
    window.addEventListener('resize', soon)
    // Content that arrives later (images, "Show more", filters) can move things under the button without a scroll.
    const observer = new ResizeObserver(soon)
    observer.observe(document.body)
    return () => {
      window.clearTimeout(timer)
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', soon)
      window.removeEventListener('resize', soon)
      observer.disconnect()
    }
  }, [ref, minWidth])

  return blocked
}
