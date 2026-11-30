'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Check, SlidersHorizontal, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type CategoryOption = { id: string; name: string }
type BudgetOption = { id: string; label: string }

const SORT_OPTIONS = [
  { value: 'name', label: 'Recommended' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_low', label: 'Price: low to high' },
  { value: 'price_high', label: 'Price: high to low' },
] as const

/**
 * Mobile listing filters: one sticky "Filter · Sort" bar under the header that opens a single bottom sheet with
 * sort, category and budget. Choosing an option applies it straight away. Desktop uses the sidebar instead.
 */
export function MobileCatalogueFilters({
  categories,
  categoryFilter,
  budget,
  budgetChips,
  search,
  sort,
  categoryCounts,
  productTotal,
  resultCount,
  basePath = '/catalogue',
  hidePrices = false,
  preserve = {},
}: {
  categories: CategoryOption[]
  categoryFilter: string
  budget: string
  budgetChips: BudgetOption[]
  search: string
  sort: string
  categoryCounts: Record<string, number>
  productTotal: number
  /** Products matching the current filters. */
  resultCount: number
  basePath?: string
  hidePrices?: boolean
  /** Other active filters (e.g. product range) carried through when these change. */
  preserve?: Record<string, string>
}) {
  const router = useRouter()
  const titleId = useId()
  const [open, setOpen] = useState(false)
  const [top, setTop] = useState(0)
  const bar = useRef<HTMLDivElement>(null)
  // Unstyled marker where the bar sits in the page, so a filter change can bring the visitor back to the first results.
  const anchor = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const sortOptions = hidePrices ? SORT_OPTIONS.filter((item) => !item.value.startsWith('price_')) : SORT_OPTIONS

  // Stick just under the site header, whatever its height on this screen.
  useEffect(() => {
    const header = document.querySelector('header')
    if (!header) return
    const update = () => setTop(header.getBoundingClientRect().height)
    update()
    const observer = new ResizeObserver(update)
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!open) return
    const opener = bar.current?.querySelector('button')
    closeBtn.current?.focus()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
      opener?.focus()
    }
  }, [open])

  const go = (overrides: { category?: string; budget?: string; sort?: string }) => {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(preserve)) if (value) params.set(key, value)
    if (search) params.set('q', search)
    const nextCategory = overrides.category !== undefined ? overrides.category : categoryFilter
    const nextBudget = overrides.budget !== undefined ? overrides.budget : budget
    const nextSort = overrides.sort !== undefined ? overrides.sort : sort
    if (nextCategory) params.set('category', nextCategory)
    if (nextBudget) params.set('budget', nextBudget)
    if (nextSort && nextSort !== 'name') params.set('sort', nextSort)
    const qs = params.toString()
    setOpen(false)
    router.push(`${basePath}${qs ? `?${qs}` : ''}`, { scroll: false })
    backToResults()
  }

  // After a change the list starts over, so a visitor far down the old list is taken to the top of the new one.
  const backToResults = () => {
    const node = anchor.current
    if (!node) return
    const y = node.getBoundingClientRect().top + window.scrollY - top
    if (window.scrollY > y) window.scrollTo({ top: y })
  }

  const activeCount = [categoryFilter, budget, sort && sort !== 'name' ? sort : ''].filter(Boolean).length
  const hasFilters = Boolean(search || categoryFilter || budget || (sort && sort !== 'name'))
  const sortLabel = sortOptions.find((item) => item.value === sort)?.label || 'Recommended'

  const chip = (active: boolean) =>
    cn(
      'inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-[13px] transition',
      active ? 'border-[var(--rg-ink)] bg-[var(--rg-ink)] text-white' : 'border-[var(--rg-line)] bg-white text-[var(--rg-ink)]',
    )

  return (
    <>
      <div ref={anchor} aria-hidden="true" className="lg:hidden" />
      <div
        ref={bar}
        style={{ top }}
        className="sticky z-30 -mx-4 mt-3 flex items-center justify-between gap-3 border-y border-[var(--rg-line)] bg-[var(--rg-paper)]/95 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
      >
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--rg-ink)] px-4 text-[13px] font-medium text-white"
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          Filter · Sort
          {activeCount ? <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--rg-gold-2)] px-1 text-[11px] font-semibold text-[var(--rg-ink)]">{activeCount}</span> : null}
        </button>
        <span className="min-w-0 truncate text-[12.5px] text-[var(--rg-muted)]">
          {resultCount} {resultCount === 1 ? 'gift' : 'gifts'} · {sortLabel}
        </span>
      </div>

      {open ? (
        <div className="fixed inset-0 z-[70] flex flex-col justify-end lg:hidden">
          <button type="button" aria-label="Close filters" tabIndex={-1} className="absolute inset-0 bg-[rgba(12,11,26,0.5)]" onClick={() => setOpen(false)} />
          <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="rg-fade-up relative flex max-h-[85vh] flex-col rounded-t-[22px] bg-[var(--rg-paper)] shadow-[0_-12px_40px_rgba(12,11,26,0.25)]">
            <div className="flex items-center justify-between border-b border-[var(--rg-line)] px-5 pb-3 pt-4">
              <h2 id={titleId} className="font-serif text-[22px] text-[var(--rg-ink)]">Filter &amp; sort</h2>
              <button ref={closeBtn} type="button" onClick={() => setOpen(false)} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-[var(--rg-ink)] ring-1 ring-[var(--rg-line)]">
                <X size={18} />
              </button>
            </div>

            <div className="overflow-y-auto overscroll-contain px-5 py-4">
              <fieldset>
                <legend className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">Sort by</legend>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {sortOptions.map((item) => (
                    <button key={item.value} type="button" aria-pressed={sort === item.value} onClick={() => go({ sort: item.value })} className={chip(sort === item.value)}>
                      {item.label}
                    </button>
                  ))}
                </div>
              </fieldset>

              {budgetChips.length ? (
                <fieldset className="mt-6">
                  <legend className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">Price per piece</legend>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {budgetChips.map((item) => (
                      <button key={item.id || 'any'} type="button" aria-pressed={budget === item.id} onClick={() => go({ budget: item.id })} className={chip(budget === item.id)}>
                        {item.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}

              <fieldset className="mt-6">
                <legend className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">Category</legend>
                <div className="mt-2 divide-y divide-[var(--rg-line)]">
                  {[{ id: '', name: 'All gifts', count: productTotal }, ...categories.map((c) => ({ ...c, count: categoryCounts[c.id] || 0 }))].map((item) => {
                    const active = categoryFilter === item.id
                    return (
                      <button key={item.id || 'all'} type="button" aria-pressed={active} onClick={() => go({ category: item.id })} className="flex min-h-12 w-full items-center justify-between gap-3 text-left text-[14.5px] text-[var(--rg-ink)]">
                        <span className={cn('min-w-0 truncate', active && 'font-semibold')}>{item.name}</span>
                        <span className="flex shrink-0 items-center gap-2 text-[12px] text-[var(--rg-muted)]">
                          {item.count}
                          {active ? <Check size={16} className="text-[var(--rg-gold-ink)]" aria-hidden="true" /> : null}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            </div>

            <div className="flex gap-2 border-t border-[var(--rg-line)] px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                disabled={!hasFilters}
                onClick={() => {
                  setOpen(false)
                  router.push(preserve.line ? `${basePath}?line=${encodeURIComponent(preserve.line)}` : basePath, { scroll: false })
                  backToResults()
                }}
                className="min-h-12 flex-1 rounded-full border border-[var(--rg-line)] bg-white text-[14px] font-medium text-[var(--rg-ink)] disabled:opacity-40"
              >
                Clear all
              </button>
              <button type="button" onClick={() => setOpen(false)} className="min-h-12 flex-1 rounded-full bg-[var(--rg-ink)] text-[14px] font-medium text-white">
                Show {resultCount} {resultCount === 1 ? 'gift' : 'gifts'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}
