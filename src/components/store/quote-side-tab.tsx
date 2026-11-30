'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { QuickBulkForm } from '@/components/site/quick-bulk-form'
import { useAvoidOverlap } from '@/components/site/use-avoid-overlap'

/**
 * Corporate pages, desktop only: a sticky "Get a quote" tab on the right edge that slides in the short bulk form.
 */
export function QuoteSideTab() {
  const [open, setOpen] = useState(false)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const tab = useRef<HTMLButtonElement>(null)
  // Fades out while it would sit on a control of the page (narrower desktop windows, where content reaches the edge).
  const blocked = useAvoidOverlap(tab)

  useEffect(() => {
    if (!open) return
    const opener = tab.current
    closeBtn.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
      opener?.focus()
    }
  }, [open])

  return (
    <>
      <button
        ref={tab}
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        tabIndex={blocked && !open ? -1 : undefined}
        className={`${blocked && !open ? 'pointer-events-none opacity-0 ' : ''}fixed right-0 top-1/2 z-40 hidden -translate-y-1/2 rounded-l-xl bg-[var(--rg-ink)] px-2.5 py-5 text-[13px] font-medium tracking-[0.06em] text-white shadow-[0_10px_30px_-10px_rgba(22,21,43,.6)] transition hover:bg-[var(--rg-ink-2)] [writing-mode:vertical-rl] lg:block [&>span]:rotate-180`}
      >
        <span className="block">Get a quote</span>
      </button>

      {open ? (
        <div className="fixed inset-0 z-[70] hidden lg:block" role="dialog" aria-modal="true" aria-label="Get a quote">
          <div className="absolute inset-0 bg-[rgba(12,11,26,0.45)]" onClick={() => setOpen(false)} />
          <div className="rg-fade-up absolute inset-y-0 right-0 flex w-[460px] max-w-full flex-col overflow-y-auto bg-[var(--rg-paper)] p-8 shadow-[-30px_0_60px_-30px_rgba(12,11,26,.5)]">
            <button
              ref={closeBtn}
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full text-[var(--rg-muted)] hover:bg-black/5 hover:text-[var(--rg-ink)]"
            >
              <X size={18} />
            </button>
            <div className="mt-6">
              <QuickBulkForm mode="corporate" />
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
