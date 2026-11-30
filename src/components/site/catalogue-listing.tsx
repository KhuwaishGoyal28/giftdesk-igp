import { getBestsellerIds } from '@/lib/catalogue/trending-data'
import Link from 'next/link'
import { Lock, Search, X } from 'lucide-react'
import { CatalogueBrowser } from '@/components/site/catalogue-browser'
import { MobileCatalogueFilters } from '@/components/site/mobile-catalogue-filters'
import { StickySidebar } from '@/components/store/sticky-sidebar'
import { ProductImage } from '@/components/ui/product-image'
import { Container } from '@/components/store/section'
import { AutoSubmitSelect } from '@/components/store/auto-submit-select'
import { filterProductsForMode, getPublicCatalogueProducts, getPublicCategories, sanitiseCatalogueSearch } from '@/lib/catalogue/products'
import { BUDGET_BANDS } from '@/lib/catalogue/collections'
import { lineByKey, lineOf, summariseLines } from '@/lib/catalogue/product-lines'
import { applyCorporatePrices, corporateAccess, type CorporatePriceView } from '@/lib/site/corporate-prices'
import { cn, isUuid, stableShuffleKey } from '@/lib/utils'
import { catalogueBase, productHrefBase, type GiftMode } from '@/lib/site/gift-mode'

const BUDGETS = [{ id: '', label: 'Any budget' }, ...BUDGET_BANDS] as const

function parseBudget(value: string) {
  return BUDGETS.find((budget) => budget.id === value && 'min' in budget) as
    | { id: string; label: string; min: number; max: number }
    | undefined
}

export type CatalogueSearchParams = { q?: string; category?: string; budget?: string; sort?: string; line?: string }

const COPY: Record<GiftMode, { crumb: string; title: string; intro: string }> = {
  corporate: {
    crumb: 'Corporate catalogue',
    title: 'Corporate Gifts',
    intro: 'Every product can carry your branding. Shortlist what you like and request a quotation.',
  },
  personalized: {
    crumb: 'Shop gifts',
    title: 'Shop Gifts',
    intro: 'Buy online and we pack and dispatch it. For bulk quantities, send an enquiry.',
  },
}

/**
 * The public product listing, shared by the corporate catalogue (/catalogue, request-a-quote) and the personalized
 * storefront (/personalized/catalogue, buy now). Same data, filters, search and sort; only links, prices and the
 * call to action differ by mode. Filters: product range (from the catalogue's own photo folders), category, budget.
 */
export async function CatalogueListing({ mode, searchParams, priceView }: { mode: GiftMode; searchParams: CatalogueSearchParams; priceView?: CorporatePriceView }) {
  const hidePrices = mode === 'corporate' && (!priceView || priceView.kind === 'hidden')
  const { q = '', category = '', budget = '', sort = 'name', line = '' } = searchParams
  const search = sanitiseCatalogueSearch(q)
  const basePath = catalogueBase(mode)
  const [allProducts, allCategories] = await Promise.all([getPublicCatalogueProducts(), getPublicCategories()])
  const inMode = filterProductsForMode(allProducts, mode)
  // Corporate: the viewer's own corporate price (stripped entirely when hidden) before anything reaches the browser.
  const products = mode === 'corporate' ? applyCorporatePrices(inMode, priceView ?? { kind: 'hidden', reason: 'anonymous', viewer: { kind: 'anonymous' } }) : inMode
  const categoryCounts = new Map<string, number>()
  for (const product of products) {
    if (!product.category_id) continue
    categoryCounts.set(product.category_id, (categoryCounts.get(product.category_id) || 0) + 1)
  }
  // Categories with no live products are hidden from the filters (display only).
  const categories = allCategories.filter((item) => (categoryCounts.get(item.id) || 0) > 0)
  const categoryFilter = isUuid(category) ? category : ''
  // `line` is a single range (e.g. bottles) or a group: 'sets' (every gift set) / 'everyday' (every other range).
  const lineGroup = line === 'sets' || line === 'everyday' ? line : null
  const singleLine = lineByKey(line)
  const activeLine = singleLine || (lineGroup ? { key: lineGroup, label: lineGroup === 'sets' ? 'Gift Sets' : 'Everyday Gifts' } : null)
  const lineFilter = activeLine?.key || ''
  const budgetFilter = hidePrices ? undefined : parseBudget(budget)
  const budgetParam = budgetFilter ? budget : ''
  const sortBy = hidePrices && (sort === 'price_low' || sort === 'price_high') ? 'name' : sort
  const lines = summariseLines(products, 1)

  let filtered = products
  if (search) {
    const needle = search.toLowerCase()
    filtered = filtered.filter(
      (product) =>
        product.name.toLowerCase().includes(needle) ||
        product.sku.toLowerCase().includes(needle) ||
        (product.code || '').toLowerCase().includes(needle) ||
        (product.description || '').toLowerCase().includes(needle) ||
        (product.category_name || '').toLowerCase().includes(needle) ||
        (lineOf(product)?.label || '').toLowerCase().includes(needle) ||
        product.variantColours.some((colour) => colour.toLowerCase().includes(needle)),
    )
  }
  if (lineGroup) filtered = filtered.filter((product) => lineOf(product)?.group === lineGroup)
  else if (lineFilter) filtered = filtered.filter((product) => lineOf(product)?.key === lineFilter)
  if (categoryFilter) filtered = filtered.filter((product) => product.category_id === categoryFilter)
  if (budgetFilter) {
    filtered = filtered.filter((product) => {
      const price = product.price || 0
      return price >= budgetFilter.min && price < budgetFilter.max
    })
  }
  if (sortBy === 'price_low') filtered = [...filtered].sort((a, b) => (a.price || 0) - (b.price || 0))
  else if (sortBy === 'price_high') filtered = [...filtered].sort((a, b) => (b.price || 0) - (a.price || 0))
  else if (sortBy === 'newest') {
    filtered = [...filtered].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')) || a.name.localeCompare(b.name))
  } else {
    // Stable shuffle (seeded by id) so the default order mixes ranges but never jumps between visits.
    filtered = [...filtered].sort((a, b) => stableShuffleKey(a.id) - stableShuffleKey(b.id))
  }

  const hrefFor = (overrides: Record<string, string>) => {
    const params = new URLSearchParams()
    if (search) params.set('q', search)
    if (lineFilter) params.set('line', lineFilter)
    if (categoryFilter) params.set('category', categoryFilter)
    if (budgetParam) params.set('budget', budgetParam)
    if (sortBy && sortBy !== 'name') params.set('sort', sortBy)
    Object.entries(overrides).forEach(([key, value]) => {
      if (value) params.set(key, value)
      else params.delete(key)
    })
    const qs = params.toString()
    return `${basePath}${qs ? `?${qs}` : ''}`
  }

  const budgetChips = [{ id: '', label: 'Any budget' }, ...BUDGET_BANDS.map(({ id, label }) => ({ id, label }))]
  const activeCategoryName = categories.find((item) => item.id === categoryFilter)?.name
  const activeBudgetLabel = budgetChips.find((item) => item.id === budgetParam && item.id)?.label
  const title = activeLine?.label || activeCategoryName || (search ? `Results for “${search}”` : COPY[mode].title)
  const pills = [
    activeLine ? { label: activeLine.label, href: hrefFor({ line: '' }) } : null,
    activeCategoryName ? { label: activeCategoryName, href: hrefFor({ category: '' }) } : null,
    activeBudgetLabel ? { label: activeBudgetLabel, href: hrefFor({ budget: '' }) } : null,
    search ? { label: `“${search}”`, href: hrefFor({ q: '' }) } : null,
  ].filter(Boolean) as { label: string; href: string }[]

  const sideLink = (active: boolean) =>
    cn('flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors', active ? 'bg-[var(--rg-ink)] text-white' : 'text-[var(--rg-ink)] hover:bg-[var(--rg-sand)]')

  return (
    <>
      <div className="border-b border-[var(--rg-line)] bg-white">
        <Container className="py-4 sm:py-8">
          <nav aria-label="Breadcrumb" className="text-[12.5px] text-[var(--rg-muted)]">
            <Link href={mode === 'personalized' ? '/personalized' : '/home'} className="hover:text-[var(--rg-ink)]">Home</Link>
            <span className="mx-2">/</span>
            <Link href={basePath} className="hover:text-[var(--rg-ink)]">{COPY[mode].crumb}</Link>
            {activeLine || activeCategoryName ? (
              <>
                <span className="mx-2">/</span>
                <span className="text-[var(--rg-ink)]">{activeLine?.label || activeCategoryName}</span>
              </>
            ) : null}
          </nav>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-3 sm:mt-3 sm:gap-4">
            <div>
              <h1 className="font-serif text-[26px] leading-tight text-[var(--rg-ink)] sm:text-[38px]">{title}</h1>
              <p className="mt-1.5 max-w-2xl text-[14px] text-[var(--rg-muted)]">
                <span className="font-medium text-[var(--rg-ink)]">{filtered.length}</span> {filtered.length === 1 ? 'gift' : 'gifts'}<span className="hidden sm:inline"> · {COPY[mode].intro}</span>
              </p>
            </div>
            {hidePrices ? (
              <Link href={`/login?corporate=1&next=${encodeURIComponent(hrefFor({}))}`} className="inline-flex items-center gap-2 rounded-full bg-[var(--rg-ink)] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-[var(--rg-ink-2)]">
                <Lock size={14} /> Sign in to see prices
              </Link>
            ) : null}
          </div>

          {/* Range chips with photos */}
          <div className="rg-scroll -mx-4 mt-4 flex gap-2.5 sm:mt-6 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
            <Link href={hrefFor({ line: '', category: '' })} className={cn('flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-[13px] transition', !lineFilter ? 'border-[var(--rg-ink)] bg-[var(--rg-ink)] text-white' : 'border-[var(--rg-line)] bg-white text-[var(--rg-ink)] hover:border-[var(--rg-ink)]')}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--rg-gold-soft)] text-[11px] font-medium text-[var(--rg-ink)]">All</span>
              All ranges
            </Link>
            {lines.map((l) => (
              <Link key={l.key} href={hrefFor({ line: l.key === lineFilter ? '' : l.key, category: '' })} className={cn('flex shrink-0 items-center gap-2 rounded-full border py-1.5 pl-1.5 pr-4 text-[13px] transition', l.key === lineFilter ? 'border-[var(--rg-ink)] bg-[var(--rg-ink)] text-white' : 'border-[var(--rg-line)] bg-white text-[var(--rg-ink)] hover:border-[var(--rg-ink)]')}>
                <span className="relative h-8 w-8 overflow-hidden rounded-full bg-[var(--rg-sand)]">
                  {l.samples[0] ? <ProductImage thumb src={l.samples[0].image_url} alt="" size="sm" fit="cover" sizes="32px" className="absolute inset-0 h-full w-full" /> : null}
                </span>
                {l.short}
              </Link>
            ))}
          </div>
        </Container>
      </div>

      <Container className="pb-8 pt-1 sm:pb-10 lg:pt-10">
        <div className="grid gap-8 lg:grid-cols-[15.5rem_minmax(0,1fr)] xl:gap-10">
          {/* Sidebar filters (desktop) */}
          <StickySidebar>
            <form action={basePath} className="relative">
              {lineFilter ? <input type="hidden" name="line" value={lineFilter} /> : null}
              {categoryFilter ? <input type="hidden" name="category" value={categoryFilter} /> : null}
              {budgetParam ? <input type="hidden" name="budget" value={budgetParam} /> : null}
              {sortBy !== 'name' ? <input type="hidden" name="sort" value={sortBy} /> : null}
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--rg-muted)]" />
              <input name="q" defaultValue={search} placeholder="Search in results" aria-label="Search products" className="h-10 w-full rounded-full border border-[var(--rg-line)] bg-white pl-9 pr-3 text-[13.5px] outline-none focus:border-[var(--rg-gold-2)]" />
            </form>

            <div className="mt-6">
              <p className="px-3 text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">Category</p>
              <nav className="mt-2 space-y-0.5">
                <Link href={hrefFor({ category: '', line: '' })} className={sideLink(!categoryFilter && !lineFilter)}>
                  <span>All categories</span>
                </Link>
                {categories.map((item) => (
                  <Link key={item.id} href={hrefFor({ category: item.id === categoryFilter ? '' : item.id, line: '' })} className={sideLink(categoryFilter === item.id)}>
                    <span className="truncate">{item.name}</span>
                  </Link>
                ))}
              </nav>
            </div>

            {hidePrices ? null : (
              <div className="mt-6">
                <p className="px-3 text-[11px] font-medium uppercase tracking-[0.2em] text-[var(--rg-gold-ink)]">Price per piece</p>
                <nav className="mt-2 space-y-0.5">
                  {budgetChips.map((item) => (
                    <Link key={item.id || 'any'} href={hrefFor({ budget: item.id === budgetParam ? '' : item.id })} className={sideLink(budgetParam === item.id)}>
                      <span>{item.label}</span>
                    </Link>
                  ))}
                </nav>
              </div>
            )}

            {pills.length ? (
              <Link href={basePath} className="mt-6 block px-3 text-[13px] font-medium text-[var(--rg-berry)] hover:underline">
                Clear all filters
              </Link>
            ) : null}
          </StickySidebar>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {pills.map((pill) => (
                  <Link key={pill.label} href={pill.href} className="inline-flex items-center gap-1.5 rounded-full bg-[var(--rg-sand)] px-3 py-1.5 text-[12.5px] text-[var(--rg-ink)] hover:bg-[var(--rg-gold-soft)]" aria-label={`Remove filter ${pill.label}`}>
                    {pill.label} <X size={13} />
                  </Link>
                ))}
              </div>
              <form action={basePath} className="hidden items-center gap-2 lg:flex">
                {search ? <input type="hidden" name="q" value={search} /> : null}
                {lineFilter ? <input type="hidden" name="line" value={lineFilter} /> : null}
                {categoryFilter ? <input type="hidden" name="category" value={categoryFilter} /> : null}
                {budgetParam ? <input type="hidden" name="budget" value={budgetParam} /> : null}
                <label className="flex items-center gap-2 text-[13px] text-[var(--rg-muted)]">
                  Sort by
                  <AutoSubmitSelect name="sort" defaultValue={sortBy} aria-label="Sort products" className="h-10 rounded-full border border-[var(--rg-line)] bg-white px-3 text-[13px] text-[var(--rg-ink)] outline-none">
                    <option value="name">Recommended</option>
                    <option value="newest">Newest first</option>
                    {hidePrices ? null : (
                      <>
                        <option value="price_low">Price: low to high</option>
                        <option value="price_high">Price: high to low</option>
                      </>
                    )}
                  </AutoSubmitSelect>
                </label>
                <noscript><button type="submit" className="h-10 rounded-full bg-[var(--rg-ink)] px-4 text-[13px] font-medium text-white">Apply</button></noscript>
              </form>
            </div>

            <MobileCatalogueFilters
              categories={categories}
              categoryFilter={categoryFilter}
              budget={hidePrices ? '' : budgetParam}
              budgetChips={hidePrices ? [] : budgetChips}
              search={search}
              sort={sortBy}
              categoryCounts={Object.fromEntries(categoryCounts)}
              productTotal={products.length}
              resultCount={filtered.length}
              basePath={basePath}
              hidePrices={hidePrices}
              preserve={{ line: lineFilter }}
            />

            <div className="mt-4 lg:mt-6">
              {filtered.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--rg-line)] bg-white px-6 py-16 text-center">
                  <p className="font-serif text-[24px] text-[var(--rg-ink)]">No gifts match these filters</p>
                  <p className="mt-2 text-[14px] text-[var(--rg-muted)]">Try removing a filter, or tell us what you are looking for and we will source it.</p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <Link href={basePath} className="rounded-full bg-[var(--rg-ink)] px-5 py-2.5 text-[13px] font-medium text-white">See all gifts</Link>
                    <Link href="/request-quote" className="rounded-full border border-[var(--rg-line)] bg-white px-5 py-2.5 text-[13px] font-medium text-[var(--rg-ink)]">Send a requirement</Link>
                  </div>
                </div>
              ) : (
                <CatalogueBrowser bestsellerIds={await getBestsellerIds().catch(() => [] as string[])}
                  products={filtered}
                  hrefBase={productHrefBase(mode)}
                  purchasable={mode === 'personalized'}
                  hidePrices={hidePrices}
                  quoteAccess={corporateAccess(priceView)}
                  returnTo={hrefFor({})}
                />
              )}
            </div>
          </div>
        </div>
      </Container>
    </>
  )
}
