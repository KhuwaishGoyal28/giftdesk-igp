import type { Metadata } from "next"
import type { ReactNode } from "react"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Robust Gifting account for company prices, quotations and orders.",
  applicationName: "Robust Gifting",
}

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children
}
