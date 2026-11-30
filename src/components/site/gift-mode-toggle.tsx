'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Heart, Briefcase } from 'lucide-react'
import { cn } from '@/lib/utils'
import { equivalentPath, type GiftMode } from '@/lib/site/gift-mode'
import { writeGiftModeCookie } from '@/components/site/use-gift-mode'

/**
 * Personalized (B2C) vs Corporate (B2B) switch. Takes `mode` from the header's
 * single useGiftMode() call so it can't disagree with the rest of the header.
 * Switching keeps you on the same kind of page (catalogue to catalogue,
 * product to product); shared pages stay put and just change mode.
 */
export function GiftModeToggle({ mode }: { mode: GiftMode }) {
  const router = useRouter()
  const pathname = usePathname() || '/'
  const isPersonalized = mode === 'personalized'

  const pill = 'inline-flex items-center gap-2 whitespace-nowrap rounded-[30px] px-4 py-2 font-serif text-[14px] transition-colors sm:px-7 sm:py-2.5 sm:text-[16px]'

  const switchTo = (target: GiftMode) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    if (target === mode) return
    writeGiftModeCookie(target)
    const next = equivalentPath(target, pathname, window.location.search)
    if (next === `${pathname}${window.location.search}`) router.refresh()
    else router.push(next)
  }

  return (
    <div className="inline-flex items-center rounded-[40px] border border-[#E4D6BC] bg-white p-[3px] shadow-[0_2px_10px_rgba(20,20,31,0.05)]">
      <Link
        href={equivalentPath('personalized', pathname)}
        onClick={switchTo('personalized')}
        aria-current={isPersonalized ? 'true' : undefined}
        className={cn(pill, isPersonalized ? 'lux-gold font-medium text-white shadow-sm' : 'text-[#888888] hover:text-[#14141F]')}
      >
        <Heart size={16} strokeWidth={1.5} />
        Personalized Gifts
      </Link>
      <Link
        href={equivalentPath('corporate', pathname)}
        onClick={switchTo('corporate')}
        aria-current={!isPersonalized ? 'true' : undefined}
        className={cn(pill, !isPersonalized ? 'bg-[#14141F] font-medium text-white' : 'text-[#888888] hover:text-[#14141F]')}
      >
        <Briefcase size={16} strokeWidth={1.5} />
        Corporate Gifts
      </Link>
    </div>
  )
}
