'use server'

import { filterProductsForMode, getPublicCatalogueProducts } from '@/lib/catalogue/products'
import { lineOf } from '@/lib/catalogue/product-lines'
import { productHref, type GiftMode } from '@/lib/site/gift-mode'
import type { HeaderSuggestion } from '@/components/store/store-header'

/**
 * Header search suggestions, loaded the first time a visitor uses the search box instead of being sent with every
 * page. Names, ranges and photos only — never prices — so signed-out visitors may see them. An evenly spaced sample
 * keeps the response small; pressing Enter still searches the whole catalogue.
 */
export async function getSearchSuggestions(mode: GiftMode): Promise<HeaderSuggestion[]> {
  const safeMode: GiftMode = mode === 'corporate' ? 'corporate' : 'personalized'
  const products = filterProductsForMode(await getPublicCatalogueProducts(), safeMode)
  const stride = Math.max(1, Math.ceil(products.length / 180))
  return products
    .filter((_, i) => i % stride === 0)
    .map((product) => ({
      id: product.id,
      name: product.name,
      category_name: product.category_name,
      line: lineOf(product)?.label || null,
      image_url: product.image_url,
      href: productHref(safeMode, product.id),
    }))
}
