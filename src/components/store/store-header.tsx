'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Briefcase, ChevronDown, ChevronRight, Heart, Menu, Search, Truck, User, X } from 'lucide-react'
import { WishlistHeaderLink } from '@/components/site/wishlist-header-link'
import { CartHeaderLink } from '@/components/site/cart-header-link'
import { BulkEnquiryButton } from '@/components/site/bulk-enquiry-button'
import { PwaInstallButton } from '@/components/pwa/pwa-install-button'
import { useGiftMode, writeGiftModeCookie } from '@/components/site/use-gift-mode'
import { catalogueBase, catalogueHref, equivalentPath, type GiftMode } from '@/lib/site/gift-mode'
import { BUDGET_BANDS, CATALOGUE_OCCASIONS, PERSONAL_OCCASIONS } from '@/lib/catalogue/collections'
import { cn } from '@/lib/utils'
import { ProductImage } from '@/components/ui/product-image'
import { resetCorporatePrompt } from '@/components/store/corporate-price-prompt'
import { getSearchSuggestions } from '@/app/search-suggestions-action'

export type HeaderSuggestion = { id: string; name: string; category_name: string | null; line: string | null; image_url: string | null; href: string }
export type HeaderLine = { key: string; label: string; count: number; group: 'sets' | 'everyday' }
export type HeaderCategory = { id: string; name: string; image: string | null; subs: { key: string; label: string; image: string | null }[] }

type MenuItem = { label: string; href: string; tree?: boolean; promo?: { eyebrow: string; title: string; text: string; cta: string }; columns?: { title: string; links: { label: string; href: string; note?: string }[] }[] }

/** Personal / Corporate switch. Keeps you on the same kind of page when you change mode. */
function ModeSwitch({ mode, compact = false }: { mode: GiftMode; compact?: boolean }) {
  const router = useRouter()
  const pathname = usePathname() || '/'
  const go = (target: GiftMode) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    if (target === mode) return
    if (target === 'corporate') resetCorporatePrompt()
    writeGiftModeCookie(target)
    const next = equivalentPath(target, pathname, window.location.search)
    if (next === `${pathname}${window.location.search}`) router.refresh()
    else router.push(next)
  }
  const pill = cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium transition-colors', compact ? 'px-3 py-1.5 text-[12px]' : 'px-4 py-2 text-[13px]')
  return (
    <div className="inline-flex rounded-full bg-[var(--rg-sand)] p-1" role="group" aria-label="Shop for">
      <Link href={equivalentPath('personalized', pathname)} onClick={go('personalized')} aria-current={mode === 'personalized' ? 'true' : undefined} className={cn(pill, mode === 'personalized' ? 'bg-white text-[var(--rg-ink)] shadow-sm' : 'text-[var(--rg-muted)] hover:text-[var(--rg-ink)]')}>
        <Heart size={14} /> Personal
      </Link>
      <Link href={equivalentPath('corporate', pathname)} onClick={go('corporate')} aria-current={mode === 'corporate' ? 'true' : undefined} className={cn(pill, mode === 'corporate' ? 'bg-[var(--rg-ink)] text-white shadow-sm' : 'text-[var(--rg-muted)] hover:text-[var(--rg-ink)]')}>
        <Briefcase size={14} /> Corporate
      </Link>
    </div>
  )
}

export function StoreHeader({
  workspaceHref,
  workspaceLabel,
  categories = [],
  initialMode,
}: {
  workspaceHref?: string | null
  workspaceLabel?: string | null
  /** Kept for callers that still pass it; the navbar now uses the category tree. */
  lines?: HeaderLine[]
  categories?: HeaderCategory[]
  initialMode: GiftMode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const mode = useGiftMode(initialMode)
  const personal = mode === 'personalized'
  const [drawer, setDrawer] = useState(false)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)
  const [active, setActive] = useState(-1)
  const [mobileSearch, setMobileSearch] = useState(false)
  const searchBox = useRef<HTMLInputElement>(null)
  // Suggestions are fetched the first time the search box is used (per mode), not sent with every page.
  const [suggestions, setSuggestions] = useState<HeaderSuggestion[]>([])
  const loadedFor = useRef<GiftMode | null>(null)
  const loadSuggestions = () => {
    if (loadedFor.current === mode) return
    const forMode = mode
    loadedFor.current = forMode
    getSearchSuggestions(forMode)
      .then((list) => {
        if (loadedFor.current === forMode) setSuggestions(list)
      })
      .catch(() => {
        if (loadedFor.current === forMode) loadedFor.current = null
      })
  }
  // Mega menus are driven by state: open on hover (after a short intent delay) or by the chevron button,
  // closed on click, Escape, pointer leave and every navigation. Nothing stays open by itself after a page change.
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const timer = useRef<number | null>(null)
  const clearTimer = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
  }
  const openSoon = (label: string) => {
    clearTimer()
    timer.current = window.setTimeout(() => setOpenMenu(label), openMenu ? 0 : 120)
  }
  const closeSoon = () => {
    clearTimer()
    timer.current = window.setTimeout(() => setOpenMenu(null), 160)
  }
  const closeMenu = () => {
    clearTimer()
    setOpenMenu(null)
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }
  // Hover opens a menu a moment before a click lands; a click within that moment keeps it open instead of closing it.
  const openedAt = useRef(0)
  const toggleMenu = (label: string, at: number) => {
    clearTimer()
    if (openMenu === label && at - openedAt.current > 450) setOpenMenu(null)
    else setOpenMenu(label)
  }
  useEffect(() => {
    if (openMenu) openedAt.current = performance.now()
  }, [openMenu])
  useEffect(() => {
    if (!openMenu) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenMenu(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openMenu])
  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current)
  }, [])

  const occasions = (personal ? PERSONAL_OCCASIONS : CATALOGUE_OCCASIONS).map((o) => ({ label: o.title, href: o.href }))
  const categoriesItem: MenuItem = { label: 'Categories', href: catalogueBase(mode), tree: true }
  // The category under the pointer in the Categories menu (its sub-categories show beside it).
  const [activeCat, setActiveCat] = useState<string | null>(null)
  const shownCat = categories.find((c) => c.id === activeCat) || categories[0]

  const menu: MenuItem[] = personal
    ? [
        categoriesItem,
        { label: 'Occasions', href: '/collections', promo: { eyebrow: 'Occasions', title: 'A gift for every moment', text: 'Birthdays, anniversaries, thank-yous and more.', cta: 'See all occasions' }, columns: [{ title: 'Occasions', links: occasions }] },
        { label: 'By Budget', href: catalogueBase(mode), promo: { eyebrow: 'By budget', title: 'Gifts at every price', text: 'Pick a price range and see what fits.', cta: 'Browse all gifts' }, columns: [{ title: 'Price per piece', links: BUDGET_BANDS.map((b) => ({ label: b.label, href: catalogueHref(mode, { budget: b.id }) })) }] },
        { label: 'New Arrivals', href: catalogueHref(mode, { sort: 'newest' }) },
        { label: 'All Gifts', href: catalogueBase(mode) },
      ]
    : [
        categoriesItem,
        { label: 'Programmes', href: '/collections', promo: { eyebrow: 'Programmes', title: 'Gifting for every programme', text: 'Onboarding, client appreciation, events and festivals.', cta: 'See all programmes' }, columns: [{ title: 'Programmes', links: occasions }] },
        { label: 'New Arrivals', href: catalogueHref(mode, { sort: 'newest' }) },
        { label: 'Request a Quote', href: '/request-quote' },
        { label: 'About', href: '/about' },
      ]

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return []
    return suggestions
      .filter((s) => s.name.toLowerCase().includes(needle) || (s.category_name || '').toLowerCase().includes(needle) || (s.line || '').toLowerCase().includes(needle))
      .slice(0, 7)
  }, [query, suggestions])

  // Close the drawer and mobile search after navigation (adjusted during render, not in an effect).
  const [seenPath, setSeenPath] = useState(pathname)
  if (seenPath !== pathname) {
    setSeenPath(pathname)
    setDrawer(false)
    setMobileSearch(false)
    setFocused(false)
    setOpenMenu(null)
  }
  useEffect(() => {
    if (!drawer) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [drawer])

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (active >= 0 && matches[active]) {
      router.push(matches[active].href)
    } else {
      const q = query.trim()
      router.push(q ? catalogueHref(mode, { q }) : catalogueBase(mode))
    }
    setFocused(false)
    setMobileSearch(false)
    searchBox.current?.blur()
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!matches.length) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => (a + 1) % matches.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => (a <= 0 ? matches.length - 1 : a - 1))
    } else if (e.key === 'Escape') {
      setFocused(false)
    }
  }

  const searchForm = (autoFocus = false) => (
    <form onSubmit={submit} role="search" className="relative w-full">
      <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--rg-muted)]" />
      <input
        ref={searchBox}
        value={query}
        autoFocus={autoFocus}
        onChange={(e) => {
          setQuery(e.target.value)
          setActive(-1)
          loadSuggestions()
        }}
        onFocus={() => {
          setFocused(true)
          loadSuggestions()
        }}
        onBlur={() => window.setTimeout(() => setFocused(false), 150)}
        onKeyDown={onKeyDown}
        placeholder={personal ? 'Search gifts, sets, diaries, bottles…' : 'Search products, sets, codes…'}
        aria-label="Search gifts"
        role="combobox"
        aria-expanded={focused && matches.length > 0}
        aria-controls="rg-search-list"
        aria-activedescendant={active >= 0 ? `rg-s-${active}` : undefined}
        className="h-11 w-full rounded-full border border-transparent bg-[var(--rg-sand)] pl-11 pr-24 text-[14px] text-[var(--rg-ink)] outline-none transition placeholder:text-[var(--rg-muted)] focus:border-[var(--rg-gold-2)] focus:bg-white"
      />
      <button type="submit" className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[var(--rg-ink)] px-4 py-2 text-[12px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
        Search
      </button>
      {focused && matches.length > 0 ? (
        <ul id="rg-search-list" role="listbox" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-[var(--rg-line)] bg-white py-1.5 shadow-[0_24px_50px_-20px_rgba(22,21,43,0.4)]">
          {matches.map((item, i) => (
            <li key={item.id} id={`rg-s-${i}`} role="option" aria-selected={i === active}>
              <Link href={item.href} onMouseDown={(e) => e.preventDefault()} onClick={() => setFocused(false)} className={cn('flex items-center gap-3 px-3 py-2', i === active ? 'bg-[var(--rg-sand)]' : 'hover:bg-[var(--rg-sand)]')}>
                <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[var(--rg-sand)]">
                  {item.image_url ? <Image src={item.image_url} alt="" fill sizes="40px" className="object-cover" /> : null}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[14px] text-[var(--rg-ink)]">{item.name}</span>
                  <span className="block truncate text-[11px] text-[var(--rg-muted)]">{item.line || item.category_name}</span>
                </span>
              </Link>
            </li>
          ))}
          <li>
            <button type="submit" className="w-full border-t border-[var(--rg-line)] px-4 py-2.5 text-left text-[13px] font-medium text-[var(--rg-gold-ink)] hover:bg-[var(--rg-sand)]">
              See all results for “{query.trim()}”
            </button>
          </li>
        </ul>
      ) : null}
    </form>
  )

  return (
    <header className="sticky top-0 z-40 bg-white/95 shadow-[0_1px_0_var(--rg-line)] backdrop-blur supports-[backdrop-filter]:bg-white/85">
      {/* Utility strip: phones and tablets only. On desktop its message sits in the menu row below. */}
      <div className="bg-[var(--rg-ink)] text-white lg:hidden">
        <div className="mx-auto flex h-8 max-w-[1320px] items-center justify-between gap-4 px-4 text-[12px] sm:px-6 lg:px-10">
          <p className="truncate text-white/80">
            {personal ? 'Gifting for a team?' : 'Bulk & corporate orders, branded with your logo.'}{' '}
            {personal ? (
              <BulkEnquiryButton variant="link" label="Bulk enquiry →" linkClassName="font-medium text-[var(--rg-gold-2)] hover:underline" />
            ) : (
              <Link href="/request-quote" className="font-medium text-[var(--rg-gold-2)] hover:underline">Get a quote →</Link>
            )}
          </p>
          <div className="hidden shrink-0 items-center gap-5 text-white/75 sm:flex">
            <Link href="/track-order" className="inline-flex items-center gap-1.5 hover:text-white"><Truck size={14} /> Track order</Link>
            <Link href="/about" className="hover:text-white">About</Link>
          </div>
        </div>
      </div>

      {/* Main bar */}
      <div className="mx-auto flex h-[60px] max-w-[1320px] items-center gap-3 px-4 sm:gap-5 sm:px-6 lg:h-[64px] lg:px-10">
        <button type="button" onClick={() => setDrawer(true)} aria-label="Open menu" className="-ml-1 flex h-10 w-10 items-center justify-center rounded-full text-[var(--rg-ink)] hover:bg-[var(--rg-sand)] lg:hidden">
          <Menu size={21} />
        </button>
        <Link href={personal ? '/personalized' : '/home'} className="flex shrink-0 items-center gap-2.5" aria-label="Robust Gifting home">
          <Image src="/logo.png" alt="Robust Gifting logo" width={80} height={80} priority className="h-9 w-9 rounded-full lg:h-10 lg:w-10" />
          <span className="block leading-none">
            <span className="block font-serif text-[18px] tracking-[0.02em] text-[var(--rg-ink)] sm:text-[19px] lg:text-[21px]">Robust</span>
            <span className="mt-0.5 hidden text-[9.5px] font-medium uppercase tracking-[0.42em] text-[var(--rg-gold-ink)] sm:block">Gifting</span>
          </span>
        </Link>
        <div className="hidden lg:block">
          <ModeSwitch mode={mode} />
        </div>
        <div className="hidden min-w-0 flex-1 md:block">{searchForm()}</div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2 md:ml-0">
          <button type="button" onClick={() => setMobileSearch((v) => !v)} aria-label="Search" className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--rg-ink)] hover:bg-[var(--rg-sand)] md:hidden">
            <Search size={20} />
          </button>
          <span className="hidden md:inline-flex"><PwaInstallButton /></span>
          <span className="flex h-10 w-10 items-center justify-center"><WishlistHeaderLink variant="icon" /></span>
          {personal ? <span className="flex h-10 w-10 items-center justify-center"><CartHeaderLink variant="icon" /></span> : null}
          <Link href={workspaceHref || '/login'} aria-label={workspaceLabel || 'Sign in'} className="flex h-10 items-center gap-2 rounded-full px-2.5 text-[13px] font-medium text-[var(--rg-ink)] hover:bg-[var(--rg-sand)] md:border md:border-[var(--rg-line)] md:px-4">
            <User size={18} />
            <span className="hidden md:inline">{workspaceLabel || 'Sign in'}</span>
          </Link>
        </div>
      </div>

      {mobileSearch ? <div className="border-t border-[var(--rg-line)] px-4 py-3 md:hidden">{searchForm(true)}</div> : null}

      {/* Mode switch on tablets/phones */}
      <div className="flex justify-center border-t border-[var(--rg-line)] py-1.5 lg:hidden">
        <ModeSwitch mode={mode} compact />
      </div>

      {/* Menu row with mega dropdowns */}
      <nav aria-label="Main" className="hidden border-t border-[var(--rg-line)] lg:block">
        <ul className="mx-auto flex h-12 max-w-[1320px] items-center gap-1 px-10 text-[13.5px]" onMouseLeave={closeSoon}>
          {menu.map((item) => {
            const open = openMenu === item.label
            const panelId = `rg-menu-${item.label.toLowerCase().replace(/[^a-z]+/g, '-')}`
            return (
              <li key={item.label} className="relative" onMouseEnter={() => (item.columns || item.tree ? openSoon(item.label) : closeSoon())}>
                <div className="flex items-center">
                  <Link
                    href={item.href}
                    onClick={closeMenu}
                    className={cn('relative flex h-12 items-center px-3.5 font-medium transition-colors', open ? 'text-[var(--rg-gold-ink)]' : 'text-[var(--rg-ink)] hover:text-[var(--rg-gold-ink)]')}
                  >
                    {item.label}
                    <span aria-hidden="true" className={cn('absolute inset-x-3.5 bottom-0 h-[2px] origin-left rounded-full bg-[var(--rg-gold)] transition-transform duration-300', open ? 'scale-x-100' : 'scale-x-0')} />
                  </Link>
                  {item.columns || item.tree ? (
                    <button
                      type="button"
                      aria-label={`${item.label} menu`}
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={(e) => toggleMenu(item.label, e.timeStamp)}
                      className="-ml-3 mr-1 flex h-8 w-6 items-center justify-center rounded-full text-[var(--rg-muted)]"
                    >
                      <ChevronDown size={14} className={cn('transition-transform duration-200', open ? 'rotate-180 text-[var(--rg-gold-ink)]' : '')} />
                    </button>
                  ) : null}
                </div>
                {item.tree && open && shownCat ? (
                  <div id={panelId} className="absolute left-0 top-full z-50 pt-2" onMouseEnter={clearTimer}>
                    <div className="rg-menu-in flex overflow-hidden rounded-[22px] border border-[var(--rg-line)] bg-white shadow-[0_30px_70px_-28px_rgba(22,21,43,0.45)]">
                      {/* Level 1: categories */}
                      <ul className="w-[270px] shrink-0 space-y-0.5 bg-[var(--rg-paper)] p-3" role="list">
                        <li className="px-3 pb-2 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[var(--rg-gold-ink)]">Shop by category</li>
                        {categories.map((cat) => {
                          const on = cat.id === shownCat.id
                          return (
                            <li key={cat.id}>
                              <Link
                                href={catalogueHref(mode, { category: cat.id })}
                                onClick={closeMenu}
                                onMouseEnter={() => setActiveCat(cat.id)}
                                onFocus={() => setActiveCat(cat.id)}
                                className={cn('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13.5px] transition-colors', on ? 'bg-white font-semibold text-[var(--rg-ink)] shadow-[0_6px_18px_-12px_rgba(22,21,43,0.4)]' : 'text-[var(--rg-ink)]/80 hover:text-[var(--rg-ink)]')}
                              >
                                <span aria-hidden="true" className={cn('absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-[var(--rg-gold)] transition-opacity', on ? 'opacity-100' : 'opacity-0')} />
                                <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-[var(--rg-sand)]">
                                  {cat.image ? <ProductImage thumb src={cat.image} alt="" size="sm" fit="cover" sizes="32px" className="absolute inset-0 h-full w-full" /> : null}
                                </span>
                                <span className="flex-1 truncate">{cat.name}</span>
                                <ChevronRight size={14} className={cn('shrink-0 transition', on ? 'text-[var(--rg-gold-ink)]' : 'text-[var(--rg-muted)] opacity-50')} />
                              </Link>
                            </li>
                          )
                        })}
                      </ul>
                      {/* Level 2: everything listed under the category in focus */}
                      <div key={shownCat.id} className="rg-menu-in w-[500px] p-6">
                        <div className="flex items-end justify-between gap-4 border-b border-[var(--rg-line)] pb-4">
                          <div>
                            <p className="text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[var(--rg-gold-ink)]">Category</p>
                            <p className="mt-1 font-serif text-[24px] leading-tight text-[var(--rg-ink)]">{shownCat.name}</p>
                          </div>
                          <Link href={catalogueHref(mode, { category: shownCat.id })} onClick={closeMenu} className="group/a inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--rg-ink)] px-4 py-2 text-[12px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
                            Shop all <ArrowRight size={13} className="transition-transform group-hover/a:translate-x-0.5" />
                          </Link>
                        </div>
                        {shownCat.subs.length ? (
                          <ul className="mt-4 grid grid-cols-2 gap-2">
                            {shownCat.subs.map((sub) => (
                              <li key={sub.key}>
                                <Link href={catalogueHref(mode, { line: sub.key })} onClick={closeMenu} className="group/s flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-[var(--rg-sand)]">
                                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[var(--rg-sand)] ring-1 ring-[var(--rg-line)]">
                                    {sub.image ? <ProductImage thumb src={sub.image} alt="" size="sm" fit="cover" sizes="56px" className="absolute inset-0 h-full w-full" imgClassName="transition-transform duration-500 group-hover/s:scale-110" /> : null}
                                  </span>
                                  <span className="min-w-0 flex-1 text-[13.5px] font-medium leading-snug text-[var(--rg-ink)]">{sub.label}</span>
                                  <ArrowRight size={13} className="shrink-0 -translate-x-1 text-[var(--rg-gold-ink)] opacity-0 transition group-hover/s:translate-x-0 group-hover/s:opacity-100" />
                                </Link>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-4 text-[13px] text-[var(--rg-muted)]">See every gift in this category.</p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : null}
                {item.columns && open ? (
                  <div id={panelId} className="absolute left-0 top-full z-50 pt-2" onMouseEnter={clearTimer}>
                    <div className="rg-menu-in flex overflow-hidden rounded-[22px] border border-[var(--rg-line)] bg-white shadow-[0_30px_70px_-28px_rgba(22,21,43,0.45)]">
                      <div className="flex gap-8 p-6">
                        {item.columns.map((col) => (
                          <div key={col.title} className={col.links.length > 6 ? 'w-[400px]' : 'w-[250px]'}>
                            <p className="mb-3 flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.24em] text-[var(--rg-gold-ink)]">
                              <span aria-hidden="true" className="h-px w-5 bg-current" /> {col.title}
                            </p>
                            <ul className={cn('grid gap-x-2', col.links.length > 6 ? 'grid-cols-2' : 'grid-cols-1')}>
                              {col.links.map((link, i) => (
                                <li key={link.href + link.label}>
                                  <Link
                                    href={link.href}
                                    onClick={closeMenu}
                                    className={cn('group/l flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-[13.5px] text-[var(--rg-ink)] transition-colors hover:bg-[var(--rg-sand)]', i === 0 && link.label.startsWith('All') ? 'font-semibold' : '')}
                                  >
                                    <span className="truncate">{link.label}</span>
                                    <ArrowRight size={13} className="shrink-0 -translate-x-1 text-[var(--rg-gold-ink)] opacity-0 transition group-hover/l:translate-x-0 group-hover/l:opacity-100" />
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                      {item.promo ? (
                        <Link href={item.href} onClick={closeMenu} className="group/p relative flex w-[240px] shrink-0 flex-col overflow-hidden bg-[var(--rg-ink)] p-6 text-white">
                          <span aria-hidden="true" className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-[radial-gradient(circle,rgba(221,186,116,0.35),transparent_70%)] transition-transform duration-700 group-hover/p:scale-125" />
                          <span aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-[16px] border border-[var(--rg-gold-2)]/25" />
                          <Image src="/logo.png" alt="Robust Gifting logo" width={80} height={80} className="relative h-10 w-10 rounded-full ring-1 ring-[var(--rg-gold-2)]/50" />
                          <span className="relative mt-auto pt-10 text-[10px] font-semibold uppercase tracking-[0.26em] text-[var(--rg-gold-2)]">{item.promo.eyebrow}</span>
                          <span className="relative mt-2 font-serif text-[22px] leading-[1.15]">{item.promo.title}</span>
                          <span className="relative mt-2 text-[12.5px] leading-relaxed text-white/65">{item.promo.text}</span>
                          <span className="relative mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--rg-gold-2)]">
                            {item.promo.cta} <ArrowRight size={13} className="transition-transform group-hover/p:translate-x-1" />
                          </span>
                        </Link>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </li>
            )
          })}
          {/* Merged from the old top strip: the bulk/quote prompt, Track order and (personal) About. */}
          <li className="ml-auto flex items-center gap-1 text-[13px]" onMouseEnter={closeSoon}>
            {personal ? (
              <BulkEnquiryButton variant="link" label="Bulk enquiry →" linkClassName="rounded-full px-3 py-2 font-medium text-[var(--rg-gold-ink)] hover:text-[var(--rg-ink)]" />
            ) : null}
            <Link href="/track-order" className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[var(--rg-muted)] hover:text-[var(--rg-ink)]">
              <Truck size={15} aria-hidden="true" /> Track order
            </Link>
            {personal ? (
              <Link href="/about" className="rounded-full px-3 py-2 text-[var(--rg-muted)] hover:text-[var(--rg-ink)]">About</Link>
            ) : null}
          </li>
        </ul>
      </nav>

      {/* Drawer */}
      {drawer ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-[rgba(12,11,26,0.5)]" onClick={() => setDrawer(false)} />
          <div className="rg-fade-up absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col overflow-y-auto bg-[var(--rg-paper)]">
            <div className="flex items-center justify-between border-b border-[var(--rg-line)] px-5 py-4">
              <span className="font-serif text-[20px] text-[var(--rg-ink)]">Menu</span>
              <button type="button" onClick={() => setDrawer(false)} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-[var(--rg-sand)]">
                <X size={20} />
              </button>
            </div>
            <div className="space-y-6 px-5 py-5">
              {menu.map((item) => (
                <div key={item.label}>
                  <Link href={item.href} className="block text-[16px] font-medium text-[var(--rg-ink)]">{item.label}</Link>
                  {item.tree ? (
                    <div className="mt-2 space-y-3">
                      {categories.map((cat) => (
                        <div key={cat.id}>
                          <Link href={catalogueHref(mode, { category: cat.id })} className="block py-1 text-[14px] font-medium text-[var(--rg-ink)]">{cat.name}</Link>
                          {cat.subs.length ? (
                            <div className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 border-l border-[var(--rg-line)] pl-3">
                              {cat.subs.map((sub) => (
                                <Link key={sub.key} href={catalogueHref(mode, { line: sub.key })} className="truncate py-0.5 text-[13px] text-[var(--rg-muted)]">{sub.label}</Link>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {item.columns?.map((col) => (
                    <div key={col.title} className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1">
                      {col.links.map((link) => (
                        <Link key={link.href + link.label} href={link.href} className="truncate py-1 text-[13.5px] text-[var(--rg-muted)]">
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
              <div className="space-y-1 border-t border-[var(--rg-line)] pt-5 text-[14px]">
                <Link href="/track-order" className="block py-1.5 text-[var(--rg-ink)]">Track your order</Link>
                <Link href="/wishlist" className="block py-1.5 text-[var(--rg-ink)]">Wishlist</Link>
                {personal ? <Link href="/cart" className="block py-1.5 text-[var(--rg-ink)]">Cart</Link> : null}
                <Link href={workspaceHref || '/login'} className="block py-1.5 text-[var(--rg-ink)]">{workspaceLabel || 'Sign in / Create account'}</Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  )
}
