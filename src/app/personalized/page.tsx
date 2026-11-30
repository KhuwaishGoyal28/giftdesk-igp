import type { Metadata } from 'next'
import { SiteShell } from '@/components/site/site-shell'
import { StoreHome } from '@/components/store/home'

export const metadata: Metadata = {
  title: 'Personal Gifts — Gift Sets, Bottles, Diaries & More',
  openGraph: { title: 'Personal gifts · Robust Gifting', description: 'Gift sets and everyday gifts, packed with care and delivered across India.', images: [{ url: '/og-default.jpg', width: 1200, height: 630 }] },
  description: 'Thoughtful, curated gifts for birthdays, anniversaries and every occasion.',
}

export default function PersonalizedPage() {
  return (
    <SiteShell mode="personalized">
      <StoreHome mode="personalized" />
    </SiteShell>
  )
}
