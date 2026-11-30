/**
 * Editable storefront copy, stored in org_settings.storefront_content (jsonb) and edited in CRM > Settings.
 * Nothing here is a business fact: every default is empty, and the site hides any empty field or section.
 */

export type TrustStat = { value: string; label: string }
export type Testimonial = { quote: string; name: string; role: string; company: string }
export type ClientLogo = { name: string; src: string }
export type Contacts = { phone: string; email: string; whatsapp: string; address: string; instagram: string; linkedin: string; facebook: string }
export const CONTACT_KEYS = ['phone', 'email', 'whatsapp', 'address', 'instagram', 'linkedin', 'facebook'] as const

export type StorefrontContent = {
  stats: TrustStat[]
  testimonials: Testimonial[]
  /** Six slots; empty ones are not shown. */
  logos: ClientLogo[]
  /** Product pages, under the buttons. */
  deliveryLine: string
  /** Footer contact details and social links. Empty = hidden on the site. */
  contacts: Contacts
}

export const STAT_COUNT = 3
export const TESTIMONIAL_COUNT = 3
export const LOGO_COUNT = 6

export const DEFAULT_STOREFRONT_CONTENT: StorefrontContent = {
  stats: Array.from({ length: STAT_COUNT }, () => ({ value: '', label: '' })),
  testimonials: Array.from({ length: TESTIMONIAL_COUNT }, () => ({ quote: '', name: '', role: '', company: '' })),
  logos: Array.from({ length: LOGO_COUNT }, () => ({ name: '', src: '' })),
  deliveryLine: '',
  contacts: { phone: '', email: '', whatsapp: '', address: '', instagram: '', linkedin: '', facebook: '' },
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Fills every slot: saved values where present, empty where not. */
export function normaliseStorefrontContent(raw: unknown): StorefrontContent {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const list = (key: string) => (Array.isArray(obj[key]) ? (obj[key] as unknown[]) : [])
  const at = (key: string, i: number) => {
    const item = list(key)[i]
    return item && typeof item === 'object' ? (item as Record<string, unknown>) : {}
  }
  const d = DEFAULT_STOREFRONT_CONTENT
  return {
    stats: d.stats.map((def, i) => {
      const s = at('stats', i)
      const value = text(s.value, 40)
      return value ? { value, label: text(s.label, 60) } : def
    }),
    testimonials: d.testimonials.map((def, i) => {
      const t = at('testimonials', i)
      const quote = text(t.quote, 400)
      return quote ? { quote, name: text(t.name, 80), role: text(t.role, 80), company: text(t.company, 80) } : def
    }),
    logos: d.logos.map((_, i) => {
      const l = at('logos', i)
      const src = text(l.src, 500)
      return { name: text(l.name, 80), src: isLogoSrc(src) ? src : '' }
    }),
    deliveryLine: text(obj.deliveryLine, 120) || d.deliveryLine,
    contacts: normaliseContacts(obj.contacts),
  }
}

function normaliseContacts(raw: unknown): Contacts {
  const c = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const phone = text(c.phone, 30)
  const email = text(c.email, 254)
  const whatsapp = text(c.whatsapp, 20).replace(/\D/g, '')
  const url = (v: unknown) => {
    const s = text(v, 300)
    return /^https:\/\/\S+$/.test(s) ? s : ''
  }
  return {
    phone: /^[+\d][\d\s()-]{6,}$/.test(phone) ? phone : '',
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : '',
    whatsapp: whatsapp.length >= 10 ? whatsapp : '',
    address: text(c.address, 300),
    instagram: url(c.instagram),
    linkedin: url(c.linkedin),
    facebook: url(c.facebook),
  }
}

/** Logos must be a site path (e.g. /clients/acme.svg) or a public Supabase Storage URL, the only hosts next/image allows. */
export function isLogoSrc(src: string): boolean {
  return /^\/(?!\/)[\w\-./]+$/.test(src) || /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/\S+$/.test(src)
}

/** The trust section shows only once something real has been entered in CRM > Settings. */
export function hasTrustContent(c: StorefrontContent): boolean {
  return c.stats.some((s) => s.value) || c.testimonials.some((t) => t.quote) || c.logos.some((l) => l.src)
}
