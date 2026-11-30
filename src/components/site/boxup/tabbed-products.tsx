'use client'

import Link from 'next/link'
import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { BoxupProductCard, EmptyTile } from '@/components/site/boxup/boxup-product-card'
import type { PublicProduct } from '@/lib/catalogue/products'

export type ProductTab = { slug: string; label: string; href: string; products: PublicProduct[] }

/** Tab chips (one per occasion) over a horizontally scrolling row of products, with arrow buttons on desktop. */
export function TabbedProducts({ tabs, newIds, hrefBase }: { tabs: ProductTab[]; newIds: string[]; hrefBase: string }) {
  const [active, setActive] = useState(0)
  const rail = useRef<HTMLDivElement>(null)
  const tab = tabs[active]
  const fresh = new Set(newIds)
  const scroll = (dir: 1 | -1) => rail.current?.scrollBy({ left: dir * rail.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <div>
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist">
          {tabs.map((t, i) => (
            <button
              key={t.slug}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
              className={`shrink-0 rounded-md px-4 py-1.5 font-serif text-[13px] text-[#14141F] transition-colors ${
                i === active ? 'bg-[#F6F1E8] font-semibold' : 'hover:bg-[#F6F1E8]/60'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        {tab ? (
          <Link href={tab.href} className="hidden shrink-0 font-serif text-sm font-semibold text-[#14141F] hover:text-[#B08A4E] sm:inline">
            View All →
          </Link>
        ) : null}
      </div>

      <div className="relative mt-6">
        <button type="button" aria-label="Previous" onClick={() => scroll(-1)} className="absolute -left-4 top-[35%] z-10 hidden h-9 w-9 items-center justify-center rounded-full bg-[#5B5B66]/70 text-white lg:flex">
          <ChevronLeft size={18} />
        </button>
        <div ref={rail} className="flex gap-4 overflow-x-auto scroll-smooth pb-2 [scrollbar-width:none]">
          {(tab?.products.length ? tab.products : Array.from({ length: 4 }, () => null)).map((product, i) => (
            <div key={product ? product.id : `empty-${i}`} className="w-[44vw] max-w-[292px] shrink-0 sm:w-[292px]">
              {product ? <BoxupProductCard product={product} href={`${hrefBase}/${product.id}`} isNew={fresh.has(product.id)} /> : <EmptyTile />}
            </div>
          ))}
        </div>
        <button type="button" aria-label="Next" onClick={() => scroll(1)} className="absolute -right-4 top-[35%] z-10 hidden h-9 w-9 items-center justify-center rounded-full bg-[#5B5B66]/70 text-white lg:flex">
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  )
}
