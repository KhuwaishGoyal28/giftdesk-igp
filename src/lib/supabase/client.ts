import { createBrowserClient } from '@supabase/ssr'
import { authCookieName } from '@/lib/auth/tab'
import { getTabId } from '@/lib/auth/tab-client'

export { getTabId }

export function createClient() {
  const tabId = getTabId()
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      isSingleton: false,
      auth: {
        detectSessionInUrl: false,
      },
      cookieOptions: {
        name: authCookieName(tabId),
        path: '/',
        sameSite: 'lax',
      },
    }
  )
}
