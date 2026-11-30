import { redirect } from "next/navigation"
import { cookies } from "next/headers"
import { AUTH_COOKIE_PREFIX } from "@/lib/auth/tab"
import { createClient } from "@/lib/supabase/server"
import { getRequestTabId } from "@/lib/auth/tab-server"
import { TabSessionRevive } from "@/components/auth/tab-session-revive"
import { confirmSearchFromParams, hasRecoveryQuery } from "@/lib/auth/recovery"
import { SiteShell } from "@/components/site/site-shell"
import { StoreHome } from "@/components/store/home"
import type { Metadata } from "next"

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export const metadata: Metadata = {
  title: { absolute: "Robust Gifting — Gift Sets, Bottles, Diaries & More" },
  description: "Gift sets, bottles, diaries and everyday gifts, packed with care and delivered across India.",
}

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const type = firstParam(params.type) || ''
  const code = firstParam(params.code) || ''
  const tokenHash = firstParam(params.token_hash) || ''
  const query = new URLSearchParams()
  if (code) query.set('code', code)
  if (tokenHash) query.set('token_hash', tokenHash)
  if (type) query.set('type', type)

  if (hasRecoveryQuery(query)) {
    const dest = confirmSearchFromParams({ code, type, token_hash: tokenHash })
    redirect(`/auth/confirm?${dest}`)
  }

  // A tab with no id yet is reloaded once with its id so it can find its own sign-in cookie. A browser holding no
  // sign-in cookie at all (every new visitor) cannot be signed in, so it gets the store straight away and
  // TabSessionProvider adds the id to the address without a reload.
  if (!(await getRequestTabId())) {
    const signedInSomewhere = (await cookies()).getAll().some((cookie) => cookie.name.startsWith(AUTH_COOKIE_PREFIX))
    if (signedInSomewhere) return <TabSessionRevive />
    return (
      <SiteShell mode="personalized">
        <StoreHome mode="personalized" />
      </SiteShell>
    )
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle()

    // Clients land in corporate gifting, where their company's prices are shown.
    if (profile?.role === "client_admin" || profile?.role === "client_user") {
      redirect("/home")
    }

    redirect("/crm/dashboard")
  }

  // Signed-out visitors see product names and images, with no prices, and a sign-in prompt.
  return (
    // The site opens in the personal store; corporate gifting is one click away (/home).
    <SiteShell mode="personalized">
      <StoreHome mode="personalized" />
    </SiteShell>
  )
}
