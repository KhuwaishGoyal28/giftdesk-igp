import { getProfile, type ProfileSession } from '@/lib/auth'

/**
 * Corporate Gifts (B2B) is login-first for prices and quotations, but signed-out visitors can still see
 * server-rendered product names and images (no prices, including no B2B prices). Linked company users are
 * sent to their portal catalogue, where they see their prices. Unlinked signed-in clients stay on the
 * public teaser and use the access-pending path in the portal.
 *
 * CORPORATE_CATALOGUE_PUBLIC is no longer consulted: this is the default, and no env var is required.
 */
export function corporateLoginRequired(): boolean {
  return true
}

export type CorporateViewer =
  | { kind: 'anonymous' }
  | { kind: 'staff'; profile: ProfileSession }
  | { kind: 'client'; profile: ProfileSession }

export async function corporateViewer(): Promise<CorporateViewer> {
  const profile = await getProfile()
  if (!profile) return { kind: 'anonymous' }
  if (profile.role === 'client_admin' || profile.role === 'client_user') return { kind: 'client', profile }
  return { kind: 'staff', profile }
}

export function isLinkedCorporateClient(viewer: CorporateViewer): boolean {
  return viewer.kind === 'client' && Boolean(viewer.profile.company_id)
}

/** Hide prices on public corporate pages. Linked clients are redirected to the portal; staff may see list prices. */
export function shouldHideCorporatePrices(viewer: CorporateViewer): boolean {
  return viewer.kind !== 'staff'
}

/** Sign-in page for corporate visitors, returning them to `next` (a portal path) afterwards. */
export function corporateLoginHref(next = '/portal/catalogue') {
  return `/login?corporate=1&next=${encodeURIComponent(next)}`
}

/** Public corporate pages (names and images) are always viewable; used for metadata and sitemaps. */
export async function canViewCorporateCatalogue(): Promise<boolean> {
  return true
}

/**
 * Guard for a public corporate catalogue page. Everyone may view it; what differs is the price shown
 * (see lib/site/corporate-prices.ts): none when signed out, the company's own prices once a linked client signs in.
 * `portalPath` is kept for callers; linked clients are no longer sent to the portal.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function guardCorporatePage(portalPath = '/portal/catalogue'): Promise<CorporateViewer> {
  return corporateViewer()
}

/**
 * Copies of the products with price and MRP removed. Use before handing products to any client component on a page
 * where prices are hidden: hiding them in the UI is not enough, because client-component props are sent to the browser.
 */
export function withoutPrices<T extends { price: number | null; mrp: number | null }>(products: T[]): T[] {
  return products.map((product) => ({ ...product, price: null, mrp: null }))
}
