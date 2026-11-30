'use server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getProfile } from '@/lib/auth'
import { isUuid } from '@/lib/utils'
import { cleanLeadSource, fallbackLeadSource, friendlyLeadError, isEnumValueError } from '@/lib/crm/lead-sources'

const LEAD_STAGES = ['cold', 'warm', 'hot', 'client', 'regular_client'] as const

export async function updateLeadStage(leadId: string, newStage: string) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!['admin', 'sales'].includes(profile.role)) {
    return { error: 'Not permitted to update leads' }
  }
  if (!isUuid(leadId) || !LEAD_STAGES.includes(newStage as (typeof LEAD_STAGES)[number])) {
    return { error: 'Invalid lead update' }
  }
  const supabase = await createClient()
  const { error } = await supabase.from('leads').update({ stage: newStage }).eq('id', leadId)
  if (error) return { error: error.message }
  return { success: true }
}

export async function createLead(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!['admin', 'sales'].includes(profile.role)) {
    return { error: 'Not permitted to create leads' }
  }

  const companyId = String(formData.get('company_id') || '')
  if (!isUuid(companyId)) return { error: 'Company is required' }

  const contactId = String(formData.get('contact_id') || '')
  const ownerId = String(formData.get('owner_id') || '') || profile.id
  const source = cleanLeadSource(formData.get('source'))
  const notes = String(formData.get('notes') || '').trim() || null
  const estimatedRaw = String(formData.get('estimated_value') || '')
  const estimated_value = estimatedRaw ? Number(estimatedRaw) : null
  if (estimated_value != null && (!Number.isFinite(estimated_value) || estimated_value < 0)) return { error: 'Estimated value must be zero or more.' }

  const supabase = await createClient()
  const row = {
    company_id: companyId,
    contact_id: isUuid(contactId) ? contactId : null,
    owner_id: isUuid(ownerId) ? ownerId : profile.id,
    source: source as string,
    stage: 'cold',
    estimated_value,
    notes,
  }
  let { data, error } = await supabase.from('leads').insert(row).select('id').single()
  if (isEnumValueError(error)) {
    // Database without the newer source values yet: store the fallback and keep the real source in the notes.
    const fb = fallbackLeadSource(source)
    ;({ data, error } = await supabase.from('leads').insert({ ...row, source: fb.source, notes: [fb.note, notes].filter(Boolean).join('\n') || null }).select('id').single())
  }
  if (error || !data) {
    console.error('createLead failed', error)
    return { error: error ? friendlyLeadError(error) : 'Could not save the lead.' }
  }
  redirect(`/crm/leads/${data.id}`)
}

export async function updateLead(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!['admin', 'sales'].includes(profile.role)) {
    return { error: 'Not permitted to update leads' }
  }

  const leadId = String(formData.get('id') || '')
  if (!isUuid(leadId)) return { error: 'Lead is required' }

  const contactId = String(formData.get('contact_id') || '')
  const source = cleanLeadSource(formData.get('source'))
  const notes = String(formData.get('notes') || '').trim() || null
  const estimatedRaw = String(formData.get('estimated_value') || '')
  const estimated_value = estimatedRaw ? Number(estimatedRaw) : 0
  if (!Number.isFinite(estimated_value) || estimated_value < 0) return { error: 'Estimated value must be zero or more.' }
  const followUp = String(formData.get('next_follow_up_at') || '') || null

  const supabase = await createClient()
  const changes = {
    contact_id: isUuid(contactId) ? contactId : null,
    source: source as string,
    notes,
    estimated_value,
    next_follow_up_at: followUp,
  }
  let { error } = await supabase.from('leads').update(changes).eq('id', leadId)
  if (isEnumValueError(error)) {
    const fb = fallbackLeadSource(source)
    ;({ error } = await supabase.from('leads').update({ ...changes, source: fb.source, notes: [fb.note, notes].filter(Boolean).join('\n') || null }).eq('id', leadId))
  }
  if (error) {
    console.error('updateLead failed', error)
    return { error: friendlyLeadError(error) }
  }
  redirect(`/crm/leads/${leadId}`)
}

export async function removeLead(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (profile.role !== 'admin') {
    return { error: 'Only an admin can remove leads' }
  }

  const leadId = String(formData.get('id') || '')
  if (!isUuid(leadId)) return { error: 'Lead is required' }

  const supabase = await createClient()
  const { count: requirementCount } = await supabase
    .from('requirements')
    .select('id', { count: 'exact', head: true })
    .eq('lead_id', leadId)
  if (requirementCount) {
    return { error: 'This lead cannot be deleted because it has linked requirements.' }
  }

  const { error } = await supabase.from('leads').delete().eq('id', leadId)
  if (error) return { error: error.message }
  redirect('/crm/leads')
}
