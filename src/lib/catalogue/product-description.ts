import { lineOf } from '@/lib/catalogue/product-lines'

/**
 * Product descriptions for the storefront.
 *
 * Most catalogue rows have no description yet (only the notebook diaries do). When a product has its own description
 * it is always used as is. Otherwise a short description is GENERATED here from facts already in the record: the
 * product range (its photo folder), its category and its colour variants. The wording per range is editorial copy
 * written for the site; it names no materials, sizes, ratings or customer claims. Replace it by filling the
 * product's description in the CRM — that text wins automatically.
 */
export type DescriptionSource = 'catalogue' | 'generated'

const PIECES: Record<string, string> = { 'sets-3': 'three', 'sets-4': 'four', 'sets-5': 'five', 'sets-6-7': 'six or seven' }

const RANGE_COPY: Record<string, (category: string) => string> = {
  bottles: (c) => `A bottle from our ${c} range, easy to carry from the desk to the bag and back.`,
  mugs: (c) => `A mug from our ${c} range, made for the everyday cup of coffee or tea.`,
  diaries: (c) => `A notebook diary from our ${c} range, for everyday notes and plans.`,
  'eco-notebooks': (c) => `A notebook from our ${c} range, for everyday notes with a lighter footprint.`,
  gadgets: (c) => `A handy gadget from our ${c} range, useful on the desk and on the move.`,
  'desk-stands': (c) => `A wooden desk stand from our ${c} range that keeps the essentials in one place.`,
  'card-holders': (c) => `A card holder from our ${c} range, slim enough to carry every day.`,
  keychains: (c) => `A keychain from our ${c} range: a small gift that gets used every single day.`,
}

function listColours(colours: string[]): string {
  if (colours.length <= 1) return colours.join('')
  return `${colours.slice(0, -1).join(', ')} and ${colours[colours.length - 1]}`
}

export function describeProduct(product: {
  description: string | null
  image_url: string | null
  category_name: string | null
  variantColours?: string[]
}): { text: string; source: DescriptionSource } {
  const own = (product.description || '').trim()
  if (own) return { text: own, source: 'catalogue' }

  const line = lineOf(product)
  const category = product.category_name || 'gifting'
  const parts: string[] = []
  if (line && PIECES[line.key]) {
    parts.push(`A ${line.singular.toLowerCase().replace(' gift set', '')} gift set from our ${category} range: ${PIECES[line.key]} pieces packed together in one gift box, ready to give.`)
  } else if (line && RANGE_COPY[line.key]) {
    parts.push(RANGE_COPY[line.key](category))
  } else {
    parts.push(`A gift from our ${category} range.`)
  }
  const colours = (product.variantColours || []).filter(Boolean)
  if (colours.length) parts.push(`Available in ${listColours(colours)}.`)
  parts.push('Packed gift-ready.')
  return { text: parts.join(' '), source: 'generated' }
}
