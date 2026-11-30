'use server'

import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { RATE_LIMIT_MESSAGE, RATE_RULES, checkRateLimit, clientKeyFromHeaders } from '@/lib/security/rate-limit'
import { validateBulkEnquiry, type BulkEnquiryInput } from '@/lib/site/bulk-enquiry'
import { recordWebsiteLead } from '@/lib/leads/website-lead'
import { notifyStaffOfWebsiteLead } from '@/lib/notifications'
import { isUuid } from '@/lib/utils'

/**
 * Bulk enquiry from the personalized-gifts store. Saved in CRM > Leads (reusing the visitor's company, contact and
 * lead when they already exist) so sales can follow up on a possible corporate order.
 */
export async function submitBulkEnquiry(input: BulkEnquiryInput & { productId?: string; website?: string }): Promise<{ success?: true; error?: string }> {
  // Honeypot: bots fill every field.
  if (input.website) return { success: true }
  const limitKey = clientKeyFromHeaders(await headers(), RATE_RULES.enquiry.bucket)
  if (!(await checkRateLimit(createAdminClient(), RATE_RULES.enquiry, limitKey))) return { error: RATE_LIMIT_MESSAGE }

  const clean = {
    fullName: String(input.fullName || '').trim(),
    email: String(input.email || '').trim().toLowerCase(),
    phone: String(input.phone || '').trim(),
    companyName: String(input.companyName || '').trim(),
    productName: String(input.productName || '').trim(),
    quantity: String(input.quantity || '').trim(),
    requirements: String(input.requirements || '').trim(),
  }
  const invalid = validateBulkEnquiry(clean)
  if (invalid) return { error: invalid }

  const admin = createAdminClient()
  if (!admin) return { error: 'Unable to send this enquiry just now. Please try again shortly.' }

  // Name the product from the catalogue when the id is known, so a typed name can never impersonate another product.
  let productLine = clean.productName
  if (input.productId && isUuid(input.productId)) {
    const { data: product } = await admin.from('products').select('name, sku').eq('id', input.productId).maybeSingle()
    if (product) productLine = `${product.name} (${product.sku})`
  }
  const quantity = Number(clean.quantity.replace(/,/g, ''))
  const note = [
    'Bulk enquiry (personalized gifts store)',
    `Product: ${productLine}`,
    `Quantity: ${quantity}`,
    `Contact: ${clean.fullName}, ${clean.email}, ${clean.phone}`,
    clean.companyName ? `Company: ${clean.companyName}` : 'Company: not given (individual)',
    clean.requirements ? `Requirements: ${clean.requirements}` : '',
  ]
    .filter(Boolean)
    .join('\n')

  const saved = await recordWebsiteLead(admin, {
    fullName: clean.fullName,
    email: clean.email,
    phone: clean.phone,
    companyName: clean.companyName,
    note,
    contactKind: clean.companyName ? 'corporate' : 'direct',
    individual: !clean.companyName,
    stage: 'warm',
  })
  if (!saved.ok) return { error: 'Unable to save this enquiry. Please try again.' }

  await notifyStaffOfWebsiteLead({ leadId: saved.leadId, title: `Bulk enquiry: ${quantity} × ${productLine}`, lines: note.split('\n') })
  return { success: true }
}
