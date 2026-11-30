'use client'

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { submitBulkEnquiry } from '@/app/personalized/bulk-enquiry-actions'
import { BULK_ENQUIRY_THRESHOLD, validateBulkEnquiry } from '@/lib/site/bulk-enquiry'

const field = 'mt-1.5 w-full rounded-xl border border-[#E8DECE] bg-white px-3.5 py-2.5 text-sm text-[#16152B] outline-none placeholder:text-[#6A6676]/60 focus:border-[#B4873A] focus:ring-2 focus:ring-[#F4E7CC]'
const labelClass = 'text-[12px] font-medium text-[#6A6676]'

/**
 * "Bulk enquiry" in the personalized-gifts store: for shoppers who need more than a handful of one product.
 * Opens a short form; the enquiry lands in CRM > Leads for the sales team.
 *
 * The dialog is rendered on document.body (a portal): the buttons also sit in the sticky header, whose backdrop blur
 * makes it the frame for any fixed-position child, which had squeezed the full-screen dialog into the header strip.
 */
export function BulkEnquiryButton({
  productId,
  productName,
  defaultQuantity = BULK_ENQUIRY_THRESHOLD,
  variant = 'button',
  label,
  linkClassName,
}: {
  productId?: string
  productName?: string
  defaultQuantity?: number
  variant?: 'button' | 'link'
  /** Replaces the default button text. */
  label?: string
  /** Replaces the default link styling (variant 'link'). */
  linkClassName?: string
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [values, setValues] = useState({
    fullName: '',
    email: '',
    phone: '',
    companyName: '',
    productName: productName || '',
    quantity: String(Math.max(defaultQuantity, 1)),
    requirements: '',
    website: '',
  })
  const firstField = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const uid = useId()
  const fid = (name: string) => `be-${name}-${uid}`

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    firstField.current?.focus()
    const back = opener.current
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prevOverflow
      back?.focus()
    }
  }, [open])

  const set = (key: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((prev) => ({ ...prev, [key]: e.target.value }))

  const openForm = () => {
    setDone(false)
    setError('')
    setValues((prev) => ({ ...prev, productName: productName || prev.productName, quantity: String(Math.max(defaultQuantity, 1)) }))
    setOpen(true)
  }

  return (
    <>
      {variant === 'link' ? (
        <button ref={opener} type="button" onClick={openForm} aria-haspopup="dialog" className={linkClassName || 'text-[11px] font-semibold uppercase tracking-[0.14em] text-[#7C5D26] hover:underline'}>
          {label || 'Request bulk pricing'}
        </button>
      ) : (
        <button
          ref={opener}
          type="button"
          onClick={openForm}
          aria-haspopup="dialog"
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#16152B] px-6 text-[13.5px] font-medium text-white transition-colors hover:bg-[#24233F]"
        >
          {label || `Bulk enquiry (${BULK_ENQUIRY_THRESHOLD}+ pieces)`}
        </button>
      )}

      {open && typeof document !== 'undefined' ? createPortal(
        <div
          className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-[rgba(12,11,26,0.6)] sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={fid('title')}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false)
          }}
        >
          {/* store-skin: the shop's fonts and colours (the portal sits outside the page's skin). Same cream as this panel. */}
          <div className="store-skin rg-fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[26px] bg-[#FBF7F0] pb-[env(safe-area-inset-bottom)] shadow-[0_40px_80px_-30px_rgba(12,11,26,0.7)] sm:my-8 sm:max-h-none sm:overflow-visible sm:rounded-[26px] sm:pb-0">
            <div className="flex items-start justify-between gap-4 border-b border-[#E8DECE] px-6 py-5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#7C5D26]">Bulk enquiry</p>
                <h2 id={fid('title')} className="mt-1 font-serif text-xl leading-snug text-[#16152B]">{productName || 'Gifting in larger quantities'}</h2>
                <p className="mt-1 text-xs text-[#6A6676]">Tell us what you need and our team will get back to you with bulk pricing.</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="-mr-1.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#6A6676] hover:bg-[#F3EADB] hover:text-[#16152B]">
                <X size={18} />
              </button>
            </div>

            {done ? (
              <div className="space-y-4 px-6 py-8 text-center">
                <p className="font-serif text-xl text-[#16152B]">Thank you.</p>
                <p className="text-sm text-[#6A6676]">We have your enquiry and will be in touch shortly.</p>
                <button type="button" onClick={() => setOpen(false)} className="inline-flex rounded-full bg-[#16152B] px-6 py-3 text-[13.5px] font-medium text-white">
                  Close
                </button>
              </div>
            ) : (
              <form
                noValidate
                className="space-y-4 px-6 py-5"
                onSubmit={async (event) => {
                  event.preventDefault()
                  if (pending) return
                  const invalid = validateBulkEnquiry(values)
                  if (invalid) {
                    setError(invalid)
                    return
                  }
                  setPending(true)
                  setError('')
                  try {
                    const result = await submitBulkEnquiry({ ...values, productId })
                    if (result.error) setError(result.error)
                    else setDone(true)
                  } catch {
                    setError('Something went wrong. Please check your connection and try again.')
                  } finally {
                    setPending(false)
                  }
                }}
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor={fid('name')} className={labelClass}>Name</label>
                    <input ref={firstField} id={fid('name')} value={values.fullName} onChange={set('fullName')} autoComplete="name" maxLength={100} className={field} />
                  </div>
                  <div>
                    <label htmlFor={fid('phone')} className={labelClass}>Contact number</label>
                    <input id={fid('phone')} type="tel" inputMode="tel" value={values.phone} onChange={set('phone')} autoComplete="tel" maxLength={16} className={field} />
                  </div>
                </div>
                <div>
                  <label htmlFor={fid('email')} className={labelClass}>Email</label>
                  <input id={fid('email')} type="email" inputMode="email" value={values.email} onChange={set('email')} autoComplete="email" maxLength={254} className={field} />
                </div>
                <div>
                  <label htmlFor={fid('company')} className={labelClass}>Company (optional)</label>
                  <input id={fid('company')} value={values.companyName} onChange={set('companyName')} autoComplete="organization" maxLength={150} className={field} />
                </div>
                <div className="grid grid-cols-[1fr_6.5rem] gap-3 sm:grid-cols-[1fr_8rem] sm:gap-4">
                  <div>
                    <label htmlFor={fid('product')} className={labelClass}>Product of interest</label>
                    <input id={fid('product')} value={values.productName} onChange={set('productName')} maxLength={200} placeholder="e.g. 3 in 1 gift sets, steel bottles" className={field} />
                  </div>
                  <div>
                    <label htmlFor={fid('qty')} className={labelClass}>Quantity</label>
                    <input id={fid('qty')} inputMode="numeric" value={values.quantity} onChange={set('quantity')} maxLength={7} className={field} />
                  </div>
                </div>
                <div>
                  <label htmlFor={fid('req')} className={labelClass}>Additional requirements (optional)</label>
                  <textarea id={fid('req')} rows={3} value={values.requirements} onChange={set('requirements')} maxLength={3000} placeholder="Delivery date, budget per piece, anything else…" className={field} />
                </div>
                {/* Honeypot, hidden from people. */}
                <input type="text" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} className="hidden" aria-hidden="true" />
                {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
                <button
                  type="submit"
                  disabled={pending}
                  className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#16152B] px-6 text-[14px] font-medium text-white hover:bg-[#24233F] disabled:opacity-60"
                >
                  {pending ? 'Sending…' : 'Send enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  )
}
