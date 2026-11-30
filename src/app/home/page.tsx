import type { Metadata } from 'next'
import { SiteShell } from '@/components/site/site-shell'
import { StoreHome } from '@/components/store/home'
import { corporatePriceView } from '@/lib/site/corporate-prices'

export const metadata: Metadata = {
  title: { absolute: 'Robust Gifting — Corporate Gifting, Designed to be Remembered' },
  description:
    'Premium corporate gifting catalogue for teams, clients and brands. Browse by category, budget and occasion, then request a quotation.',
  openGraph: {
    title: { absolute: 'Robust Gifting — Corporate Gifting, Designed to be Remembered' },
    description:
      'Premium corporate gifting catalogue for teams, clients and brands. Browse by category, budget and occasion, then request a quotation.',
    type: 'website',
    images: [{ url: '/og-default.jpg', width: 1200, height: 630, alt: 'Robust Gifting corporate gifts' }],
  },
}

export default async function HomeAliasPage() {
  const priceView = await corporatePriceView()
  return (
    <SiteShell mode="corporate">
      <StoreHome mode="corporate" priceView={priceView} />
    </SiteShell>
  )
}
