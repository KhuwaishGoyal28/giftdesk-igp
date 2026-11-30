'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath, revalidateTag, updateTag } from 'next/cache'
import { CONTACT_KEYS, LOGO_COUNT, STAT_COUNT, TESTIMONIAL_COUNT, isLogoSrc, normaliseStorefrontContent } from '@/lib/site/storefront-content'
import { STOREFRONT_CONTENT_TAG } from '@/lib/site/storefront-content-server'

export async function updateOrgSettings(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }
  const { data: me } = await supabase.from('profiles').select('role, is_active').eq('id', user.id).maybeSingle()
  if (me?.role !== 'admin' || me.is_active === false) return { error: 'Admin only' }

  const amount = (key: string) => {
    const raw = String(formData.get(key) || '').trim()
    if (!raw) return null
    const n = Number(raw)
    return Number.isFinite(n) && n >= 0 ? n : NaN
  }
  const tax = amount('default_tax_percent')
  const deliveryCharge = amount('delivery_charge')
  const freeAbove = amount('free_delivery_above')
  if ([tax, deliveryCharge, freeAbove].some((v) => Number.isNaN(v))) {
    return { error: 'Amounts must be zero or a positive number' }
  }

  // organisation_name / default_tax_percent are NOT NULL - an emptied field keeps a sane default rather than failing the save.
  const payload = {
    organisation_name: String(formData.get('organisation_name') || '').trim() || 'Robust Gifting',
    default_tax_percent: tax ?? 18,
    currency: String(formData.get('currency') || 'INR'),
    delivery_charge: deliveryCharge ?? 0,
    free_delivery_above: freeAbove,
  }

  // Only present when the form rendered the field (i.e. the column exists). Empty clears it; nothing is ever invented.
  if (formData.has('staff_notification_email')) {
    const email = String(formData.get('staff_notification_email') || '').trim().toLowerCase()
    if (email && (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email))) {
      return { error: 'Enter a valid staff notification email address, or leave it blank.' }
    }
    Object.assign(payload, { staff_notification_email: email || null })
  }

  // Standard shipping slabs (only sent when the column exists). Two bounded slabs and one for everything above.
  if (formData.has('slab_charge_1')) {
    const slabs = readShippingSlabs(formData)
    if ('error' in slabs) return { error: slabs.error }
    Object.assign(payload, { shipping_slabs: slabs.value })
  }

  const { data: existing } = await supabase.from('org_settings').select('id').limit(1).maybeSingle()
  const error = existing
    ? (await supabase.from('org_settings').update(payload).eq('id', existing.id)).error
    : (await supabase.from('org_settings').insert(payload)).error
  if (error) return { error: error.message }
  revalidatePath('/crm/settings')
  return { success: true }
}

function readShippingSlabs(formData: FormData): { value: { max_units: number | null; charge: number }[] } | { error: string } {
  const num = (key: string) => {
    const raw = String(formData.get(key) || '').trim()
    if (!raw) return null
    const n = Number(raw)
    return Number.isFinite(n) && n >= 0 ? n : NaN
  }
  const max1 = num('slab_max_1')
  const max2 = num('slab_max_2')
  const c1 = num('slab_charge_1')
  const c2 = num('slab_charge_2')
  const c3 = num('slab_charge_3')
  if ([max1, max2, c1, c2, c3].some((v) => Number.isNaN(v))) return { error: 'Shipping slab values must be zero or a positive number.' }
  // All charges empty: no slabs, the flat delivery charge applies.
  if (c1 === null && c2 === null && c3 === null) return { value: [] }
  if (c1 === null || c2 === null || c3 === null || max1 === null || max2 === null) {
    return { error: 'Fill in every shipping slab (item limits and charges), or clear all three charges to use the flat delivery charge.' }
  }
  if (!Number.isInteger(max1) || !Number.isInteger(max2) || max1 < 1 || max2 <= max1) {
    return { error: 'Shipping slab item limits must be whole numbers, and the second must be larger than the first.' }
  }
  return { value: [{ max_units: max1, charge: c1 }, { max_units: max2, charge: c2 }, { max_units: null, charge: c3 }] }
}

/**
 * Storefront copy (trust section, footer contacts, product-page delivery line), saved to org_settings.storefront_content.
 * An emptied field is hidden on the site; nothing is invented.
 */
export async function updateStorefrontContent(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated' }
  const { data: me } = await supabase.from('profiles').select('role, is_active').eq('id', user.id).maybeSingle()
  if (me?.role !== 'admin' || me.is_active === false) return { error: 'Admin only' }

  const field = (key: string, max: number) => String(formData.get(key) || '').trim().slice(0, max)

  const contacts = Object.fromEntries(CONTACT_KEYS.map((key) => [key, field(`contact_${key}`, key === 'address' ? 300 : 300)]))
  const cleanContacts = normaliseStorefrontContent({ contacts }).contacts
  const rejected = CONTACT_KEYS.filter((key) => contacts[key] && !cleanContacts[key])
  if (rejected.length) return { error: `Check these contact fields: ${rejected.join(', ')} (social links must start with https://, WhatsApp needs at least 10 digits).` }

  const stats = Array.from({ length: STAT_COUNT }, (_, i) => ({ value: field(`stat_value_${i}`, 40), label: field(`stat_label_${i}`, 60) }))
  const testimonials = Array.from({ length: TESTIMONIAL_COUNT }, (_, i) => ({
    quote: field(`t_quote_${i}`, 400),
    name: field(`t_name_${i}`, 80),
    role: field(`t_role_${i}`, 80),
    company: field(`t_company_${i}`, 80),
  }))
  const logos = Array.from({ length: LOGO_COUNT }, (_, i) => ({ name: field(`logo_name_${i}`, 80), src: field(`logo_src_${i}`, 500) }))
  const badLogo = logos.findIndex((l) => l.src && !isLogoSrc(l.src))
  if (badLogo >= 0) return { error: `Client logo ${badLogo + 1}: use a site path like /clients/name.png or a public Supabase Storage URL.` }

  const { data: existing } = await supabase.from('org_settings').select('*').limit(1).maybeSingle()
  if (!existing || !('storefront_content' in existing)) return { error: 'Apply migration 20261125_storefront_content.sql first.' }
  const current = (existing.storefront_content && typeof existing.storefront_content === 'object' ? existing.storefront_content : {}) as Record<string, unknown>
  const { error } = await supabase.from('org_settings').update({ storefront_content: { ...current, stats, testimonials, logos, deliveryLine: field('delivery_line', 120), contacts: cleanContacts } }).eq('id', existing.id)
  if (error) return { error: error.message }
  try {
    updateTag(STOREFRONT_CONTENT_TAG)
  } catch {
    revalidateTag(STOREFRONT_CONTENT_TAG, 'max')
  }
  revalidatePath('/crm/settings')
  return { success: true }
}
