import { getProfile } from '@/lib/auth'
import { landingPathForRole } from '@/lib/safe-next'
import { StoreHeader } from '@/components/store/store-header'
import { StoreFooter } from '@/components/store/store-footer'
import { CartToast } from '@/components/site/cart-toast'
import { ConciergeButton } from '@/components/site/concierge-button'
import { filterProductsForMode, getPublicCatalogueProducts } from '@/lib/catalogue/products'
import { lineOf, summariseLines } from '@/lib/catalogue/product-lines'
import { getGiftMode } from '@/lib/site/gift-mode-server'
import type { GiftMode } from '@/lib/site/gift-mode'
import { corporatePriceView } from '@/lib/site/corporate-prices'
import { CorporatePricePrompt } from '@/components/store/corporate-price-prompt'
import { QuoteSideTab } from '@/components/store/quote-side-tab'
import { getStorefrontContent } from '@/lib/site/storefront-content-server'

export async function SiteShell({
  children,
  mode: forcedMode,
}: {
  children: React.ReactNode
  /** Pages that belong to one mode pass it; shared pages fall back to the remembered cookie. */
  mode?: GiftMode
}) {
  const profile = await getProfile()
  const isClient = profile?.role === 'client_admin' || profile?.role === 'client_user'
  const workspaceHref = profile ? (isClient ? '/portal/catalogue' : landingPathForRole(profile.role)) : null
  const workspaceLabel = profile ? (isClient ? 'Client portal' : 'Workspace') : null
  const [allProducts, cookieMode, storefront] = await Promise.all([getPublicCatalogueProducts(), getGiftMode(), getStorefrontContent()])
  const mode = forcedMode ?? cookieMode
  const products = filterProductsForMode(allProducts, mode)
  const priceView = mode === 'corporate' ? await corporatePriceView() : null
  const lines = summariseLines(products, 0).map((line) => ({ key: line.key, label: line.label, count: line.count, group: line.group }))
  // Category tree for the navbar: each catalogue category with the product ranges found inside it (from live data).
  const tree = new Map<string, { id: string; name: string; image: string | null; subs: Map<string, { key: string; label: string; image: string | null }> }>()
  for (const product of products) {
    if (!product.category_id || !product.category_name) continue
    const node = tree.get(product.category_id) || { id: product.category_id, name: product.category_name, image: null, subs: new Map() }
    if (!node.image && product.image_url) node.image = product.image_url
    const line = lineOf(product)
    if (line && !node.subs.has(line.key)) node.subs.set(line.key, { key: line.key, label: line.label, image: product.image_url })
    tree.set(product.category_id, node)
  }
  const lineOrder = new Map(lines.map((line, i) => [line.key, i]))
  const categories = [...tree.values()]
    .map((node) => ({ id: node.id, name: node.name, image: node.image, subs: [...node.subs.values()].sort((a, b) => (lineOrder.get(a.key) ?? 99) - (lineOrder.get(b.key) ?? 99)) }))
    // Hampers & Gift Sets first, then the rest in the order their ranges appear.
    .sort((a, b) => (lineOrder.get(a.subs[0]?.key || '') ?? 99) - (lineOrder.get(b.subs[0]?.key || '') ?? 99) || a.name.localeCompare(b.name))

  return (
    <div className="store-skin min-h-screen">
      <StoreHeader workspaceHref={workspaceHref} workspaceLabel={workspaceLabel} lines={lines} categories={categories} initialMode={mode} />
      <main>{children}</main>
      <StoreFooter workspaceHref={workspaceHref} workspaceLabel={workspaceLabel} mode={mode} lines={lines} contacts={storefront.contacts} />
      <CartToast />
      <ConciergeButton />
      {mode === 'corporate' ? <QuoteSideTab /> : null}
      {priceView?.kind === 'hidden' ? <CorporatePricePrompt reason={priceView.reason} /> : null}
    </div>
  )
}
