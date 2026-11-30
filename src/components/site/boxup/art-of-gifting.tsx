import Link from 'next/link'
import { ProductImage } from '@/components/ui/product-image'
import type { PublicProduct } from '@/lib/catalogue/products'

/**
 * Editorial "how it works" band on midnight: one catalogue photo, three numbered steps that describe
 * what the store really does (choose, personalise, deliver), and a link to start.
 */
export function ArtOfGifting({
  photo,
  steps,
  cta,
}: {
  photo: PublicProduct | null
  steps: { title: string; text: string }[]
  cta: { href: string; label: string }
}) {
  return (
    <section className="bg-[#14141F] text-white">
      <div className="mx-auto grid max-w-[1280px] items-center gap-10 px-4 py-16 sm:px-[80px] lg:grid-cols-[1fr_1.15fr] lg:gap-16">
        <div className="relative aspect-[4/5] overflow-hidden lg:aspect-[5/6]">
          {photo ? <ProductImage src={photo.image_url} alt={photo.name} size="hero" fit="cover" className="absolute inset-0 h-full w-full" /> : null}
          <span className="pointer-events-none absolute inset-4 border border-[#D8B478]/60" />
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-[0.32em] text-[#D8B478]">The art of gifting</p>
          <h2 className="mt-3 font-serif text-[34px] leading-tight sm:text-[44px]">
            Thoughtfully chosen, <span className="bg-gradient-to-r from-[#C9A66B] via-[#F0D89C] to-[#C9A66B] bg-clip-text text-transparent">beautifully given</span>
          </h2>
          <ol className="mt-10 space-y-8">
            {steps.map((step, i) => (
              <li key={step.title} className="grid grid-cols-[56px_1fr] gap-4 border-t border-white/10 pt-6">
                <span className="font-serif text-[30px] leading-none text-[#D8B478]">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block font-serif text-[20px]">{step.title}</span>
                  <span className="mt-1.5 block text-[14px] leading-relaxed text-white/65">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link href={cta.href} className="lux-gold mt-10 inline-flex items-center gap-3 px-7 py-3 font-serif text-[16px] font-semibold tracking-wide text-[#14141F] transition-transform hover:-translate-y-0.5">
            {cta.label} <span aria-hidden="true" className="font-normal">⟶</span>
          </Link>
        </div>
      </div>
    </section>
  )
}
