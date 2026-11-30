import type { Metadata } from 'next'
import { SiteShell } from '@/components/site/site-shell'
import { CatalogueListing, type CatalogueSearchParams } from '@/components/site/catalogue-listing'

export const metadata: Metadata = {
  title: 'Shop Personal Gifts',
  description: 'Buy gifts online: gift sets, bottles, mugs, diaries and gadgets, with GST-inclusive prices and tracked delivery across India.',
}

export default async function PersonalizedCataloguePage({ searchParams }: { searchParams: Promise<CatalogueSearchParams> }) {
  return (
    <SiteShell mode="personalized">
      <CatalogueListing mode="personalized" searchParams={await searchParams} />
    </SiteShell>
  )
}
