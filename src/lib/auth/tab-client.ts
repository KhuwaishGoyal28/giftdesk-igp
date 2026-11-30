import { TAB_STORAGE_KEY, authCookieName, createTabId } from '@/lib/auth/tab'

/**
 * This browser tab's id (sessionStorage), created on first use. Kept apart from lib/supabase/client.ts so pages
 * that only need the id do not download the Supabase browser library.
 */
export function getTabId() {
  if (typeof window === 'undefined') return 'none'
  const existing = window.sessionStorage.getItem(TAB_STORAGE_KEY)
  if (existing) return existing
  const tabId = createTabId()
  window.sessionStorage.setItem(TAB_STORAGE_KEY, tabId)
  return tabId
}

/** True when this tab has a sign-in cookie (gf-auth-<tabId>, possibly split into .0/.1 chunks). */
export function tabHasAuthCookie() {
  if (typeof document === 'undefined') return false
  const name = authCookieName(getTabId())
  return document.cookie.split(';').some((part) => {
    const key = part.split('=')[0]?.trim() || ''
    return key === name || key.startsWith(`${name}.`)
  })
}
