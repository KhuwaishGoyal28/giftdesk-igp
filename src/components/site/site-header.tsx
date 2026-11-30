'use client'

import { useEffect, useMemo, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { BulkEnquiryButton } from '@/components/site/bulk-enquiry-button'
import { useRouter } from 'next/navigation'
import { ChevronDown, Menu, Search, Truck, User, X } from 'lucide-react'
import { PwaInstallButton } from '@/components/pwa/pwa-install-button'
import { GiftModeToggle } from '@/components/site/gift-mode-toggle'
import { WishlistHeaderLink } from '@/components/site/wishlist-header-link'
import { CartHeaderLink } from '@/components/site/cart-header-link'
import { useGiftMode } from '@/components/site/use-gift-mode'
import { catalogueBase, type GiftMode } from '@/lib/site/gift-mode'
import { CATALOGUE_COLLECTIONS, CATALOGUE_OCCASIONS, PERSONAL_OCCASIONS } from '@/lib/catalogue/collections'

function primaryNav(mode: GiftMode) {
  return [
    { href: '/about', label: 'About' },
    { href: catalogueBase(mode), label: 'Catalogue' },
    { href: '/collections', label: 'Collections' },
    { href: '/categories', label: 'Categories' },
    { href: '/collections', label: 'Occasions' },
  ]
}

type Suggestion = {
  id: string
  name: string
  category_name: string | null
  href: string
}

export function SiteHeader({
  workspaceHref,
  workspaceLabel,
  suggestions = [],
  categoryLinks = [],
  initialMode,
}: {
  workspaceHref?: string | null
  workspaceLabel?: string | null
  suggestions?: Suggestion[]
  categoryLinks?: { href: string; personalizedHref?: string; label: string }[]
  /** Gift mode already resolved server-side via getGiftMode(), so the first client render matches SSR. */
  initialMode: GiftMode
}) {
  const router = useRouter()
  const mode = useGiftMode(initialMode)
  const isPersonalized = mode === 'personalized'
  const PRIMARY_NAV = primaryNav(mode)
  const modeCategoryLinks = categoryLinks.map((item) => ({
    label: item.label,
    href: isPersonalized && item.personalizedHref ? item.personalizedHref : item.href,
  }))
  // Each gift mode has its own menu, like the reference store: a corporate buyer and a personal shopper see different routes.
  const collectionLinks = CATALOGUE_COLLECTIONS.slice(0, 10).map((c) => ({ label: c.title, href: `/collections/${c.slug}` }))
  const categoryMenu = [...modeCategoryLinks, { label: 'All categories', href: '/categories' }]
  const menu: { label: string; href: string; tag?: string; children?: { label: string; href: string }[] }[] = isPersonalized
    ? [
        { label: 'Festive Collection 2026', href: catalogueBase(mode), tag: 'NEW', children: PERSONAL_OCCASIONS.map((o) => ({ label: o.title, href: o.href })) },
        { label: 'Occasions', href: '/collections', children: PERSONAL_OCCASIONS.map((o) => ({ label: o.title, href: o.href })) },
        { label: 'Shop Gifts', href: catalogueBase(mode), children: categoryMenu },
        { label: 'Make Your Own Hamper', href: catalogueBase(mode) },
        { label: 'New Arrivals', href: `${catalogueBase(mode)}?sort=newest`, tag: 'NEW' },
        { label: 'All Gifts', href: catalogueBase(mode) },
      ]
    : [
        { label: 'Corporate Festive Gifts 2026', href: '/collections/festival-gifting', tag: 'NEW', children: collectionLinks },
        { label: 'Corporate Gifting', href: '/collections', children: CATALOGUE_OCCASIONS.map((o) => ({ label: o.title, href: o.href })) },
        { label: 'Promotional Gifts', href: catalogueBase(mode), children: categoryMenu },
        { label: 'New Arrivals', href: `${catalogueBase(mode)}?sort=newest`, tag: 'NEW' },
        { label: 'Bulk Enquiry', href: '/request-quote' },
        { label: 'About Us', href: '/about' },
      ]
  const [open, setOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [focused, setFocused] = useState(false)

  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return []
    return suggestions
      .filter(
        (item) =>
          item.name.toLowerCase().includes(needle) ||
          (item.category_name || '').toLowerCase().includes(needle),
      )
      .slice(0, 6)
  }, [query, suggestions])

  useEffect(() => {
    if (!open && !searchOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setSearchOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, searchOpen])

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [open])

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault()
    const next = query.trim()
    setFocused(false)
    setSearchOpen(false)
    setOpen(false)
    router.push(next ? `${catalogueBase(mode)}?q=${encodeURIComponent(next)}` : catalogueBase(mode))
  }

  return (
    <header className="sticky top-0 z-40 border-b border-[#E4D6BC] bg-[#FBF8F3]/95 shadow-[0_4px_18px_rgba(20,20,31,0.06)] backdrop-blur">
      {/* Announcement strip */}
      <div className="relative flex h-[39px] items-center justify-center bg-[#14141F] px-4 text-[12px] font-light tracking-[0.6px] text-white sm:text-[14px]">
        <span>{isPersonalized ? 'We do Bulk gifting too' : 'We do Bulk & Corporate Gifting too'}</span>
        {isPersonalized ? (
          <BulkEnquiryButton variant="link" label="Enquire Now" linkClassName="pl-1.5 text-[#D8B478] underline underline-offset-2" />
        ) : (
          <Link href="/request-quote" className="pl-1.5 text-[#D8B478] underline underline-offset-2">Enquire Now</Link>
        )}
        <Link href="/track-order" className="absolute right-12 top-1/2 hidden -translate-y-1/2 items-center gap-1.5 text-[10px] font-normal tracking-normal hover:underline lg:inline-flex">
          <Truck size={15} strokeWidth={1.5} className="text-[#D8B478]" /> Track your order
        </Link>
      </div>

      {/* Gift mode switch on phones */}
      <div className="px-4 pt-3 sm:px-6 lg:hidden">
        <GiftModeToggle mode={mode} />
      </div>

      {/* Desktop top row: mode switch | centred logo | search and icons */}
      <div className="hidden h-[91px] items-center px-[50px] lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div>
          <GiftModeToggle mode={mode} />
        </div>
        <Link href="/home" className="flex flex-col items-center px-4" aria-label="Robust Gifting home">
          <Image src="/logo.png" alt="Robust Gifting" width={600} height={600} className="h-[78px] w-[78px] drop-shadow-[0_4px_10px_rgba(20,20,31,0.25)]" priority />
        </Link>
        <div className="flex items-center justify-end gap-9">
          <form onSubmit={submitSearch} className="relative w-[241px]" role="search">
            <Search size={17} strokeWidth={1.5} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#B08A4E]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onFocus={() => setFocused(true)}
              onBlur={() => window.setTimeout(() => setFocused(false), 150)}
              placeholder="Search for gifts"
              aria-label="Search gifts"
              className="h-8 w-full rounded-md border-[0.8px] border-[#C9A66B] bg-white/70 pl-10 pr-3 text-[12px] tracking-[0.4px] text-[#14141F] outline-none placeholder:text-[#14141F]/60"
            />
            {focused && matches.length > 0 ? (
              <div className="absolute left-0 top-full z-50 mt-2 w-full overflow-hidden rounded-md border border-[#E6DCCD] bg-white shadow-lg">
                {matches.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    className="block px-4 py-2.5 text-sm text-[#14141F] hover:bg-[#F6F1E8]"
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    <span className="block font-medium">{item.name}</span>
                    {item.category_name ? (
                      <span className="mt-0.5 block text-[10px] uppercase tracking-[0.14em] text-[#5B5B66]">{item.category_name}</span>
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : null}
          </form>
          <WishlistHeaderLink variant="icon" />
          <Link href={workspaceHref || '/login'} aria-label={workspaceLabel || 'Account'} title={workspaceLabel || 'Account'} className="text-[#B08A4E] transition-colors hover:text-[#14141F]">
            <User size={21} strokeWidth={1.5} />
          </Link>
          <CartHeaderLink variant="icon" />
        </div>
      </div>

      {/* Desktop menu row: uppercase links, dropdowns built from our own collections, occasions and categories */}
      <nav className="relative hidden h-[46px] items-center justify-center lg:flex" aria-label="Main">
        {isPersonalized ? null : (
          <Link href="/catalogue" className="absolute right-12 top-1/2 -translate-y-1/2 rounded bg-[#B08A4E] px-3 py-1.5 text-[11px] font-medium text-white hover:bg-[#8E6B36]">
            Browse Catalogue
          </Link>
        )}
        <ul className="flex items-center gap-9 text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#14141F]">
          {menu.map((item) => (
            <li key={item.label} className="group relative">
              {item.tag ? (
                <span className="absolute -top-[22px] left-1/2 -translate-x-1/2 rounded-[3px] bg-[#C6A15B] px-2.5 py-1 text-[9px] font-semibold leading-[9px] tracking-[1px] text-white after:absolute after:left-1/2 after:top-full after:-translate-x-1/2 after:border-x-4 after:border-t-4 after:border-x-transparent after:border-t-[#C6A15B] after:content-['']">
                  {item.tag}
                </span>
              ) : null}
              <Link href={item.href} className="flex items-center gap-2 py-3 hover:text-[#B08A4E]">
                {item.label}
                {item.children ? <ChevronDown size={15} strokeWidth={1.2} className="transition-transform group-hover:rotate-180" /> : null}
              </Link>
              {item.children ? (
                <div className="invisible absolute left-1/2 top-full z-50 min-w-[230px] -translate-x-1/2 rounded-md border border-[#E6DCCD] bg-white py-2 opacity-0 shadow-lg transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                  {item.children.map((child) => (
                    <Link key={child.href + child.label} href={child.href} className="block px-5 py-2 text-[12px] font-normal normal-case tracking-normal text-[#14141F] hover:bg-[#F6F1E8] hover:text-[#B08A4E]">
                      {child.label}
                    </Link>
                  ))}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </nav>

      {/* Main nav / mobile bar */}
      <div className="border-b border-[#E6DCCD] bg-[#F6F1E8] lg:border-b-0">
        <div className="mx-auto flex h-16 lg:hidden max-w-7xl items-center justify-between gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
          <Link href="/home" className="flex items-center">
            <Image src="/logo.png" alt="Robust Gifting" width={600} height={600} className="h-12 w-12 sm:h-16 sm:w-16" priority />
          </Link>

          <nav className="hidden items-center gap-5 text-[13px] text-[#14141F] lg:flex xl:gap-7">
            {PRIMARY_NAV.map((item) => (
              <Link key={item.href} href={item.href} className="hover:text-[#B08A4E]">
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-2 lg:hidden">
            <PwaInstallButton />
            <button
              type="button"
              aria-label="Search catalogue"
              className="flex h-11 w-11 items-center justify-center text-[#B08A4E]"
              onClick={() => {
                setSearchOpen(true)
                setOpen(false)
              }}
            >
              <Search size={20} />
            </button>
            <Link
              href="/login"
              className="rounded-sm bg-[#B08A4E] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-white"
            >
              Sign in
            </Link>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center text-[#B08A4E]"
              aria-label={open ? 'Close menu' : 'Open menu'}
              aria-expanded={open}
              onClick={() => {
                setOpen((value) => !value)
                setSearchOpen(false)
              }}
            >
              {open ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>
        </div>

        {/* Mobile search panel */}
        {searchOpen ? (
          <div className="border-t border-[#E6DCCD] bg-white px-4 py-3 lg:hidden">
            <form onSubmit={submitSearch} className="flex items-center gap-2">
              <Search size={18} className="shrink-0 text-[#5B5B66]" />
              <input
                autoFocus
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search gifts, categories, SKUs"
                className="w-full bg-transparent py-2 text-base text-[#14141F] outline-none placeholder:text-[#7A8A78]"
              />
              <button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)} className="p-2">
                <X size={18} className="text-[#5B5B66]" />
              </button>
            </form>
            {matches.length > 0 ? (
              <div className="mt-2 max-h-56 overflow-y-auto border-t border-[#E6DCCD]">
                {matches.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setSearchOpen(false)}
                    className="block py-3 text-sm text-[#14141F]"
                  >
                    <span className="block font-medium">{item.name}</span>
                    {item.category_name ? (
                      <span className="mt-0.5 block text-[10px] uppercase tracking-[0.14em] text-[#5B5B66]">
                        {item.category_name}
                      </span>
                    ) : null}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Mobile drawer */}
        {open ? (
          <div className="fixed inset-x-0 bottom-0 top-14 z-50 overflow-y-auto border-t border-[#E6DCCD] bg-white px-4 py-6 sm:top-16 lg:hidden">
            <nav className="mx-auto flex max-w-7xl flex-col gap-1">
              {PRIMARY_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="border-b border-[#EEE6D8] py-3.5 text-base text-[#14141F]"
                >
                  {item.label}
                </Link>
              ))}
              <p className="pb-2 pt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7A8A78]">
                Categories
              </p>
              {modeCategoryLinks.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="border-b border-[#EEE6D8] py-3.5 text-base text-[#5B5B66]"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/wishlist"
                onClick={() => setOpen(false)}
                className="border-b border-[#EEE6D8] py-3.5 text-base text-[#14141F]"
              >
                Wishlist
              </Link>
              {isPersonalized ? (
                <Link
                  href="/cart"
                  onClick={() => setOpen(false)}
                  className="border-b border-[#EEE6D8] py-3.5 text-base text-[#14141F]"
                >
                  Cart
                </Link>
              ) : null}
              {isPersonalized ? null : (
                <Link
                  href="/request-quote"
                  onClick={() => setOpen(false)}
                  className="mt-6 inline-flex items-center justify-center bg-[#B08A4E] px-5 py-3.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white"
                >
                  Request a Quote
                </Link>
              )}
              {workspaceHref && workspaceLabel ? (
                <Link
                  href={workspaceHref}
                  onClick={() => setOpen(false)}
                  className="mt-3 py-3 text-center text-sm text-[#5B5B66]"
                >
                  {workspaceLabel}
                </Link>
              ) : (
                <Link href="/login" onClick={() => setOpen(false)} className="mt-3 py-3 text-center text-sm text-[#5B5B66]">
                  Account / Team login
                </Link>
              )}
            </nav>
          </div>
        ) : null}
      </div>
    </header>
  )
}
