import type { SupabaseClient } from '@supabase/supabase-js'
import { companyForEmailDomain, recordWebsiteLead } from '@/lib/leads/website-lead'
import { notifyStaffOfWebsiteLead } from '@/lib/notifications'

/**
 * Corporate portal sign-up: the person is recorded in CRM > Leads with name, email, phone and company, linked to the
 * existing company (by e-mail domain, existing contact or company name) instead of creating a duplicate. No password
 * is ever written to the CRM. Failures are logged only: they never undo the sign-up.
 */
export async function recordCorporateSignupLead(
  admin: SupabaseClient,
  input: { userId: string; fullName: string; email: string; phone: string | null; companyName: string; emailVerified?: boolean },
) {
  try {
    const domainCompany = await companyForEmailDomain(admin, input.email)
    const note = [
      'Corporate portal sign-up',
      `Name: ${input.fullName}`,
      `Email: ${input.email}`,
      input.phone ? `Phone: ${input.phone}` : '',
      input.companyName ? `Company (as typed): ${input.companyName}` : '',
      input.emailVerified === false
        ? `Email NOT verified (email sending is off).${domainCompany ? ` Domain matches ${domainCompany.name}, but` : ''} Check the person, then link them to their company in CRM to show its prices.`
        : domainCompany ? `Email domain matches ${domainCompany.name}: access is granted once the email is confirmed.` : 'No onboarded company matches this email domain: catalogue access is pending.',
    ]
      .filter(Boolean)
      .join('\n')
    const saved = await recordWebsiteLead(admin, {
      fullName: input.fullName,
      email: input.email,
      phone: input.phone,
      companyName: input.companyName || null,
      companyId: domainCompany?.id ?? null,
      note,
      contactKind: 'corporate',
      stage: 'cold',
    })
    if (!saved.ok) {
      console.error('[signup] lead not recorded:', saved.error)
      return
    }
    await notifyStaffOfWebsiteLead({
      leadId: saved.leadId,
      title: domainCompany ? `New portal user for ${domainCompany.name}` : 'Corporate access request (company not onboarded)',
      lines: note.split('\n').slice(1),
    })
  } catch (error) {
    console.error('[signup] lead recording failed:', (error as Error).message)
  }
}

/**
 * A client user with no company whose e-mail is CONFIRMED is linked to the company whose allowed e-mail domains
 * include their domain (exactly one such company). Unconfirmed addresses are never linked, so typing someone
 * else's work address cannot open a company's catalogue. Returns the linked company id, or null.
 */
export async function linkClientCompanyByDomain(
  admin: SupabaseClient,
  user: { id: string; email?: string | null; email_confirmed_at?: string | null; confirmed_at?: string | null; app_metadata?: Record<string, unknown> },
): Promise<string | null> {
  const email = String(user.email || '').trim().toLowerCase()
  if (!email || !(user.email_confirmed_at || user.confirmed_at)) return null
  // Created while email sending was off: the address was never proven, so staff link these by hand.
  if (user.app_metadata?.email_unverified === true) return null
  const company = await companyForEmailDomain(admin, email)
  if (!company) return null
  const { data, error } = await admin
    .from('profiles')
    .update({ company_id: company.id })
    .eq('id', user.id)
    .is('company_id', null)
    .eq('role', 'client_user')
    .select('id')
  if (error || !data || data.length === 0) return null
  return company.id
}
