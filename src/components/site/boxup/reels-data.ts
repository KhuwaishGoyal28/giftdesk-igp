import { formatCurrency } from '@/lib/utils'
import type { PublicProduct } from '@/lib/catalogue/products'
import type { Reel } from '@/components/site/boxup/trending-reels'

type Group = { key: string; title: string; href: string; products: PublicProduct[]; frames: PublicProduct[] }

/** Turns a group (collection or occasion) and the photos picked for it into a reel; the caption counts the whole group. */
export function buildReels(groups: Group[], hidePrices = false): Reel[] {
  return groups.map((group) => {
    const prices = hidePrices ? [] : group.products.map((p) => p.price || 0).filter((n) => n > 0)
    const count = group.products.length
    const caption = [prices.length ? `From ${formatCurrency(Math.min(...prices))}` : null, count ? `${count} gift${count === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')
    return {
      key: group.key,
      title: group.title,
      caption,
      href: group.href,
      frames: group.frames.map((p) => ({ id: p.id, name: p.name, image_url: p.image_url, price: hidePrices ? '' : formatCurrency(p.price) })),
    }
  })
}
