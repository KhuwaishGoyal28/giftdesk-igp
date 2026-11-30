import type { Metadata, Viewport } from 'next'
import { Cormorant_Garamond, Inter, Outfit, Playfair_Display } from 'next/font/google'
import './globals.css'
import { Toaster } from 'sonner'
import { NavHistoryTracker } from '@/components/ui/nav-history'
import { TabSessionProvider } from '@/components/auth/tab-session-provider'
import { RecoveryHashRedirect } from '@/components/auth/recovery-hash-redirect'
import { PwaInstallProvider } from '@/components/pwa/pwa-install-provider'
import { siteOrigin } from '@/lib/site/origin'

const outfit = Outfit({
  subsets: ['latin'],
  variable: '--font-outfit',
  display: 'swap',
})

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
})

// Inter and Cormorant are overridden by the storefront skin (Outfit + Playfair), so they are not preloaded on every
// page; anything that still uses them loads them on demand.
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
})

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-cormorant',
  display: 'swap',
  preload: false,
})

export const viewport: Viewport = {
  themeColor: '#14141F',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}
const SHARE_IMAGE = { url: '/og-default.jpg', width: 1200, height: 630, alt: 'Robust Gifting — corporate and personal gifts' }

export const metadata: Metadata = {
  // Absolute URLs for share previews (WhatsApp, LinkedIn…). SITE_URL / Vercel production URL; localhost in dev.
  metadataBase: new URL(siteOrigin() || 'http://localhost:3000'),
  title: { default: 'Robust Gifting — Corporate & Personal Gifts', template: '%s · Robust Gifting' },
  description:
    'Corporate and personal gifts: gift sets, bottles, diaries and gadgets, branded with your logo and delivered across India.',
  openGraph: {
    type: 'website',
    siteName: 'Robust Gifting',
    locale: 'en_IN',
    images: [SHARE_IMAGE],
  },
  twitter: { card: 'summary_large_image', images: [SHARE_IMAGE.url] },
  applicationName: 'Robust Gifting',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Robust Gifting',
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  other: {
    'mobile-web-app-capable': 'yes',
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning covers this tag's own attributes only: browser extensions (e.g. QuillBot's
    // data-qb-installed) add attributes to <html> before React loads. Mismatches deeper in the page still report.
    <html lang="en" suppressHydrationWarning className={`${outfit.variable} ${cormorant.variable} ${playfair.variable} ${inter.variable}`}>
      <body className="h-full antialiased">
        <RecoveryHashRedirect />
        <PwaInstallProvider>
          <TabSessionProvider>
            <NavHistoryTracker />
            {children}
            <Toaster position="top-right" richColors closeButton />
          </TabSessionProvider>
        </PwaInstallProvider>
      </body>
    </html>
  )
}
