'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { getProfile } from '@/lib/auth'

async function requireMockupEditor() {
  const profile = await getProfile()
  if (!profile || !profile.is_active) return { error: 'Not authenticated' as const }
  if (!['admin', 'sales'].includes(profile.role)) {
    return { error: 'Not permitted to manage mockups' as const }
  }
  return { profile }
}

export async function registerMockup(formData: FormData) {
  const access = await requireMockupEditor()
  if ('error' in access) return { error: access.error }

  const supabase = await createClient()
  const user = access.profile

  const fileUrl = String(formData.get('file_url') || '').trim()
  const fileName = String(formData.get('file_name') || '').trim() || fileUrl.split('/').pop() || 'mockup'
  if (!fileUrl) return { error: 'File URL is required' }

  const mime = String(formData.get('mime_type') || 'application/octet-stream')
  const allowed = ['image/', 'application/pdf']
  if (!allowed.some((prefix) => mime.startsWith(prefix) || mime === 'application/octet-stream')) {
    return { error: 'Only images and PDFs are accepted' }
  }

  const visibility = String(formData.get('visibility') || 'internal')
  const { error } = await supabase.from('mockups').insert({
    requirement_id: String(formData.get('requirement_id') || '') || null,
    order_id: String(formData.get('order_id') || '') || null,
    product_id: String(formData.get('product_id') || '') || null,
    file_name: fileName,
    storage_path: fileUrl,
    mime_type: mime,
    status: visibility === 'client' ? 'shared' : 'draft',
    uploaded_by: user.id,
  })
  if (error) return { error: error.message }
  revalidatePath('/crm/mockups')
  revalidatePath('/portal/documents')
  return { success: true }
}

export async function updateMockup(formData: FormData) {
  const access = await requireMockupEditor()
  if ('error' in access) return { error: access.error }
  const supabase = await createClient()

  const id = String(formData.get('id') || '')
  const status = String(formData.get('status') || 'draft')
  if (!id) return { error: 'Mockup is required' }
  if (!['draft', 'shared', 'approved', 'rejected'].includes(status)) return { error: 'Invalid status' }

  const { error } = await supabase.from('mockups').update({ status }).eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/crm/mockups')
  revalidatePath('/portal/documents')
  return { success: true }
}

export async function removeMockup(formData: FormData) {
  const access = await requireMockupEditor()
  if ('error' in access) return { error: access.error }
  const supabase = await createClient()

  const id = String(formData.get('id') || '')
  if (!id) return { error: 'Mockup is required' }
  const { error } = await supabase.from('mockups').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/crm/mockups')
  revalidatePath('/portal/documents')
  return { success: true }
}
