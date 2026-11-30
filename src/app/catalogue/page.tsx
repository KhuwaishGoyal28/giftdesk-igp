import { corporatePriceView } from '@/lib/site/corporate-prices'
import type { Metadata } from 'next'
import { SiteShell } from '@/components/site/site-shell'
import { CatalogueListing, type CatalogueSearchParams } from '@/components/site/catalogue-listing'

export const metadata: Metadata = {
  title: 'Corporate Gifts Catalogue',
  description: 'Browse corporate gifts by range, category and budget: gift sets, bottles, diaries, gadgets and more, branded with your logo.',
}

export default async function CataloguePage({ searchParams }: { searchParams: Promise<CatalogueSearchParams> }) {
  const priceView = await corporatePriceView()
  return (
    <SiteShell mode="corporate">
      <CatalogueListing mode="corporate" searchParams={await searchParams} priceView={priceView} />
    </SiteShell>
  )
}
