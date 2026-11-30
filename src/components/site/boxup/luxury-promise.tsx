import { Gem, PenLine, ShieldCheck, Truck } from 'lucide-react'

/** Four promises, each describing something the store really does (nothing invented), in a quiet ivory band. */
export function LuxuryPromise({ corporate = false }: { corporate?: boolean }) {
  const items = [
    { icon: PenLine, title: corporate ? 'Your Logo, Our Craft' : 'Made Personal', text: corporate ? 'Branding on every piece, approved on a mockup first' : 'Names, photos and messages on the gifts you choose' },
    { icon: Gem, title: 'Curated Selection', text: 'Hand-picked gifts across every category and budget' },
    { icon: Truck, title: 'Pan-India Delivery', text: 'Tracked from dispatch to the doorstep' },
    { icon: ShieldCheck, title: corporate ? 'Bulk Pricing' : 'Easy Ordering', text: corporate ? 'Better prices as quantities grow' : 'Quotations and orders handled end to end' },
  ]
  return (
    <section className="border-b border-[#E4D6BC] bg-[#FBF8F3]">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-y-6 px-4 py-8 sm:px-[80px] lg:grid-cols-4">
        {items.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className={`flex items-start gap-3 px-2 lg:px-6 ${i ? 'lg:border-l lg:border-[#E4D6BC]' : ''}`}>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D8B478] text-[#B08A4E]">
              <Icon size={17} strokeWidth={1.4} />
            </span>
            <span>
              <span className="block font-serif text-[16px] text-[#14141F]">{title}</span>
              <span className="mt-0.5 block text-[12px] leading-snug text-[#5B5B66]">{text}</span>
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}
