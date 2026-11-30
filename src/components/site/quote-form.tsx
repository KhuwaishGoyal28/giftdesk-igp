'use client'

import { useState } from 'react'
import { submitPublicQuote } from '@/app/request-quote/actions'
import { BrandName } from '@/components/brand/brand-name'

export function QuoteForm({
  productId,
  productName,
  variantColour,
  variantSize,
  portalHref,
  showContext = true,
  onSuccess,
  defaultQuantity,
  defaultMessage,
}: {
  productId?: string
  productName?: string
  /** Colour the shopper had selected, carried through to the enquiry. */
  variantColour?: string | null
  variantSize?: string | null
  portalHref?: string | null
  /** Off when the surrounding UI (e.g. the modal header) already names the product. */
  showContext?: boolean
  onSuccess?: () => void
  /** Pre-fills the quantity field, e.g. from the bulk order estimator. */
  defaultQuantity?: number
  /** Pre-fills the occasion/notes field, e.g. with the items in the cart. */
  defaultMessage?: string
}) {
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)
  const [pending, setPending] = useState(false)

  if (success) {
    return (
      <div className="px-2 py-8 text-center">
        <p className="font-serif text-2xl text-[#14141F]">Thank you.</p>
        <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5B5B66]">
          We have received your enquiry. A <BrandName /> account manager will follow up with a quotation.
        </p>
      </div>
    )
  }

  const field =
    'mt-1.5 w-full rounded-xl border border-[#E8DECE] bg-white px-3.5 py-2.5 text-sm text-[#16152B] outline-none transition focus:border-[#B4873A] focus:ring-2 focus:ring-[#F4E7CC]'
  const label = 'text-[12px] font-medium text-[#6A6676]'

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setError('')
        setPending(true)
        const form = new FormData(event.currentTarget)
        const result = await submitPublicQuote(form)
        setPending(false)
        if (result?.error) {
          setError(result.error)
          return
        }
        setSuccess(true)
        onSuccess?.()
      }}
    >
      {portalHref ? (
        <p className="text-sm text-[#5B5B66]">
          You already have a client portal.{' '}
          <a href={portalHref} className="underline underline-offset-4">
            Share a requirement there
          </a>{' '}
          if you prefer.
        </p>
      ) : null}
      {showContext && productName ? (
        <p className="text-sm text-[#5B5B66]">
          Enquiring about <span className="font-medium text-[#14141F]">{productName}</span>
          {variantColour ? <span className="font-medium text-[#14141F]"> — {variantColour}</span> : null}
          {variantSize ? <span className="font-medium text-[#14141F]"> — Size {variantSize}</span> : null}
        </p>
      ) : null}
      {productId ? <input type="hidden" name="product_id" value={productId} /> : null}
      {productName ? <input type="hidden" name="product_name" value={productName} /> : null}
      {variantColour ? <input type="hidden" name="variant_colour" value={variantColour} /> : null}
      {variantSize ? <input type="hidden" name="variant_size" value={variantSize} /> : null}
      <input type="text" name="fax" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />

      <label className="block">
        <span className={label}>Name</span>
        <input required name="full_name" className={field} />
      </label>
      <label className="block">
        <span className={label}>Work email</span>
        <input required type="email" name="email" className={field} />
      </label>
      <label className="block">
        <span className={label}>Company</span>
        <input required name="company_name" className={field} />
      </label>
      <label className="block">
        <span className={label}>Phone</span>
        <input name="phone" className={field} />
      </label>
      <label className="block">
        <span className={label}>Estimated quantity</span>
        <input name="quantity" defaultValue={defaultQuantity} className={field} />
      </label>
      <label className="block">
        <span className={label}>Tell us about the occasion</span>
        <textarea required name="message" rows={defaultMessage ? 6 : 4} defaultValue={defaultMessage} className={field} />
      </label>
      {error ? <p className="text-sm text-red-800">{error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="mt-2 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#16152B] px-6 text-[14px] font-medium text-white transition hover:bg-[#24233F] disabled:opacity-60"
      >
        {pending ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  )
}
