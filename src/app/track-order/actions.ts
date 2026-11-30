'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { CLIENT_STATUS_LABELS } from '@/lib/order-workflow'
import { headers } from 'next/headers'
import { RATE_LIMIT_MESSAGE, RATE_RULES, checkRateLimit, clientKeyFromHeaders } from '@/lib/security/rate-limit'
import { isValidTrackingLookup, normalizeOrderNumber } from '@/lib/orders/tracking-lookup'
import { oneRelation } from '@/lib/utils'
import { isMissingColumnError } from '@/lib/supabase/tolerant'
import { safeTrackingUrl } from '@/lib/orders/tracking-link'

export type TrackedOrder = {
  orderNumber: string
  statusLabel: string
  placedOn: string
  total: number | null
  items: { description: string; quantity: number }[]
  courierPartner: string | null
  trackingNumber: string | null
  trackingUrl: string | null
  dispatchNotes: string | null
  dispatchDate: string | null
  expectedDelivery: string | null
  deliveredOn: string | null
  delivered: boolean
}

export type TrackResult = { order: TrackedOrder } | { error: string }

const NOT_FOUND = 'We could not find an order with those details. Check the order number and the email used at checkout or on file.'

/**
 * Public order lookup (B2C and B2B).
 * Both the order number and a verified email must match (storefront checkout email for B2C,
 * or order contact / company contact email for B2B).
 * Every failure returns the same message so the form cannot be used to discover
 * which order numbers exist. Only customer-safe fields are returned (no supplier,
 * cost, margin or internal notes).
 */
export async function trackOrder(orderNumberRaw: string, emailRaw: string): Promise<TrackResult> {
  // Order lookups are rate limited so the form cannot be used to guess order numbers and emails.
  const limitKey = clientKeyFromHeaders(await headers(), RATE_RULES.track.bucket)
  if (!(await checkRateLimit(createAdminClient(), RATE_RULES.track, limitKey))) return { error: RATE_LIMIT_MESSAGE }

  const lookup = isValidTrackingLookup(orderNumberRaw, emailRaw)
  if (!lookup) return { error: 'Enter your order number and the email address used at checkout or on file.' }

  const admin = createAdminClient()
  if (!admin) return { error: 'Order tracking is unavailable right now. Please try again shortly.' }

  const baseColumns = `
      id,
      order_number,
      status,
      order_value,
      created_at,
      storefront_checkout_id,
      contact_id,
      company_id,
      dispatch_date,
      expected_delivery_date,
      actual_delivery_date,
      tracking_number,
      courier_partner:courier_partners(name)`
  const orderNumber = normalizeOrderNumber(orderNumberRaw)
  // tracking_url / dispatch_notes arrive with migration 20261106: read them when they exist.
  let lookup1 = await admin.from('orders').select(`${baseColumns}, tracking_url, dispatch_notes`).eq('order_number', orderNumber).maybeSingle()
  if (isMissingColumnError(lookup1.error)) lookup1 = await admin.from('orders').select(baseColumns).eq('order_number', orderNumber).maybeSingle()
  const order = lookup1.data as (Record<string, unknown> & { tracking_url?: string | null; dispatch_notes?: string | null }) | null
  const error = lookup1.error
  if (error) {
    console.error('[track-order] lookup failed', error.message)
    return { error: 'Order tracking is unavailable right now. Please try again shortly.' }
  }
  if (!order) return { error: NOT_FOUND }

  const targetEmail = lookup.email.toLowerCase()
  let emailMatched = false

  // 1. Check B2C storefront checkout email
  if (order.storefront_checkout_id) {
    const { data: checkout } = await admin
      .from('storefront_checkouts')
      .select('customer_email')
      .eq('id', order.storefront_checkout_id)
      .maybeSingle()
    if (checkout && String(checkout.customer_email || '').trim().toLowerCase() === targetEmail) {
      emailMatched = true
    }
  }

  // 2. Check B2B order contact email
  if (!emailMatched && order.contact_id) {
    const { data: contact } = await admin
      .from('contacts')
      .select('email')
      .eq('id', order.contact_id)
      .maybeSingle()
    if (contact && String(contact.email || '').trim().toLowerCase() === targetEmail) {
      emailMatched = true
    }
  }

  // 3. Check B2B company contacts
  if (!emailMatched && order.company_id) {
    const { data: companyContacts } = await admin
      .from('contacts')
      .select('email')
      .eq('company_id', order.company_id)
    if (companyContacts?.some((c) => String(c.email || '').trim().toLowerCase() === targetEmail)) {
      emailMatched = true
    }
  }

  if (!emailMatched) return { error: NOT_FOUND }

  const { data: items } = await admin.from('order_items').select('description, quantity').eq('order_id', order.id)

  const courier = oneRelation(order.courier_partner as { name: string } | { name: string }[] | null)

  return {
    order: {
      orderNumber: order.order_number as string,
      statusLabel: CLIENT_STATUS_LABELS[order.status as string] || String(order.status),
      placedOn: order.created_at as string,
      total: order.order_value == null ? null : Number(order.order_value),
      items: (items || []).map((item) => ({ description: String(item.description || 'Item'), quantity: Number(item.quantity) || 0 })),
      courierPartner: courier?.name ? String(courier.name) : null,
      trackingNumber: order.tracking_number ? String(order.tracking_number) : null,
      trackingUrl: safeTrackingUrl(order.tracking_url),
      dispatchNotes: order.dispatch_notes ? String(order.dispatch_notes).slice(0, 1000) : null,
      dispatchDate: order.dispatch_date ? String(order.dispatch_date) : null,
      expectedDelivery: order.expected_delivery_date ? String(order.expected_delivery_date) : null,
      deliveredOn: order.actual_delivery_date ? String(order.actual_delivery_date) : null,
      delivered: order.status === 'delivered',
    },
  }
}
