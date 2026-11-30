import Link from 'next/link'
import { Lock } from 'lucide-react'
import { corporateLoginHref } from '@/lib/site/corporate-gate'

/** Sign-in prompt shown on public corporate catalogue pages when prices are hidden. */
export function CorporateLoginCta({ next = '/portal/catalogue', pending = false }: { next?: string; pending?: boolean }) {
  if (pending) {
    return (
      <p className="text-[14px] leading-relaxed text-[var(--rg-ink,#16152B)]">
        Your account is waiting to be linked to your company. Prices appear here as soon as our team links it.{' '}
        <Link href="/request-quote" className="font-medium text-[var(--rg-gold-ink,#7C5D26)] hover:underline">Contact us</Link>
      </p>
    )
  }
  return (
    <div>
      <p className="flex items-start gap-2.5 text-[14px] leading-relaxed text-[var(--rg-ink,#16152B)]">
        <Lock size={16} className="mt-0.5 shrink-0 text-[var(--rg-gold-ink,#7C5D26)]" />
        Sign in with your work email to see your company&apos;s prices and request a quotation.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Link href={corporateLoginHref(next)} className="inline-flex items-center justify-center rounded-full bg-[var(--rg-ink,#16152B)] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[var(--rg-ink-2,#24233F)]">
          Sign in for prices
        </Link>
        <Link href="/signup?corporate=1" className="text-[13px] font-medium text-[var(--rg-gold-ink,#7C5D26)] hover:underline">
          Create an account
        </Link>
      </div>
    </div>
  )
}
