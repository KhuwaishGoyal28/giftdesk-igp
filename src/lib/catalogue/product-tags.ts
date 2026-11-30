import { isStyleCode, lineOf } from '@/lib/catalogue/product-lines'
import type { PublicProduct } from '@/lib/catalogue/products'

/**
 * Small tags on product cards, read only from data — never invented:
 *  - Bestseller: among the most-ordered products (lib/catalogue/trending-data.ts getBestsellerIds, real order lines)
 *  - New: added to the catalogue in the last 30 days (PublicProduct.isNew)
 *  - Personalisable: customisation is switched on for the product in the CRM
 *  - Bulk pricing: the product has a minimum order quantity above 1
 * At most two are shown, in that order.
 */
export type ProductTag = 'Bestseller' | 'New' | 'Personalisable' | 'Bulk pricing'

export const NEW_PRODUCT_DAYS = 30

export function productTags(product: Pick<PublicProduct, 'isNew' | 'customizationEnabled' | 'moq'>, options: { bestseller?: boolean } = {}): ProductTag[] {
  const tags: ProductTag[] = []
  if (options.bestseller) tags.push('Bestseller')
  if (product.isNew) tags.push('New')
  if (product.customizationEnabled) tags.push('Personalisable')
  if ((product.moq || 0) > 1) tags.push('Bulk pricing')
  return tags.slice(0, 2)
}

/**
 * Card title and the small grey code under it. A product named by its RG style code ("RG-K153") shows its range or
 * category as the title ("Keychain") with the code underneath; a product with a real name shows that name (and its
 * code, when it has one).
 */
export function cardTitle(product: Pick<PublicProduct, 'name' | 'code' | 'image_url' | 'category_name'>): { title: string; code: string | null } {
  if (isStyleCode(product.name)) {
    return { title: lineOf(product)?.singular || product.category_name || 'Gift', code: product.code || product.name }
  }
  return { title: product.name, code: product.code }
}

/** Percentage off MRP, only when MRP is genuinely higher than the price. */
export function percentOff(price: number | null | undefined, mrp: number | null | undefined): number {
  if (price == null || mrp == null || !(mrp > price) || price <= 0) return 0
  return Math.round(((mrp - price) / mrp) * 100)
}
