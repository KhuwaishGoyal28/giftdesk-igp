import { imageFolder, PRODUCT_LINES } from '@/lib/catalogue/product-lines'

/**
 * The one place that says which picture goes where on the storefront.
 *
 * Every hero slide, occasion tile, category placeholder and corporate visual is looked up here by key; components never
 * hard-code an image path. Files under public/placeholders/ are PLACEHOLDER art from the UI upgrade pack (see
 * IMAGE-BRIEF in the pack). Each entry may name a `fallback`: the picture the site used before, shown automatically
 * if the placeholder file is missing or fails to load, so swapping files in and out never breaks a page.
 *
 * Real catalogue photos always win: a product with its own photo shows that photo; the product placeholders here are
 * used only when a product has no photo or its photo cannot be loaded.
 *
 * Safe to import from server and client components.
 */
export type MediaEntry = {
  src: string
  /** Shown if `src` is missing or fails to load. */
  fallback: string | null
  width: number
  height: number
  /** Describes what the placeholder file shows. Update it when the file is replaced. */
  alt?: string
}

const P = '/placeholders'
const hero = (name: string, fallback: string | null, alt: string): MediaEntry => ({ src: `${P}/heroes/${name}.webp`, fallback, width: 2880, height: 1234, alt })
const occasion = (name: string, fallback: string | null = null): MediaEntry => ({ src: `${P}/occasions/${name}.webp`, fallback, width: 900, height: 1200 })
const product = (name: string): MediaEntry => ({ src: `${P}/products/${name}.webp`, fallback: null, width: 1200, height: 1200 })
const corporate = (name: string, fallback: string | null): MediaEntry => ({ src: `${P}/corporate/${name}.webp`, fallback, width: 1600, height: 1200 })
const site = (path: string, width: number, height: number): MediaEntry => ({ src: path, fallback: null, width, height })

export const MEDIA = {
  heroes: {
    'personal-keepsakes': hero('personal-keepsakes', '/site/hero/p-personal.webp', 'A cognac leather diary with a gold monogram, a pen, a leather keychain and a small cream gift box on a walnut desk'),
    'personal-festive': hero('personal-festive', '/site/hero/p-festive.webp', 'An open black hamper with jars of dry fruits, a box of sweets and lit brass diyas'),
    'personal-thank-you': hero('personal-thank-you', '/site/hero/p-thanks.webp', 'A cream gift box with a mug, a scented candle, a blank note card and dried roses'),
    'personal-gift-sets': hero('personal-gift-sets', '/site/hero/p-hamper.webp', 'Three open gift boxes holding notebooks, pens, a steel bottle, a tumbler, a keychain, a card holder and a mug'),
    'corporate-welcome-kit': hero('corporate-welcome-kit', '/site/hero/c-welcome.webp', 'An open black welcome kit with a steel bottle, notebook, pen, mug, lanyard and tote'),
    // Until their own photos arrive, these three corporate slides reuse the keepsakes, festive and gift-sets photos.
    'corporate-client-appreciation': hero('corporate-client-appreciation', '/site/hero/c-clients.webp', 'A cognac leather diary with a gold monogram, a pen, a leather keychain and a small cream gift box on a walnut desk'),
    'corporate-festive-bulk': hero('corporate-festive-bulk', '/site/hero/c-festive.webp', 'An open black hamper with jars of dry fruits, a box of sweets and lit brass diyas'),
    'corporate-events': hero('corporate-events', '/site/hero/c-corporate.webp', 'Three open gift boxes holding notebooks, pens, a steel bottle, a tumbler, a keychain, a card holder and a mug'),
  },
  occasions: {
    'new-arrivals': occasion('new-arrivals'),
    birthday: occasion('birthday', '/site/hero/p-hamper.webp'),
    anniversary: occasion('anniversary', '/site/personalise-diary.webp'),
    housewarming: occasion('housewarming', '/site/hero/p-hamper.webp'),
    'thank-you': occasion('thank-you', '/site/hero/p-thanks.webp'),
    'self-care-wellness': occasion('self-care-wellness'),
    'gift-sets': occasion('gift-sets', '/site/hero/p-hamper.webp'),
    'eco-gifts': occasion('eco-gifts'),
    'employee-onboarding': occasion('employee-onboarding', '/site/hero/c-welcome.webp'),
    'client-appreciation': occasion('client-appreciation', '/site/hero/c-clients.webp'),
    'work-anniversary': occasion('work-anniversary'),
    'conferences-events': occasion('conferences-events', '/site/hero/c-corporate.webp'),
  },
  products: {
    'set-3-in-1': product('set-3-in-1'),
    'set-4-in-1': product('set-4-in-1'),
    'set-5-in-1': product('set-5-in-1'),
    'set-6-7-in-1': product('set-6-7-in-1'),
    bottle: product('bottle'),
    mug: product('mug'),
    diary: product('diary'),
    'eco-notebook': product('eco-notebook'),
    gadget: product('gadget'),
    'desk-stand': product('desk-stand'),
    'card-holder': product('card-holder'),
    keychain: product('keychain'),
    hamper: product('hamper'),
    bag: product('bag'),
  },
  corporate: {
    'logo-branding': corporate('logo-branding', '/site/hero/c-corporate.webp'),
    'bulk-orders': corporate('bulk-orders', '/site/hero/c-welcome.webp'),
    'mockup-approval': corporate('mockup-approval', '/site/hero/c-corporate.webp'),
  },
  /** Existing site art that has no placeholder counterpart (kept here so no component hard-codes a path). */
  site: {
    'personalise-diary': site('/site/personalise-diary.webp', 792, 597),
    logo: site('/logo.png', 600, 600),
  },
} as const

export type MediaGroup = keyof typeof MEDIA
export type HeroKey = keyof typeof MEDIA.heroes
export type OccasionKey = keyof typeof MEDIA.occasions
export type ProductPlaceholderKey = keyof typeof MEDIA.products
export type CorporateKey = keyof typeof MEDIA.corporate

export function media<G extends MediaGroup>(group: G, key: keyof (typeof MEDIA)[G]): MediaEntry {
  return MEDIA[group][key] as MediaEntry
}

/** A cream (#EFE6D7) blur shown while an image loads — use as next/image `blurDataURL` with `placeholder="blur"`. */
export const CREAM_BLUR =
  'data:image/svg+xml;base64,' +
  // <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#EFE6D7"/></svg>
  'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI4IiBoZWlnaHQ9IjgiPjxyZWN0IHdpZHRoPSI4IiBoZWlnaHQ9IjgiIGZpbGw9IiNFRkU2RDciLz48L3N2Zz4='

/** Product range (lib/catalogue/product-lines.ts) → placeholder key. */
const LINE_PLACEHOLDER: Record<string, ProductPlaceholderKey> = {
  'sets-3': 'set-3-in-1',
  'sets-4': 'set-4-in-1',
  'sets-5': 'set-5-in-1',
  'sets-6-7': 'set-6-7-in-1',
  bottles: 'bottle',
  mugs: 'mug',
  diaries: 'diary',
  'eco-notebooks': 'eco-notebook',
  gadgets: 'gadget',
  'desk-stands': 'desk-stand',
  'card-holders': 'card-holder',
  keychains: 'keychain',
}
const FOLDER_LINE = new Map(PRODUCT_LINES.map((line) => [line.folder, line.key]))

/**
 * Which category placeholder fits a product: by its range (photo folder) first, then by words in its name, then by
 * its catalogue category. Always returns a key, so a product never ends up as an empty box.
 */
export function productPlaceholderKey(item: { image_url?: string | null; name?: string | null; category_name?: string | null }): ProductPlaceholderKey {
  const folder = imageFolder(item.image_url)
  const line = folder ? FOLDER_LINE.get(folder) : undefined
  if (line && LINE_PLACEHOLDER[line]) return LINE_PLACEHOLDER[line]

  const name = (item.name || '').toLowerCase()
  const set = name.match(/\b([3-7])\s*in\s*1\b/)
  if (set) return set[1] === '3' ? 'set-3-in-1' : set[1] === '4' ? 'set-4-in-1' : set[1] === '5' ? 'set-5-in-1' : 'set-6-7-in-1'
  if (/bottle|flask|tumbler|sipper/.test(name)) return 'bottle'
  if (/\bmug|\bcup\b/.test(name)) return 'mug'
  if (/eco|bamboo|jute|recycled/.test(name)) return 'eco-notebook'
  if (/diary|notebook|journal|planner/.test(name)) return 'diary'
  if (/key ?chain|key ?ring/.test(name)) return 'keychain'
  if (/card ?holder|wallet/.test(name)) return 'card-holder'
  if (/stand|organi[sz]er|pen holder/.test(name)) return 'desk-stand'
  if (/bag|backpack|pouch|tote/.test(name)) return 'bag'
  if (/charger|speaker|earbud|power ?bank|gadget|usb|cable/.test(name)) return 'gadget'
  if (/hamper/.test(name)) return 'hamper'

  switch (item.category_name) {
    case 'Hampers & Gift Sets':
      return 'hamper'
    case 'Drinkware':
      return 'bottle'
    case 'Desk & Stationery':
      return 'diary'
    case 'Eco-Friendly Gifts':
      return 'eco-notebook'
    case 'Tech & Electronics':
      return 'gadget'
    case 'Bags & Travel':
      return 'bag'
    default:
      return 'hamper'
  }
}

export function productPlaceholder(item: { image_url?: string | null; name?: string | null; category_name?: string | null }): string {
  return MEDIA.products[productPlaceholderKey(item)].src
}

/** Occasion / collection slug → occasion tile image key. */
const OCCASION_BY_SLUG: Record<string, OccasionKey> = {
  'birthday-gifts': 'birthday',
  'anniversary-gifts': 'anniversary',
  'housewarming-gifts': 'housewarming',
  'thank-you-gifts': 'thank-you',
  'self-care-gifts': 'self-care-wellness',
  'sustainable-gifting': 'eco-gifts',
  'new-joiner-essentials': 'employee-onboarding',
  'employee-onboarding': 'employee-onboarding',
  'welcome-kits': 'employee-onboarding',
  'client-appreciation': 'client-appreciation',
  'executive-edit': 'client-appreciation',
  'conference-and-events': 'conferences-events',
  'work-anniversary': 'work-anniversary',
}

export function occasionMediaKey(slug: string): OccasionKey | null {
  return OCCASION_BY_SLUG[slug] || null
}

/**
 * Image for an occasion / collection tile, by the tile's slug (occasion slugs like "self-care" and collection slugs like
 * "self-care-gifts" both work). Festive tiles use the festive hero photos, cropped. Null when the map has nothing.
 */
const TILE_BY_SLUG: Record<string, MediaEntry> = {
  birthday: MEDIA.occasions.birthday,
  anniversary: MEDIA.occasions.anniversary,
  housewarming: MEDIA.occasions.housewarming,
  'thank-you': MEDIA.occasions['thank-you'],
  'self-care': MEDIA.occasions['self-care-wellness'],
  'new-arrivals': MEDIA.occasions['new-arrivals'],
  'gift-sets': MEDIA.occasions['gift-sets'],
  'eco-gifts': MEDIA.occasions['eco-gifts'],
  'employee-onboarding': MEDIA.occasions['employee-onboarding'],
  'client-appreciation': MEDIA.occasions['client-appreciation'],
  'annual-meet': MEDIA.occasions['gift-sets'],
  'conference-events': MEDIA.occasions['conferences-events'],
  'festive-gifting': MEDIA.heroes['personal-festive'],
  'festival-gifting': MEDIA.heroes['corporate-festive-bulk'],
  'work-anniversary': MEDIA.occasions['work-anniversary'],
}

export function occasionTileMedia(slug: string): MediaEntry | null {
  if (TILE_BY_SLUG[slug]) return TILE_BY_SLUG[slug]
  const key = occasionMediaKey(slug)
  return key ? MEDIA.occasions[key] : null
}

/**
 * Extra gallery slides for a product with a single photo: the category placeholder and, in corporate mode, the
 * logo-branding visual (branding is a corporate service). Each is badged so it is never mistaken for the product.
 */
export function productExtraSlides(
  item: { image_url?: string | null; name?: string | null; category_name?: string | null },
  mode: 'personalized' | 'corporate',
): { url: string; alt: string; badge: string }[] {
  const key = productPlaceholderKey(item)
  const slides = [{ url: MEDIA.products[key].src, alt: `Illustration of a ${(item.category_name || 'gift').toLowerCase()}, not a photo of this product`, badge: 'Illustration' }]
  if (mode === 'corporate') {
    slides.push({ url: MEDIA.corporate['logo-branding'].src, alt: 'Example of logo branding: a gift box with a gold logo plate on each piece', badge: 'Logo branding example' })
  }
  return slides
}
