'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getProfile } from '@/lib/auth'
import { normalizePromoCode } from '@/lib/checkout/pricing'
import { writeAudit } from '@/lib/audit'

const PAGE = '/crm/settings/promo-codes'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function back(error?: string): never {
  redirect(error ? `${PAGE}?error=${encodeURIComponent(error)}` : PAGE)
}

async function requireAdmin() {
  const profile = await getProfile()
  if (!profile || profile.role !== 'admin') back('Only an admin can manage promo codes.')
  return profile
}

/** "2026-11-30" (India) -> start or end of that day as a timestamp. Empty -> null. */
function dayBoundary(raw: FormDataEntryValue | null, end: boolean): string | null | 'invalid' {
  const value = String(raw || '').trim()
  if (!value) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'invalid'
  return `${value}T${end ? '23:59:59' : '00:00:00'}+05:30`
}

export async function createPromoCode(formData: FormData) {
  const profile = await requireAdmin()
  const code = normalizePromoCode(formData.get('code'))
  if (!code) back('Codes use 3 to 30 letters, numbers, "-" or "_".')
  const type = String(formData.get('discount_type') || 'percent') === 'flat' ? 'flat' : 'percent'
  const value = Number(formData.get('discount_value'))
  if (!Number.isFinite(value) || value <= 0) back('Enter a discount more than 0.')
  if (type === 'percent' && value > 100) back('A percentage discount cannot be more than 100%.')
  const num = (key: string) => {
    const raw = String(formData.get(key) || '').trim()
    return raw ? Number(raw) : null
  }
  const maxDiscount = num('max_discount')
  const minSubtotal = num('min_subtotal')
  const usageLimit = num('usage_limit')
  if (maxDiscount !== null && (!Number.isFinite(maxDiscount) || maxDiscount <= 0)) back('The maximum discount must be more than 0, or left empty.')
  if (minSubtotal !== null && (!Number.isFinite(minSubtotal) || minSubtotal < 0)) back('The minimum order must be 0 or more.')
  if (usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) back('The usage limit must be a whole number, or left empty.')
  const startsAt = dayBoundary(formData.get('starts_on'), false)
  const endsAt = dayBoundary(formData.get('ends_on'), true)
  if (startsAt === 'invalid' || endsAt === 'invalid') back('Dates must be valid.')
  if (startsAt && endsAt && endsAt <= startsAt) back('The end date must be after the start date.')

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('promo_codes')
    .insert({
      code,
      description: String(formData.get('description') || '').trim().slice(0, 200) || null,
      discount_type: type,
      discount_value: value,
      max_discount: maxDiscount,
      min_subtotal: minSubtotal ?? 0,
      usage_limit: usageLimit,
      starts_at: startsAt,
      ends_at: endsAt,
      created_by: profile.id,
    })
    .select('id')
    .single()
  if (error || !data) back(error?.code === '23505' ? 'That code already exists.' : 'Could not save the promo code. Has migration 20261106 been applied?')
  await writeAudit(supabase, { action: 'create', entity: 'promo_codes', entityId: data.id as string, next: { code, discount_type: type, discount_value: value }, userId: profile.id })
  revalidatePath(PAGE)
  back()
}

export async function setPromoCodeActive(formData: FormData) {
  const profile = await requireAdmin()
  const id = String(formData.get('id') || '')
  if (!UUID.test(id)) back('Promo code not found.')
  const active = String(formData.get('active') || '') === 'true'
  const supabase = await createClient()
  const { error } = await supabase.from('promo_codes').update({ is_active: active }).eq('id', id)
  if (error) back('Could not update the promo code.')
  await writeAudit(supabase, { action: 'update', entity: 'promo_codes', entityId: id, next: { is_active: active }, userId: profile.id })
  revalidatePath(PAGE)
  back()
}
