'use client'

import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { FileText, X } from 'lucide-react'
import { QuoteForm } from '@/components/site/quote-form'
import { cn } from '@/lib/utils'

/**
 * "Request a quote" button + dialog. Submits through the existing public quote action (submitPublicQuote), which
 * records a website enquiry as a lead in the CRM, so it works for signed-out visitors as well.
 */
export function QuoteDialog({
  label = 'Request a quote',
  title,
  subtitle,
  productId,
  productName,
  variantColour,
  variantSize,
  defaultQuantity,
  defaultMessage,
  variant = 'solid',
  className,
  children,
}: {
  label?: string
  title: string
  subtitle?: string | null
  productId?: string
  productName?: string
  variantColour?: string | null
  variantSize?: string | null
  defaultQuantity?: number
  defaultMessage?: string
  variant?: 'solid' | 'outline' | 'compact'
  className?: string
  /** A different form to show instead of the single-product quote form (e.g. the whole cart). */
  children?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  const close = () => {
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          setOpen(true)
        }}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-full font-medium transition',
          variant === 'solid' && 'min-h-12 bg-[var(--rg-ink,#16152B)] px-7 text-[14px] text-white hover:bg-[var(--rg-ink-2,#24233F)]',
          variant === 'outline' && 'min-h-12 border border-[var(--rg-line,#E8DECE)] bg-white px-7 text-[14px] text-[var(--rg-ink,#16152B)] hover:border-[var(--rg-ink,#16152B)]',
          variant === 'compact' && 'min-h-10 w-full border border-[var(--rg-ink,#16152B)] px-3 text-[12px] text-[var(--rg-ink,#16152B)] hover:bg-[var(--rg-ink,#16152B)] hover:text-white',
          className,
        )}
      >
        {variant === 'compact' ? null : <FileText size={16} />}
        {label}
      </button>

      {open
        ? createPortal(
        <div role="dialog" aria-modal="true" aria-label={`Request a quote: ${title}`} className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(12,11,26,0.55)] backdrop-blur-[2px] sm:items-center sm:p-4" onClick={close}>
          <div className="rg-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[26px] bg-[var(--rg-paper,#FBF7F0)] shadow-[0_40px_80px_-30px_rgba(12,11,26,0.7)] sm:rounded-[26px]" onClick={(e) => e.stopPropagation()}>
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[var(--rg-line,#E8DECE)] bg-[var(--rg-paper,#FBF7F0)] px-6 py-5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[var(--rg-gold-ink,#7C5D26)]">Request a quote</p>
                <h2 className="mt-1 font-serif text-[22px] leading-snug text-[var(--rg-ink,#16152B)]">{title}</h2>
                {subtitle ? <p className="mt-0.5 text-[12.5px] text-[var(--rg-muted,#6A6676)]">{subtitle}</p> : null}
              </div>
              <button type="button" onClick={close} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--rg-line,#E8DECE)] bg-white text-[var(--rg-ink,#16152B)]">
                <X size={17} />
              </button>
            </div>
            <div className="px-6 py-5">
              <p className="mb-4 rounded-xl bg-[var(--rg-sand,#F3EADB)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--rg-ink,#16152B)]">
                Our team replies with pricing for your quantity, branding options and delivery dates. Nothing is charged now.
              </p>
              {children ?? (
                <QuoteForm productId={productId} productName={productName} variantColour={variantColour} variantSize={variantSize} defaultQuantity={defaultQuantity} defaultMessage={defaultMessage} showContext={false} />
              )}
            </div>
          </div>
        </div>,
            // Portalled to <body> so a transformed ancestor (e.g. a hovered product card) cannot trap it.
            document.body,
          )
        : null}
    </>
  )
}
