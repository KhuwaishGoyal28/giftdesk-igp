import type { SupabaseClient } from '@supabase/supabase-js'
import { exactIlike } from '@/lib/security/like'
import { emailDomain, isPersonalEmailDomain } from '@/lib/companies/email-domains'
import { INDIVIDUAL_COMPANY_TYPE } from '@/lib/companies/individual'

/**
 * Records a website visitor in CRM > Leads WITHOUT creating duplicates:
 *   1. the company is the one given (companyId), else the company of an existing contact with the same e-mail,
 *      else a company whose allowed e-mail domains include the visitor's domain, else a company with the same
 *      name, else a new prospect company;
 *   2. the contact is reused by e-mail within that company, otherwise created (a missing phone is filled in);
 *   3. an existing lead for the company is updated (the new note is added on top, follow-up set to now) instead
 *      of opening a second lead; only a company with no lead gets a new one.
 * No password or other secret is ever written here.
 */
export type WebsiteLeadInput = {
  fullName: string
  email: string
  phone?: string | null
  companyName?: string | null
  /** Use this company (e.g. the one an e-mail domain resolved to). */
  companyId?: string | null
  note: string
  /** Kind of contact: 'corporate' for business enquiries and portal users, 'direct' for individual shoppers. */
  contactKind?: 'corporate' | 'direct'
  /** Stage for a NEW lead. An existing lead is never moved down. */
  stage?: 'cold' | 'warm' | 'hot'
  estimatedValue?: number | null
  /** Individual shopper with no company name: file under an individual-customer company instead of a prospect. */
  individual?: boolean
}

export type WebsiteLeadResult = { ok: true; companyId: string; contactId: string; leadId: string; createdLead: boolean } | { ok: false; error: string }

const STAGE_RANK: Record<string, number> = { cold: 0, warm: 1, hot: 2, client: 3, regular_client: 4 }

async function defaultOwner(admin: SupabaseClient): Promise<string | null> {
  const { data } = await admin.from('profiles').select('id').eq('role', 'admin').eq('is_active', true).order('created_at').limit(1).maybeSingle()
  return (data?.id as string | undefined) ?? null
}

/** A company whose allowed e-mail domains include this address's domain (never an individual-customer company). */
export async function companyForEmailDomain(admin: SupabaseClient, email: string): Promise<{ id: string; name: string } | null> {
  const domain = emailDomain(email)
  if (!domain || isPersonalEmailDomain(domain)) return null
  const { data, error } = await admin
    .from('companies')
    .select('id, name, company_type')
    .contains('allowed_email_domains', [domain])
    .limit(2)
  if (error || !data || data.length !== 1) return null // none, or ambiguous: never guess between two companies
  if (data[0].company_type === INDIVIDUAL_COMPANY_TYPE) return null
  return { id: data[0].id as string, name: data[0].name as string }
}

export async function recordWebsiteLead(admin: SupabaseClient, input: WebsiteLeadInput): Promise<WebsiteLeadResult> {
  const email = input.email.trim().toLowerCase()
  const fullName = input.fullName.trim()
  const phone = input.phone?.trim() || null
  const companyName = input.companyName?.trim() || ''
  const kind = input.contactKind || 'corporate'
  const dated = `${new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10)}: ${input.note.trim()}`

  // 1. Company
  let companyId = input.companyId || null
  let contact: { id: string; company_id: string | null; phone: string | null } | null = null

  const { data: contacts } = await admin
    .from('contacts')
    .select('id, company_id, phone')
    .ilike('email', exactIlike(email))
    .order('created_at')
    .limit(20)
  if (companyId) {
    contact = (contacts || []).find((c) => c.company_id === companyId) || null
  } else if (contacts && contacts.length > 0) {
    // Prefer a contact under a business company when the visitor gave a company name, else the oldest one.
    contact = contacts.find((c) => c.company_id) || null
    companyId = (contact?.company_id as string | null) || null
  }
  if (!companyId) companyId = (await companyForEmailDomain(admin, email))?.id || null
  if (!companyId && companyName) {
    const { data: byName } = await admin.from('companies').select('id').ilike('name', exactIlike(companyName)).limit(1).maybeSingle()
    companyId = (byName?.id as string | undefined) || null
  }
  const owner = await defaultOwner(admin)
  if (!companyId) {
    const individual = Boolean(input.individual && !companyName)
    const { data: created, error } = await admin
      .from('companies')
      .insert({
        name: individual ? `${fullName} (Individual Customer)` : companyName || emailDomain(email) || fullName,
        status: individual ? 'active' : 'prospect',
        ...(individual ? { company_type: INDIVIDUAL_COMPANY_TYPE } : {}),
        owner_id: owner,
        notes: 'Created from the Robust Gifting website.',
      })
      .select('id')
      .single()
    if (error || !created) return { ok: false, error: 'Could not save the enquiry.' }
    companyId = created.id as string
  }

  // 2. Contact
  if (!contact || contact.company_id !== companyId) {
    contact = (contacts || []).find((c) => c.company_id === companyId) || null
  }
  if (!contact) {
    const { data: created, error } = await admin
      .from('contacts')
      .insert({ company_id: companyId, full_name: fullName, email, phone, contact_type: 'primary', kind, notes: 'Added from the Robust Gifting website.' })
      .select('id, company_id, phone')
      .single()
    if (error || !created) return { ok: false, error: 'Could not save the enquiry.' }
    contact = created as { id: string; company_id: string | null; phone: string | null }
  } else if (!contact.phone && phone) {
    await admin.from('contacts').update({ phone }).eq('id', contact.id)
  }

  // 3. Lead: one per company
  const { data: existingLead } = await admin
    .from('leads')
    .select('id, stage, notes, estimated_value')
    .eq('company_id', companyId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const now = new Date().toISOString()
  if (existingLead) {
    const stage = input.stage && (STAGE_RANK[input.stage] ?? 0) > (STAGE_RANK[String(existingLead.stage)] ?? 0) ? input.stage : undefined
    const previous = String(existingLead.notes || '').trim()
    const { error } = await admin
      .from('leads')
      .update({
        notes: previous ? `${dated}\n\n${previous}`.slice(0, 20000) : dated,
        last_activity_at: now,
        next_follow_up_at: now,
        ...(stage ? { stage } : {}),
        ...(input.estimatedValue && input.estimatedValue > Number(existingLead.estimated_value || 0) ? { estimated_value: input.estimatedValue } : {}),
      })
      .eq('id', existingLead.id)
    if (error) return { ok: false, error: 'Could not save the enquiry.' }
    return { ok: true, companyId, contactId: contact!.id, leadId: existingLead.id as string, createdLead: false }
  }

  const { data: lead, error: leadError } = await admin
    .from('leads')
    .insert({
      company_id: companyId,
      contact_id: contact!.id,
      owner_id: owner,
      source: 'website',
      stage: input.stage || 'cold',
      estimated_value: input.estimatedValue && input.estimatedValue > 0 ? input.estimatedValue : 0,
      notes: dated,
      last_activity_at: now,
      next_follow_up_at: now,
    })
    .select('id')
    .single()
  if (leadError || !lead) return { ok: false, error: 'Could not save the enquiry.' }
  return { ok: true, companyId, contactId: contact!.id, leadId: lead.id as string, createdLead: true }
}
