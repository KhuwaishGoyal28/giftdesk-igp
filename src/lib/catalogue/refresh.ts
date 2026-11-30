import { revalidateTag, updateTag } from 'next/cache'

/**
 * Call after any change to products, prices, photos or variants. Everything on the storefront is computed from the
 * cached catalogue (category counts, range cards "82 styles · from ₹125", New arrivals, Popular picks, Premium shelf,
 * programme and occasion counts, search), so expiring the 'catalogue' tag makes all of it update by itself.
 * updateTag expires immediately (server actions); elsewhere fall back to a background revalidation.
 */
export function refreshStorefrontCatalogue() {
  try {
    updateTag('catalogue')
  } catch {
    revalidateTag('catalogue', 'max')
  }
}
