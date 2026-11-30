'use client'

import { useState } from 'react'
import { ArrowRight, CheckCircle2 } from 'lucide-react'
import { submitQuickBulkEnquiry } from '@/app/enquiry-actions'
import { QUANTITY_BANDS, validateQuickBulkEnquiry } from '@/lib/site/quick-bulk-enquiry'
import { cn } from '@/lib/utils'

const field =
  'h-11 w-full rounded-xl border border-[var(--rg-line)] bg-white px-3.5 text-[14px] text-[var(--rg-ink)] outline-none transition placeholder:text-[var(--rg-muted)]/70 focus:border-[var(--rg-gold)] focus:ring-2 focus:ring-[var(--rg-gold-2)]/30'
const label = 'mb-1.5 block text-[12px] font-medium text-[var(--rg-ink)]'

/** Short bulk enquiry on the home pages: name, work email, phone, quantity band and an optional message. */
export function QuickBulkForm({ mode }: { mode: 'personalized' | 'corporate' }) {
  const [quantity, setQuantity] = useState<string>('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)

  if (done) {
    return (
      <div className="flex h-full flex-col items-start justify-center py-6" role="status">
        <CheckCircle2 size={34} className="text-emerald-600" aria-hidden="true" />
        <p className="mt-4 font-serif text-[26px] text-[var(--rg-ink)]">Thank you</p>
        <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-[var(--rg-muted)]">Your enquiry has reached our team. We will get back to you with bulk pricing and options.</p>
      </div>
    )
  }

  return (
    <form
      noValidate
      onSubmit={async (event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        const input = {
          fullName: String(data.get('full_name') || ''),
          email: String(data.get('email') || ''),
          phone: String(data.get('phone') || ''),
          quantity,
          message: String(data.get('message') || ''),
        }
        const invalid = validateQuickBulkEnquiry(input)
        if (invalid) {
          setError(invalid)
          return
        }
        setError('')
        setPending(true)
        const result = await submitQuickBulkEnquiry({ ...input, website: String(data.get('website') || ''), mode })
        setPending(false)
        if (result.error) setError(result.error)
        else setDone(true)
      }}
      className="space-y-4"
    >
      <div>
        <p className="font-serif text-[24px] leading-tight text-[var(--rg-ink)]">Bulk enquiry</p>
        <p className="mt-1 text-[13px] text-[var(--rg-muted)]">Takes under a minute. We reply with pricing and options.</p>
      </div>
      {/* Honeypot: hidden from people, filled by bots. */}
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2">
          <span className={label}>Your name</span>
          <input name="full_name" autoComplete="name" required className={field} placeholder="Full name" />
        </label>
        <label>
          <span className={label}>Work email</span>
          <input name="email" type="email" inputMode="email" autoComplete="email" required className={field} placeholder="you@company.com" />
        </label>
        <label>
          <span className={label}>Phone</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required className={field} placeholder="10-digit mobile" />
        </label>
      </div>
      <fieldset>
        <legend className={label}>How many pieces?</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How many pieces">
          {QUANTITY_BANDS.map((band) => (
            <button
              key={band.value}
              type="button"
              role="radio"
              aria-checked={quantity === band.value}
              onClick={() => setQuantity(band.value)}
              className={cn(
                'min-h-10 rounded-full border px-4 text-[13px] font-medium transition',
                quantity === band.value ? 'border-[var(--rg-ink)] bg-[var(--rg-ink)] text-white' : 'border-[var(--rg-line)] bg-white text-[var(--rg-ink)] hover:border-[var(--rg-ink)]',
              )}
            >
              {band.label}
            </button>
          ))}
        </div>
      </fieldset>
      <label className="block">
        <span className={label}>
          Message <span className="font-normal text-[var(--rg-muted)]">(optional)</span>
        </span>
        <textarea name="message" rows={3} className={cn(field, 'h-auto py-2.5')} placeholder="Occasion, budget per piece, delivery date…" />
      </label>
      {error ? (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-[13px] text-red-700">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="group inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--rg-ink)] px-6 text-[14px] font-medium text-white transition hover:bg-[var(--rg-ink-2)] disabled:opacity-60 sm:w-auto"
      >
        {pending ? 'Sending…' : 'Send enquiry'}
        {!pending ? <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" /> : null}
      </button>
    </form>
  )
}
