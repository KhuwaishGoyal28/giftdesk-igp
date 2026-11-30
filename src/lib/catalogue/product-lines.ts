import type { PublicProduct } from '@/lib/catalogue/products'

/**
 * Product lines, read from the business's own catalogue: every product photo is stored under a folder that names
 * what the product is (`product-images/6_7_in_1_combo/...`, `.../keychains/...`). Nothing is invented here; the
 * folder is the source of truth and these entries only give each folder a readable label and a sort order.
 * A product whose folder is not listed simply has no line (it still shows everywhere else).
 */
export type ProductLine = {
  key: string
  /** Storage folder name under product-images/ */
  folder: string
  label: string
  /** Short noun for tiles: "6–7 in 1 sets" */
  short: string
  /** One product of this line, for names like "Keychain RG-K153". */
  singular: string
  group: 'sets' | 'everyday'
}

export const PRODUCT_LINES: ProductLine[] = [
  { key: 'sets-6-7', folder: '6_7_in_1_combo', label: '6–7 in 1 Gift Sets', short: '6–7 in 1 sets', singular: '6–7 in 1 Gift Set', group: 'sets' },
  { key: 'sets-5', folder: '5_in_1_combo', label: '5 in 1 Gift Sets', short: '5 in 1 sets', singular: '5 in 1 Gift Set', group: 'sets' },
  { key: 'sets-4', folder: '4_in_1_combo', label: '4 in 1 Gift Sets', short: '4 in 1 sets', singular: '4 in 1 Gift Set', group: 'sets' },
  { key: 'sets-3', folder: '3_in_1_combo', label: '3 in 1 Gift Sets', short: '3 in 1 sets', singular: '3 in 1 Gift Set', group: 'sets' },
  { key: 'bottles', folder: 'bottles', label: 'Bottles & Flasks', short: 'Bottles', singular: 'Bottle', group: 'everyday' },
  { key: 'mugs', folder: 'mugs', label: 'Mugs', short: 'Mugs', singular: 'Mug', group: 'everyday' },
  { key: 'diaries', folder: 'notebook_diaries_v2', label: 'Notebook Diaries', short: 'Diaries', singular: 'Notebook Diary', group: 'everyday' },
  { key: 'eco-notebooks', folder: 'eco_friendly_notebooks', label: 'Eco Notebooks', short: 'Eco notebooks', singular: 'Eco Notebook', group: 'everyday' },
  { key: 'gadgets', folder: 'gadgets', label: 'Gadgets', short: 'Gadgets', singular: 'Gadget', group: 'everyday' },
  { key: 'desk-stands', folder: 'wooden_stand', label: 'Wooden Desk Stands', short: 'Desk stands', singular: 'Wooden Desk Stand', group: 'everyday' },
  { key: 'card-holders', folder: 'cardholders', label: 'Card Holders', short: 'Card holders', singular: 'Card Holder', group: 'everyday' },
  { key: 'keychains', folder: 'keychains', label: 'Keychains', short: 'Keychains', singular: 'Keychain', group: 'everyday' },
]

const BY_FOLDER = new Map(PRODUCT_LINES.map((line) => [line.folder, line]))
const BY_KEY = new Map(PRODUCT_LINES.map((line) => [line.key, line]))

/** The storage folder a product photo lives in, or null for photos outside product-images/. */
export function imageFolder(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null
  const after = imageUrl.split('/product-images/')[1]
  if (!after) return null
  const folder = after.split('/')[0]
  return folder || null
}

export function lineOf(product: Pick<PublicProduct, 'image_url'>): ProductLine | null {
  const folder = imageFolder(product.image_url)
  return folder ? BY_FOLDER.get(folder) || null : null
}

export function lineByKey(key: string | null | undefined): ProductLine | null {
  return key ? BY_KEY.get(key) || null : null
}

export type LineSummary = ProductLine & {
  count: number
  minPrice: number | null
  /** A few products with photos, for tiles (first is the cover). */
  samples: PublicProduct[]
}

/** Every line that has live products, with real counts and starting prices, in PRODUCT_LINES order. */
export function summariseLines(products: PublicProduct[], samplesPerLine = 3): LineSummary[] {
  const grouped = new Map<string, PublicProduct[]>()
  for (const product of products) {
    const line = lineOf(product)
    if (!line) continue
    const list = grouped.get(line.key) || []
    list.push(product)
    grouped.set(line.key, list)
  }
  return PRODUCT_LINES.flatMap((line) => {
    const list = grouped.get(line.key)
    if (!list?.length) return []
    const prices = list.map((p) => Number(p.price)).filter((n) => n > 0)
    // Spread the samples across the line so a tile does not show three near-identical neighbours.
    const step = Math.max(1, Math.floor(list.length / samplesPerLine))
    const samples = Array.from({ length: Math.min(samplesPerLine, list.length) }, (_, i) => list[Math.min(list.length - 1, i * step + Math.floor(step / 2))])
    return [{ ...line, count: list.length, minPrice: prices.length ? Math.min(...prices) : null, samples }]
  })
}

/** Names like "RG-K724" are style codes rather than names. */
export function isStyleCode(name: string) {
  return /^RG-[A-Z]+\d+$/i.test(name.trim())
}

/**
 * The public Robust Gifting code for a product. Supplier SKUs (HGS-…) are never shown publicly: the RG code is
 * either the product's own name when that is a code, or the supplier SKU with the supplier prefix swapped for RG.
 * Products with neither (e.g. named diaries with an NO-… SKU) have no public code.
 */
export function publicCode(product: { name: string | null; sku: string | null }): string | null {
  const name = (product.name || '').trim()
  if (isStyleCode(name)) return name.toUpperCase()
  const sku = (product.sku || '').trim()
  if (/^HGS-/i.test(sku)) return `RG-${sku.slice(4).toUpperCase()}`
  if (/^RG-/i.test(sku)) return sku.toUpperCase()
  return null
}

/**
 * What a shopper sees as the product name: the name assigned to the product in the catalogue (e.g. "RG-K102" or
 * "Flexi Diary A5"), so every product keeps its own name. Only a product with no name falls back to its range.
 * The supplier SKU (HGS-…) is never used here.
 */
export function displayName(product: { name: string | null; sku: string | null; image_url: string | null; category_name?: string | null }): string {
  const name = (product.name || '').trim()
  if (name) return name
  return lineOf(product)?.singular || product.category_name || 'Gift'
}
