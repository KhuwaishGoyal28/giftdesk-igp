'use server'

import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { RATE_LIMIT_MESSAGE, RATE_RULES, checkRateLimit, clientKeyFromHeaders } from '@/lib/security/rate-limit'
import { recordWebsiteLead } from '@/lib/leads/website-lead'
import { notifyStaffOfWebsiteLead } from '@/lib/notifications'
import { QUANTITY_BANDS, validateQuickBulkEnquiry, type QuickBulkEnquiry } from '@/lib/site/quick-bulk-enquiry'

/**
 * The short bulk-enquiry form on the home pages (name, work email, phone, quantity band, message).
 * Saved in CRM > Leads like the other website enquiries (reusing an existing contact/lead for the same email) and
 * staff are notified. Rate-limited, with a honeypot field for bots.
 */
export async function submitQuickBulkEnquiry(input: QuickBulkEnquiry & { website?: string; mode?: string }): Promise<{ success?: true; error?: string }> {
  if (input.website) return { success: true }
  const limitKey = clientKeyFromHeaders(await headers(), RATE_RULES.enquiry.bucket)
  if (!(await checkRateLimit(createAdminClient(), RATE_RULES.enquiry, limitKey))) return { error: RATE_LIMIT_MESSAGE }

  const clean: QuickBulkEnquiry = {
    fullName: String(input.fullName || '').trim(),
    email: String(input.email || '').trim().toLowerCase(),
    phone: String(input.phone || '').trim(),
    quantity: String(input.quantity || '').trim(),
    message: String(input.message || '').trim(),
  }
  const invalid = validateQuickBulkEnquiry(clean)
  if (invalid) return { error: invalid }

  const admin = createAdminClient()
  if (!admin) return { error: 'Unable to send this enquiry just now. Please try again shortly.' }

  const corporate = input.mode === 'corporate'
  const band = QUANTITY_BANDS.find((b) => b.value === clean.quantity)?.label || clean.quantity
  const note = [
    `Bulk enquiry (home page, ${corporate ? 'corporate' : 'personal'} store)`,
    `Quantity: ${band} pieces`,
    `Contact: ${clean.fullName}, ${clean.email}, ${clean.phone}`,
    clean.message ? `Message: ${clean.message}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const saved = await recordWebsiteLead(admin, {
    fullName: clean.fullName,
    email: clean.email,
    phone: clean.phone,
    companyName: '',
    note,
    contactKind: corporate ? 'corporate' : 'direct',
    individual: true,
    stage: 'warm',
  })
  if (!saved.ok) return { error: 'Unable to save this enquiry. Please try again.' }

  await notifyStaffOfWebsiteLead({ leadId: saved.leadId, title: `Bulk enquiry: ${band} pieces`, lines: note.split('\n') })
  return { success: true }
}
