/**
 * Product sizes: an ordered list on products.sizes (e.g. ["S","M","L"] or ["6","7","8"]). Empty = the product has
 * no size choice and no size selector is shown. When a product has sizes, the customer must pick one.
 */

export const MAX_SIZES = 30
export const MAX_SIZE_LENGTH = 20

/** Quick-add presets in the admin form. Admins can type any custom size as well. */
export const SIZE_PRESETS: { label: string; sizes: string[] }[] = [
  { label: 'Clothing', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'] },
  { label: 'Shoes (UK)', sizes: ['6', '7', '8', '9', '10', '11'] },
]

/** Trims, drops empties and duplicates (case-insensitive), keeps the given order, caps length and count. */
export function cleanSizes(input: unknown): string[] {
  const list = Array.isArray(input) ? input : typeof input === 'string' ? input.split(/\s*[,/|;\n]\s*/) : []
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of list) {
    if (typeof raw !== 'string') continue
    const size = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_SIZE_LENGTH)
    const key = size.toLowerCase()
    if (!size || seen.has(key)) continue
    seen.add(key)
    out.push(size)
    if (out.length >= MAX_SIZES) break
  }
  return out
}

/** The size a customer picked, accepted only when it is one of the product's sizes (matching case-insensitively). */
export function pickSize(sizes: string[], chosen: unknown): string | null {
  if (typeof chosen !== 'string' || !chosen.trim()) return null
  const wanted = chosen.trim().toLowerCase()
  return sizes.find((s) => s.toLowerCase() === wanted) ?? null
}

/** Reads products.sizes from a row that may predate the column (migration 20261130 not applied yet). */
export function sizesOf(row: { sizes?: unknown } | null | undefined): string[] {
  return cleanSizes(row?.sizes ?? [])
}

/** "Black · M" style label for a cart, order or requirement line; empty parts are left out. */
export function optionLabel(colour?: string | null, size?: string | null): string {
  return [colour, size ? `Size ${size}` : null].filter(Boolean).join(' · ')
}
