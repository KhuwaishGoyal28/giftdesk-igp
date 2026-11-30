import { unstable_cache } from 'next/cache'
import { createAdminClient } from '@/lib/supabase/admin'
import { DEFAULT_STOREFRONT_CONTENT, normaliseStorefrontContent, type StorefrontContent } from '@/lib/site/storefront-content'

export const STOREFRONT_CONTENT_TAG = 'storefront-content'

async function fetchStorefrontContent(): Promise<unknown> {
  const admin = createAdminClient()
  if (!admin) return null
  const { data, error } = await admin.from('org_settings').select('*').limit(1).maybeSingle()
  // Before the migration runs the column does not exist: use the placeholders.
  if (error || !data) return null
  return (data as Record<string, unknown>).storefront_content ?? null
}

const cached = unstable_cache(fetchStorefrontContent, ['storefront-content-v1'], { revalidate: 300, tags: [STOREFRONT_CONTENT_TAG] })

export async function getStorefrontContent(): Promise<StorefrontContent> {
  try {
    return normaliseStorefrontContent(await cached())
  } catch {
    return DEFAULT_STOREFRONT_CONTENT
  }
}
