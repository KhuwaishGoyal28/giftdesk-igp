import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { formatCurrency, formatUnits, isUuid } from '@/lib/utils'
import { ProductImage } from '@/components/ui/product-image'
import { Package, Search } from 'lucide-react'
import { sortProductCategories } from '@/lib/products/categories'
import { swatchHex } from '@/lib/products/colours'
import { MobileFilterBar } from '@/components/ui/mobile-filter-sheet'
import { ShortlistButton } from '@/components/portal/shortlist-button'
import { SiteBanners } from '@/components/site/site-banners'
import { BUDGET_PRESETS, budgetLabel, budgetRange } from '@/lib/catalogue/budget'

const PAGE_SIZE = 24

/** PostgREST `or=` filters are comma/parenthesis delimited, so strip those. */
function sanitiseSearch(value: string) {
  return value.replace(/[,()*]/g, ' ').trim().slice(0, 80)
}

export default async function PortalCataloguePage({
  searchParams,
}: {
  searchParams: Promise<{ campaign?: string; q?: string; category?: string; type?: string; min?: string; max?: string; sort?: string; page?: string }>
}) {
  const { campaign: campaignFilter, q = '', category = '', type = '', min: minRaw, max: maxRaw, sort = 'name', page = '1' } = await searchParams
  const supabase = await createClient()
  const { data: companyId } = await supabase.rpc('client_company_id')

  // Old campaign links (?campaign=<id>) now open that catalogue.
  if (campaignFilter && isUuid(campaignFilter)) redirect(`/portal/catalogues/${campaignFilter}`)

  // Default: the client's own gift catalogue.
  //
  // Everything is read through public.client_products, a definer view that resolves
  // the caller's company server-side and returns only the products that company may
  // see. Search, filtering, sorting, pagination and the total count all run inside
  // that boundary, so nothing outside the client's catalogue can leak through them.
  const currentPage = Math.max(1, Number.parseInt(page, 10) || 1)
  const from = (currentPage - 1) * PAGE_SIZE
  const search = sanitiseSearch(q)
  const categoryFilter = isUuid(category) ? category : ''
  const typeFilter = isUuid(type) ? type : ''
  // Budget per piece: only products whose (B2B) price falls inside the range are shown.
  const { min: minPrice, max: maxPrice } = budgetRange(minRaw, maxRaw)

  let query = supabase.from('client_products').select('*', { count: 'exact' })

  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%,sku.ilike.%${search}%`)
  }
  if (categoryFilter) {
    query = query.eq('category_id', categoryFilter)
  }
  if (typeFilter) query = query.eq('subcategory_id', typeFilter)
  if (minPrice !== null) query = query.gte('price', minPrice)
  if (maxPrice !== null) query = query.lte('price', maxPrice)

  if (sort === 'price_low') query = query.order('price', { ascending: true })
  else if (sort === 'price_high') query = query.order('price', { ascending: false })
  else query = query.order('name', { ascending: true })

  const [{ data: products, count }, { data: categoryRows }] = await Promise.all([
    query.range(from, from + PAGE_SIZE - 1),
    supabase.from('client_products').select('category_id, category_name, subcategory_id, subcategory_name').not('category_id', 'is', null),
  ])

  const categories = sortProductCategories(
    Array.from(
      new Map(
        (categoryRows || [])
          .filter((r) => r.category_id && r.category_name)
          .map((r) => [r.category_id as string, r.category_name as string])
      ).entries()
    ).map(([id, name]) => ({ id, name }))
  )

  // "Shop by type": the product types (subcategories) that exist in this company's catalogue, with counts.
  const typeCounts = new Map<string, { id: string; name: string; count: number }>()
  for (const row of categoryRows || []) {
    if (!row.subcategory_id || !row.subcategory_name) continue
    if (categoryFilter && row.category_id !== categoryFilter) continue
    const entry = typeCounts.get(row.subcategory_id as string) || { id: row.subcategory_id as string, name: row.subcategory_name as string, count: 0 }
    entry.count += 1
    typeCounts.set(row.subcategory_id as string, entry)
  }
  const types = Array.from(typeCounts.values()).sort((a, b) => a.name.localeCompare(b.name))

  const total = count || 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  const productIds = (products || []).map((p) => p.id)
  const coloursByProduct = new Map<string, string[]>()
  if (productIds.length > 0) {
    const { data: variantRows } = await supabase
      .from('client_product_variants')
      .select('product_id, colour, sort_order')
      .in('product_id', productIds)
      .order('sort_order')
    for (const row of variantRows || []) {
      if (!row.colour) continue
      const list = coloursByProduct.get(row.product_id) || []
      list.push(row.colour)
      coloursByProduct.set(row.product_id, list)
    }
  }

  // The shortlist is shared by everyone in the company.
  const shortlistedProductIds = new Set<string>()
  if (productIds.length > 0) {
    const { data: shortlistRows } = await supabase
      .from('company_product_interests')
      .select('product_id')
      .eq('company_id', companyId)
      .is('variant_id', null)
      .in('product_id', productIds)
    for (const row of shortlistRows || []) shortlistedProductIds.add(row.product_id as string)
  }

  const hrefWith = (changes: Record<string, string | number | null>) => {
    const params = new URLSearchParams()
    const current: Record<string, string | number | null> = {
      q: q || null,
      category: categoryFilter || null,
      type: typeFilter || null,
      min: minPrice,
      max: maxPrice,
      sort: sort && sort !== 'name' ? sort : null,
    }
    for (const [key, value] of Object.entries({ ...current, ...changes })) {
      if (value !== null && value !== undefined && value !== '') params.set(key, String(value))
    }
    const qs = params.toString()
    return `/portal/catalogue${qs ? `?${qs}` : ''}`
  }
  const pageHref = (nextPage: number) => hrefWith({ page: nextPage > 1 ? nextPage : null })
  const activeBudget = budgetLabel(minPrice, maxPrice)

  const preserveParams = {
    ...(q ? { q } : {}),
    // The product type is not kept when the category changes: it may not exist in the new category.
    ...(minPrice !== null ? { min: String(minPrice) } : {}),
    ...(maxPrice !== null ? { max: String(maxPrice) } : {}),
  }

  return (
    <div className="space-y-6">
      <SiteBanners surface="portal" />
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Explore gifts</h1>
        <p className="mt-1 text-sm text-gray-500">Curated corporate gifting for your team, ready to personalise.</p>
      </div>

      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <form className="flex w-full gap-2">
          {categoryFilter ? <input type="hidden" name="category" value={categoryFilter} /> : null}
          {typeFilter ? <input type="hidden" name="type" value={typeFilter} /> : null}
          {minPrice !== null ? <input type="hidden" name="min" value={minPrice} /> : null}
          {maxPrice !== null ? <input type="hidden" name="max" value={maxPrice} /> : null}
          {sort && sort !== 'name' ? <input type="hidden" name="sort" value={sort} /> : null}
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              name="q"
              defaultValue={q}
              placeholder="Search gifts"
              className="min-h-10 w-full rounded-lg border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm focus:outline-none focus:ring-1 focus:ring-[#9C7A33]"
            />
          </div>
          <button
            type="submit"
            className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg bg-[#9C7A33] px-3 text-xs font-semibold text-white hover:bg-[#7C6224]"
          >
            Search
          </button>
        </form>

        <MobileFilterBar
          pathname="/portal/catalogue"
          preserveParams={preserveParams}
          fields={[
            {
              key: 'sort',
              label: 'Sort',
              value: sort === 'name' ? '' : sort,
              emptyLabel: 'A–Z',
              options: [
                { value: '', label: 'A–Z' },
                { value: 'price_low', label: 'Price: low to high' },
                { value: 'price_high', label: 'Price: high to low' },
              ],
            },
            {
              key: 'category',
              label: 'Category',
              value: categoryFilter,
              emptyLabel: 'All products',
              options: [
                { value: '', label: 'All products' },
                ...categories.map((item) => ({ value: item.id, label: item.name })),
              ],
            },
          ]}
        />
      </div>

      {/* Budget per piece: presets plus a custom min / max. */}
      <div className="space-y-3 rounded-xl border border-gray-200 bg-white p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Budget per piece</span>
          {BUDGET_PRESETS.map((preset) => {
            const active = preset.min === minPrice && preset.max === maxPrice
            return (
              <Link
                key={preset.label}
                href={active ? hrefWith({ min: null, max: null }) : hrefWith({ min: preset.min, max: preset.max })}
                aria-current={active ? 'true' : undefined}
                className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${active ? 'border-[#9C7A33] bg-[#9C7A33] text-white hover:text-white' : 'border-gray-200 text-gray-700 hover:border-[#9C7A33]'}`}
              >
                {preset.label}
              </Link>
            )
          })}
        </div>
        <form className="flex flex-wrap items-end gap-2" aria-label="Custom budget">
          {q ? <input type="hidden" name="q" value={q} /> : null}
          {categoryFilter ? <input type="hidden" name="category" value={categoryFilter} /> : null}
          {typeFilter ? <input type="hidden" name="type" value={typeFilter} /> : null}
          {sort && sort !== 'name' ? <input type="hidden" name="sort" value={sort} /> : null}
          <label className="text-xs text-gray-600">
            Min ₹
            <input name="min" inputMode="numeric" defaultValue={minPrice ?? ''} placeholder="0" className="ml-1 mt-1 block w-24 rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm" />
          </label>
          <label className="text-xs text-gray-600">
            Max ₹
            <input name="max" inputMode="numeric" defaultValue={maxPrice ?? ''} placeholder="Any" className="ml-1 mt-1 block w-24 rounded-lg border border-gray-200 bg-gray-50 px-2 py-2 text-sm" />
          </label>
          <button type="submit" className="inline-flex min-h-9 items-center rounded-lg border border-[#9C7A33] px-3 text-xs font-semibold text-[#9C7A33] hover:bg-[#FBF8F3]">
            Apply budget
          </button>
          {activeBudget ? (
            <Link href={hrefWith({ min: null, max: null })} className="text-xs font-semibold text-gray-500 hover:underline">
              Clear {activeBudget}
            </Link>
          ) : null}
        </form>
        {types.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500">Shop by type</span>
            {types.map((t) => {
              const active = t.id === typeFilter
              return (
                <Link
                  key={t.id}
                  href={hrefWith({ type: active ? null : t.id })}
                  aria-current={active ? 'true' : undefined}
                  className={`inline-flex min-h-8 items-center rounded-full border px-3 text-xs font-medium ${active ? 'border-[#9C7A33] bg-[#9C7A33] text-white hover:text-white' : 'border-gray-200 text-gray-700 hover:border-[#9C7A33]'}`}
                >
                  {t.name}
                  <span className={`ml-1.5 text-[10px] ${active ? 'text-white/80' : 'text-gray-400'}`}>{t.count}</span>
                </Link>
              )
            })}
          </div>
        ) : null}
      </div>

      {!products?.length ? (
        <EmptyState
          title={activeBudget ? `No gifts in ${activeBudget}` : 'No gifts match your search'}
          body={activeBudget ? 'Try a wider budget, or clear the budget to see everything available to you.' : 'Try a different search term or clear the filters to see everything available to you.'}
        />
      ) : (
        <>
          <p className="text-xs text-gray-500">
            Showing {from + 1}–{Math.min(from + PAGE_SIZE, total)} of {total}
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <article
                key={product.id}
                className="flex flex-col overflow-hidden rounded-lg border border-gray-200 bg-white transition-all hover:border-[var(--color-primary)] hover:shadow-sm"
              >
                <Link href={`/portal/catalogue/product/${product.id}`} className="block">
                  <div className="relative aspect-square border-b border-gray-100 bg-[#F5F7FA]">
                    <ProductImage src={product.image_url} alt={product.name} size="md" className="absolute inset-0 h-full w-full" />
                  </div>
                </Link>
                <div className="flex flex-1 flex-col justify-between space-y-3 p-4 sm:p-5">
                  <div>
                    {product.category_name && (
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)]">
                        {product.category_name}
                      </p>
                    )}
                    <Link href={`/portal/catalogue/product/${product.id}`}>
                      <h3 className="mt-1 line-clamp-1 text-sm font-semibold text-gray-900 hover:text-[#9C7A33]">{product.name}</h3>
                    </Link>
                    <p className="mt-1 line-clamp-2 text-xs text-gray-500">{product.description || ''}</p>
                  </div>
                  <div className="space-y-3 border-t border-gray-100 pt-3">
                    <div>
                      <p className="text-base font-semibold text-gray-900">{formatCurrency(product.price)}</p>
                      <p className="text-[10px] text-gray-400">MOQ: {formatUnits(product.moq ?? 1)}</p>
                      {(coloursByProduct.get(product.id)?.length || 0) > 1 && (
                        <div className="mt-1.5 flex items-center gap-1">
                          {coloursByProduct.get(product.id)!.slice(0, 6).map((colour, i) => (
                            <span
                              key={`${colour}-${i}`}
                              className="h-2.5 w-2.5 rounded-full border border-black/10"
                              style={{ backgroundColor: swatchHex(colour) || '#E2E8F0' }}
                              title={colour}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                    <ShortlistButton productId={product.id} shortlisted={shortlistedProductIds.has(product.id)} />
                  </div>
                </div>
              </article>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-2">
              {currentPage > 1 ? (
                <Link
                  href={pageHref(currentPage - 1)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#9C7A33] hover:bg-[#F5F7FA] sm:flex-none"
                >
                  Previous
                </Link>
              ) : (
                <span className="flex-1 sm:flex-none" />
              )}
              <span className="text-xs text-gray-500">
                Page {currentPage} of {totalPages}
              </span>
              {currentPage < totalPages ? (
                <Link
                  href={pageHref(currentPage + 1)}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-lg bg-[#9C7A33] px-3 text-xs font-semibold text-white hover:bg-[#7C6224] sm:flex-none"
                >
                  Next
                </Link>
              ) : (
                <span className="flex-1 sm:flex-none" />
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-12 text-center">
      <Package className="mx-auto mb-3 h-10 w-10 text-gray-300" />
      <p className="text-sm font-semibold text-gray-700">{title}</p>
      <p className="mt-1 text-xs text-gray-400">{body}</p>
    </div>
  )
}
