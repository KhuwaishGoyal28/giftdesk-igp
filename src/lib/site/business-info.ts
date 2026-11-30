/**
 * Public business details (footer, contact blocks, policy pages, WhatsApp button).
 *
 * These are NOT in the database or the codebase, and must never be invented: they are read from environment
 * variables (see .env.example) and every block that uses them is hidden while the value is empty.
 * Set them in .env locally and in the Vercel project settings for production.
 */
const env = (key: string) => (process.env[key] || '').trim() || null

export const BUSINESS = {
  /** Registered or trading name shown in policies. */
  legalName: env('NEXT_PUBLIC_BUSINESS_LEGAL_NAME') || 'Robust Gifting',
  phone: env('NEXT_PUBLIC_BUSINESS_PHONE'),
  email: env('NEXT_PUBLIC_BUSINESS_EMAIL'),
  /** Full postal address, one line. */
  address: env('NEXT_PUBLIC_BUSINESS_ADDRESS'),
  /** WhatsApp number in international format without +, e.g. 919876543210. */
  whatsapp: env('NEXT_PUBLIC_BUSINESS_WHATSAPP'),
  gstin: env('NEXT_PUBLIC_BUSINESS_GSTIN'),
  instagram: env('NEXT_PUBLIC_BUSINESS_INSTAGRAM'),
  linkedin: env('NEXT_PUBLIC_BUSINESS_LINKEDIN'),
  facebook: env('NEXT_PUBLIC_BUSINESS_FACEBOOK'),
  /** e.g. "within one working day" — only shown when set. */
  responseTime: env('NEXT_PUBLIC_BUSINESS_RESPONSE_TIME'),
  /** e.g. "Monday to Saturday, 10am to 7pm" — only shown when set. */
  hours: env('NEXT_PUBLIC_BUSINESS_HOURS'),
}

export function whatsappHref(message = 'Hi Robust Gifting, I would like a quote.'): string | null {
  return BUSINESS.whatsapp ? `https://wa.me/${BUSINESS.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}` : null
}

export function telHref(): string | null {
  return BUSINESS.phone ? `tel:${BUSINESS.phone.replace(/[^\d+]/g, '')}` : null
}

export const SOCIAL_LINKS: [string, string][] = (
  [
    ['Instagram', BUSINESS.instagram],
    ['LinkedIn', BUSINESS.linkedin],
    ['Facebook', BUSINESS.facebook],
  ] as [string, string | null][]
).filter((entry): entry is [string, string] => Boolean(entry[1]))
