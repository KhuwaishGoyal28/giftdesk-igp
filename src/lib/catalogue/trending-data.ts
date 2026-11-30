import { unstable_cache } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { rankByActivity } from '@/lib/catalogue/trending'

const WINDOW_DAYS = 90

async function fetchTrendingIds(): Promise<string[]> {
  const admin = createAdminClient()
  if (!admin) return []
  const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const [orders, interests] = await Promise.all([
    admin
      .from('order_items')
      .select('product_id, order:orders!inner(status, created_at)')
      .neq('order.status', 'cancelled')
      .gte('order.created_at', since)
      .limit(5000),
    admin.from('company_product_interests').select('product_id').gte('created_at', since).limit(5000),
  ])
  // Either source failing (or being empty) simply means less activity: the caller falls back to curation.
  const orderIds = orders.error ? [] : (orders.data || []).map((row) => row.product_id as string)
  const interestIds = interests.error ? [] : (interests.data || []).map((row) => row.product_id as string)
  return rankByActivity(orderIds, interestIds, 30)
}

export const getTrendingProductIds = unstable_cache(fetchTrendingIds, ['trending-product-ids'], { revalidate: 3600, tags: ['catalogue'] })

/** A product needs at least this many order lines (non-cancelled, last WINDOW_DAYS) to be called a bestseller. */
const BESTSELLER_MIN_ORDERS = 2
const BESTSELLER_LIMIT = 12

/** Bestsellers from real orders only (shortlists do not count): the most-ordered products, ids only. */
async function fetchBestsellerIds(): Promise<string[]> {
  const admin = createAdminClient()
  if (!admin) return []
  const since = new Date(Date.now() - WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString()
  const { data, error } = await admin
    .from('order_items')
    .select('product_id, order:orders!inner(status, created_at, company:companies(name))')
    .neq('order.status', 'cancelled')
    .gte('order.created_at', since)
    .limit(5000)
  if (error || !data) return []
  const counts = new Map<string, number>()
  for (const row of data) {
    // QA test orders (companies named "TEST …") never make a product a bestseller.
    const order = Array.isArray(row.order) ? row.order[0] : row.order
    const company = order && 'company' in order ? (Array.isArray(order.company) ? order.company[0] : order.company) : null
    if (company && typeof company.name === 'string' && /^test\b/i.test(company.name.trim())) continue
    const id = row.product_id as string | null
    if (id) counts.set(id, (counts.get(id) || 0) + 1)
  }
  return [...counts.entries()]
    .filter(([, n]) => n >= BESTSELLER_MIN_ORDERS)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, BESTSELLER_LIMIT)
    .map(([id]) => id)
}

export const getBestsellerIds = unstable_cache(fetchBestsellerIds, ['bestseller-product-ids-v3'], { revalidate: 3600, tags: ['catalogue'] })
