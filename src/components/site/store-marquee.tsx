/** Copper strip of short selling points that scrolls slowly under the hero (pauses for reduced-motion users). */
export function StoreMarquee({ items }: { items: string[] }) {
  const row = [...items, ...items, ...items, ...items]
  return (
    <div className="flex h-[36px] items-center overflow-hidden border-y border-[#B08A4E]/40 bg-[#14141F] text-[11px] font-medium uppercase tracking-[0.28em] text-[#D8B478] sm:text-[12px]" aria-label={items.join('. ')}>
      <div className="store-marquee-track" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {row.map((text, index) => (
              <span key={`${copy}-${index}`} className="flex items-center whitespace-nowrap">
                <span className="px-10">{text}</span>
                <span className="text-[9px] text-[#B08A4E]">◆</span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
