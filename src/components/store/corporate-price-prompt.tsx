'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Clock, Lock, X } from 'lucide-react'

export const CORPORATE_PROMPT_KEY = 'rg-corporate-price-prompt'
const PROMPT_DELAY_MS = 1500

/** Forget a dismissal, so the prompt shows again the next time the visitor enters corporate gifting. */
export function resetCorporatePrompt() {
  try {
    window.sessionStorage.removeItem(CORPORATE_PROMPT_KEY)
  } catch {
    // Storage is optional.
  }
}

/**
 * Pop-up shown to a visitor without corporate prices in corporate gifting: about 1.5 seconds after the page opens, or on their first click on a
 * price link (any element marked data-price-gate), whichever comes first. Once dismissed it stays away for the
 * browser session, until they switch back to Personal and return. Sign-in brings them back to the page they were on,
 * where their company's prices are then shown.
 */
export function CorporatePricePrompt({ reason }: { reason: 'anonymous' | 'pending' }) {
  const pathname = usePathname() || '/home'
  const [open, setOpen] = useState(false)
  const closeBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let seen = false
    try {
      seen = window.sessionStorage.getItem(CORPORATE_PROMPT_KEY) === 'dismissed'
    } catch {
      // Without storage, show it once per page load.
    }
    if (seen) return
    // Shortly after the page opens (1.5 s, so the page is seen first), or straight away on the first click on a price/sign-in-for-price link.
    // Never on top of another dialog (bulk enquiry, menu drawer, filters): wait until it is closed.
    let timer = 0
    const openWhenFree = () => {
      if (document.querySelector('[aria-modal="true"]')) timer = window.setTimeout(openWhenFree, 3000)
      else setOpen(true)
    }
    timer = window.setTimeout(openWhenFree, PROMPT_DELAY_MS)
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest('[data-price-gate]') : null
      if (!target || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return
      event.preventDefault()
      window.clearTimeout(timer)
      document.removeEventListener('click', onClick, true)
      setOpen(true)
    }
    document.addEventListener('click', onClick, true)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('click', onClick, true)
    }
  }, [])

  useEffect(() => {
    if (!open) return
    closeBtn.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismiss()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  // Chosen sign in / create account: don't ask again in this session if they come back without finishing.
  function remember() {
    try {
      window.sessionStorage.setItem(CORPORATE_PROMPT_KEY, 'dismissed')
    } catch {
      // Storage is optional.
    }
  }

  function dismiss() {
    setOpen(false)
    remember()
  }

  if (!open) return null
  // Return to this corporate page after sign-in (the portal and CRM are not storefront pages).
  const search = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '')
  search.delete('giffter_tab') // per-tab session marker, not part of the page
  const qs = search.toString()
  const back = /^\/(home|catalogue|collections|categories)(\/|$)/.test(pathname) ? `${pathname}${qs ? `?${qs}` : ''}` : '/home'
  const loginHref = `/login?corporate=1&next=${encodeURIComponent(back)}`
  const pending = reason === 'pending'

  return (
    <div role="dialog" aria-modal="true" aria-labelledby="rg-corp-title" className="fixed inset-0 z-[85] flex items-end justify-center bg-[rgba(12,11,26,0.6)] p-0 sm:items-center sm:p-4" onClick={dismiss}>
      {/* Scrolls inside itself on short screens (landscape phones, small laptops) so every button stays reachable. */}
      <div className="rg-fade-up relative max-h-[92dvh] w-full max-w-[460px] overflow-y-auto overscroll-contain rounded-t-[26px] bg-[var(--rg-paper)] pb-[env(safe-area-inset-bottom)] shadow-[0_40px_80px_-30px_rgba(12,11,26,0.7)] sm:max-h-[calc(100dvh-2rem)] sm:rounded-[26px] sm:pb-0" onClick={(e) => e.stopPropagation()}>
        <div className="relative bg-[var(--rg-ink)] px-6 pb-6 pt-7 text-white sm:px-7 sm:pb-7 sm:pt-8">
          <button ref={closeBtn} type="button" onClick={dismiss} aria-label="Close" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white">
            <X size={18} />
          </button>
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="Robust Gifting logo" width={96} height={96} className="h-12 w-12 rounded-full" />
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--rg-gold-2)]/15 text-[var(--rg-gold-2)]">
              {pending ? <Clock size={17} /> : <Lock size={17} />}
            </span>
          </div>
          <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-2)]">Corporate gifting</p>
          <h2 id="rg-corp-title" className="mt-1.5 pr-8 font-serif text-[26px] leading-[1.12] sm:text-[28px]">
            {pending ? (
              <>Your account is <span className="rg-foil italic">almost ready</span></>
            ) : (
              <>Sign in to see <span className="rg-foil italic">your prices</span></>
            )}
          </h2>
          <p className="mt-3 text-[14px] leading-relaxed text-white/70">
            {pending
              ? 'Prices appear once our team links your account to your company. You can browse every gift in the meantime.'
              : 'Corporate prices are shown after you sign in with your work email. Browse everything freely until then.'}
          </p>
        </div>

        <div className="px-6 py-5 sm:px-7 sm:py-6">
          <ul className="space-y-2.5 text-[13.5px] text-[var(--rg-ink)]">
            {['Your company’s prices on every product', 'Shortlist and request a quotation', 'Track orders and invoices in one place'].map((t) => (
              <li key={t} className="flex items-center gap-2.5">
                <BadgeCheck size={16} className="shrink-0 text-[var(--rg-gold-ink)]" />
                {t}
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-2.5">
            {pending ? (
              <Link href="/request-quote" onClick={dismiss} className="flex h-12 items-center justify-center rounded-full bg-[var(--rg-ink)] text-[14px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
                Contact us to link your company
              </Link>
            ) : (
              <>
                <Link href={loginHref} onClick={remember} className="flex h-12 items-center justify-center rounded-full bg-[var(--rg-ink)] text-[14px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
                  Sign in for prices
                </Link>
                <Link href="/signup?corporate=1" onClick={remember} className="flex h-12 items-center justify-center rounded-full border border-[var(--rg-line)] bg-white text-[14px] font-medium text-[var(--rg-ink)] hover:border-[var(--rg-ink)]">
                  Create a corporate account
                </Link>
              </>
            )}
            <button type="button" onClick={dismiss} className="h-10 text-[13px] text-[var(--rg-muted)] hover:text-[var(--rg-ink)]">
              Continue browsing without prices
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
