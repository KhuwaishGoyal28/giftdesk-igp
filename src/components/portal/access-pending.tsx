'use client'

import Link from 'next/link'
import { useTransition } from 'react'
import { Clock } from 'lucide-react'
import { signOut } from '@/app/login/actions'
import { BrandName } from '@/components/brand/brand-name'
import { forgetRememberedTab } from '@/lib/auth/remember-client'

/**
 * Signed in, but not linked to an onboarded company: no corporate catalogue can be shown. The sign-up was already
 * recorded for the sales team (CRM > Leads), who set up the company and its allowed email domain.
 */
export function PortalAccessPending({ name, email }: { name: string; email: string }) {
  const [, startSignOut] = useTransition()
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#F1F4F9] px-4 py-10">
      <Link href="/personalized" className="mb-6">
        <BrandName as="p" className="font-serif text-3xl tracking-tight text-[#0D1B2A]" />
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FBF8F3] text-[#9C7A33]">
          <Clock size={22} />
        </span>
        <h1 className="mt-4 text-lg font-semibold text-[#0D1B2A]">Your corporate access is pending</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4A5568]">
          Thanks{name ? `, ${name.split(' ')[0]}` : ''}. {email ? <strong>{email}</strong> : 'Your account'} is not linked to an
          onboarded company yet, so there is no corporate catalogue to show. Our team has your details and will set up your
          company&apos;s access.
        </p>
        <p className="mt-3 text-xs text-[#64748B]">
          Already onboarded? Make sure you signed up with your work email, or ask your company admin to invite you.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Link href="/personalized" className="flex min-h-10 items-center justify-center rounded-xl bg-[#9C7A33] px-4 text-xs font-semibold text-white hover:bg-[#7C6224] hover:text-white">
            Shop Personalized Gifts
          </Link>
          <Link href="/request-quote" className="flex min-h-10 items-center justify-center rounded-xl border border-[#E2E8F0] px-4 text-xs font-semibold text-[#9C7A33] hover:bg-[#F5F7FA]">
            Send us your gifting requirement
          </Link>
          <button
            type="button"
            onClick={() => {
              forgetRememberedTab()
              startSignOut(() => {
                void signOut()
              })
            }}
            className="mt-2 text-xs font-semibold text-[#64748B] hover:underline"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
