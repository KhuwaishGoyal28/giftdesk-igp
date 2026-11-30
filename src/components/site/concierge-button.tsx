'use client'

import { useRef } from 'react'
import Link from 'next/link'
import { FileText, MessageCircle } from 'lucide-react'
import { whatsappHref } from '@/lib/site/business-info'
import { useAvoidOverlap } from '@/components/site/use-avoid-overlap'

/**
 * Floating contact button, bottom right, desktop only. Opens WhatsApp when a business number is set
 * (NEXT_PUBLIC_BUSINESS_WHATSAPP), otherwise the Request a quote page.
 *
 * It never sits on top of another control: whenever scrolling stops (and on resize) it looks at what is underneath
 * its own area and fades out while a link, button or field is there (a product card's button, a footer link), coming
 * back once the spot is clear.
 *
 * Not shown on phones and tablets: there the header strip carries "Get a quote" / "Bulk enquiry", and the menu drawer
 * and footer the other contacts.
 */
export function ConciergeButton() {
  const ref = useRef<HTMLAnchorElement>(null)
  const blocked = useAvoidOverlap(ref)

  const wa = whatsappHref()
  const label = wa ? 'Chat on WhatsApp' : 'Request a quote'
  const className =
    'rg-concierge group fixed bottom-5 right-5 z-40 hidden items-center gap-2.5 rounded-full border border-white/10 py-2 pl-2 pr-4 text-white shadow-[0_10px_26px_rgba(20,20,31,0.3)] transition-[transform,opacity] duration-200 hover:-translate-y-0.5 lg:inline-flex ' +
    (wa ? 'bg-[#1F7A4D] ' : 'bg-[#16152B] ') +
    (blocked ? 'pointer-events-none opacity-0' : 'opacity-100')
  const inner = (
    <>
      <span className={`flex h-9 w-9 items-center justify-center rounded-full ${wa ? 'bg-white/15' : 'bg-[#DDBA74] text-[#16152B]'}`}>
        {wa ? <MessageCircle size={16} strokeWidth={1.8} aria-hidden="true" /> : <FileText size={15} strokeWidth={1.8} aria-hidden="true" />}
      </span>
      <span className="text-[13.5px] font-medium">{label}</span>
    </>
  )
  const common = { ref, 'aria-label': label, className, tabIndex: blocked ? -1 : undefined } as const
  return wa ? (
    <a {...common} href={wa} target="_blank" rel="noopener noreferrer">{inner}</a>
  ) : (
    <Link {...common} href="/request-quote">{inner}</Link>
  )
}
