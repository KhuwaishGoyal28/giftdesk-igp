import type { SupabaseClient } from '@supabase/supabase-js'
import { createAdminClient } from '@/lib/supabase/admin'
import { notifyOrderCreated } from '@/lib/notifications'
import { formatCustomization } from '@/lib/products/customization'
import { assignPreferredSuppliers } from '@/lib/orders/preferred-suppliers'
import { INDIVIDUAL_COMPANY_TYPE } from '@/lib/companies/individual'
import { exactIlike } from '@/lib/security/like'
import { checkoutTotals, gstRate, round2 } from '@/lib/checkout/pricing'
import { calculateLineGstSplit } from '@/lib/invoices/gst'
import { isMissingColumnError, withoutKeys } from '@/lib/supabase/tolerant'

type CheckoutRow = {
  id: string
  order_id: string | null
  company_id: string | null
  contact_id: string | null
  customer_name: string
  customer_email: string
  customer_phone: string
  delivery_address_line: string
  delivery_city: string
  delivery_state: string | null
  delivery_postal_code: string | null
  delivery_country: string
  total_amount: number
  delivery_charge?: number | null
  discount_amount?: number | null
  promo_code?: string | null
  billing_company_name?: string | null
  billing_gstin?: string | null
  billing_address?: string | null
  billing_state?: string | null
}

type TaxContext = { defaultGst: number; sellerState: string | null }

async function taxContext(admin: SupabaseClient): Promise<TaxContext> {
  const { data } = await admin.from('org_settings').select('*').limit(1).maybeSingle()
  return { defaultGst: gstRate(data?.default_tax_percent), sellerState: (data?.seller_state as string | null) || null }
}

/** Where the supply is taxed: the billing state for a company invoice, otherwise the delivery state. */
function placeOfSupply(checkout: CheckoutRow) {
  return (checkout.billing_company_name && checkout.billing_state) || checkout.delivery_state || null
}

function todayInIndia() {
  return new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/**
 * The CRM customer for a paid checkout. Created here, after payment, so an
 * abandoned or failed checkout never adds companies/contacts to the CRM.
 * A returning customer (same email) reuses their existing company and contact.
 */
async function resolveCustomer(admin: SupabaseClient, checkout: CheckoutRow): Promise<{ companyId: string; contactId: string } | { error: string }> {
  if (checkout.company_id && checkout.contact_id) {
    return { companyId: checkout.company_id, contactId: checkout.contact_id }
  }

  const email = checkout.customer_email.trim().toLowerCase()
  // limit(1), not maybeSingle(): two contacts can share an email, and
  // maybeSingle() would error on that and silently create a duplicate company.
  // The email is matched LITERALLY (wildcards escaped), and only a contact that belongs to an individual-customer
  // company is reused: an online buyer must never be attached to a corporate client, a lead or a staff-linked contact
  // just because they typed that person's address. Typing someone's email also never rewrites their name.
  const { data: existingContacts } = await admin
    .from('contacts')
    .select('id, company_id, phone')
    .ilike('email', exactIlike(email))
    .order('created_at')
    .limit(20)
  let existing: { id: string; company_id: string | null; phone: string | null } | undefined
  if (existingContacts && existingContacts.length > 0) {
    const companyIds = Array.from(new Set(existingContacts.map((c) => c.company_id as string | null).filter(Boolean))) as string[]
    const { data: companies } = companyIds.length ? await admin.from('companies').select('id, company_type').in('id', companyIds) : { data: [] }
    const individual = new Set((companies || []).filter((c) => c.company_type === INDIVIDUAL_COMPANY_TYPE).map((c) => c.id as string))
    existing = existingContacts.find((c) => c.company_id && individual.has(c.company_id as string)) as typeof existing
  }

  let companyId: string
  let contactId: string
  let createdCompanyId: string | null = null

  if (existing?.company_id) {
    companyId = existing.company_id as string
    contactId = existing.id as string
    // Only fill a missing phone number; never overwrite what is already on record.
    if (!existing.phone) await admin.from('contacts').update({ phone: checkout.customer_phone }).eq('id', contactId)
  } else {
    const { data: ownerRow } = await admin
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .eq('is_active', true)
      .order('created_at')
      .limit(1)
      .maybeSingle()
    const { data: company, error: companyError } = await admin
      .from('companies')
      .insert({
        name: `${checkout.customer_name} (Individual Customer)`,
        company_type: INDIVIDUAL_COMPANY_TYPE,
        status: 'active',
        owner_id: ownerRow?.id ?? null,
        city: checkout.delivery_city,
        notes: 'Individual customer, created from a paid personalized-gifts order.',
      })
      .select('id')
      .single()
    if (companyError || !company) return { error: companyError?.message || 'Could not create the customer.' }
    companyId = company.id as string
    createdCompanyId = companyId

    const { data: contact, error: contactError } = await admin
      .from('contacts')
      .insert({
        company_id: companyId,
        full_name: checkout.customer_name,
        email,
        phone: checkout.customer_phone,
        contact_type: 'primary',
        kind: 'direct',
      })
      .select('id')
      .single()
    if (contactError || !contact) {
      await admin.from('companies').delete().eq('id', companyId)
      return { error: contactError?.message || 'Could not create the customer contact.' }
    }
    contactId = contact.id as string
  }

  // Attach to the checkout only if nobody else did first.
  const { data: claimed } = await admin
    .from('storefront_checkouts')
    .update({ company_id: companyId, contact_id: contactId })
    .eq('id', checkout.id)
    .is('company_id', null)
    .select('id')
  if (!claimed || claimed.length === 0) {
    if (createdCompanyId) {
      // Lost a race: remove the duplicate we just created and use the winner's.
      await admin.from('contacts').delete().eq('company_id', createdCompanyId)
      await admin.from('companies').delete().eq('id', createdCompanyId)
    }
    const { data: fresh } = await admin.from('storefront_checkouts').select('company_id, contact_id').eq('id', checkout.id).single()
    if (fresh?.company_id && fresh.contact_id) return { companyId: fresh.company_id as string, contactId: fresh.contact_id as string }
    return { error: 'Could not attach the customer to this checkout.' }
  }
  return { companyId, contactId }
}

async function ensureLead(admin: SupabaseClient, companyId: string, contactId: string, orderNumber: string, value: number) {
  const { data: leads } = await admin.from('leads').select('id').eq('company_id', companyId).limit(1)
  if (leads && leads.length > 0) return
  const { data: company } = await admin.from('companies').select('owner_id').eq('id', companyId).maybeSingle()
  const { error } = await admin.from('leads').insert({
    company_id: companyId,
    contact_id: contactId,
    owner_id: company?.owner_id ?? null,
    source: 'website',
    stage: 'client',
    estimated_value: value,
    notes: `Personalized-gifts customer. First paid online order ${orderNumber}.`,
  })
  if (error) console.error('[checkout] lead for paid order failed', error.message)
}

/** CRM > Invoices and Payments entries for an order that was paid online. Idempotent per order. */
async function recordOnlinePayment(
  admin: SupabaseClient,
  order: { id: string; number: string; companyId: string; amount: number },
  reference: string | null,
  gst?: { checkout: CheckoutRow; items: CheckoutItemRow[]; tax: TaxContext },
) {
  const { data: existing } = await admin.from('invoices').select('id').eq('order_id', order.id).limit(1)
  if (existing && existing.length > 0) {
    // The invoice survived an earlier attempt; make sure its payment entry did too.
    const { data: paid } = await admin.from('payments').select('id').eq('invoice_id', existing[0].id).limit(1)
    if (!paid || paid.length === 0) {
      const repairDate = todayInIndia()
      const { error: repairError } = await admin.from('payments').insert({
        invoice_id: existing[0].id,
        payment_date: repairDate,
        amount: order.amount,
        method: 'other',
        reference,
        notes: 'Online payment from the personalized-gifts checkout.',
      })
      if (repairError) console.error('[checkout] payment repair failed', repairError.message)
    }
    return
  }

  const { data: invoiceNumber, error: numberError } = await admin.rpc('next_invoice_number')
  if (numberError || !invoiceNumber) {
    console.error('[checkout] invoice number failed', numberError?.message)
    return
  }
  const today = todayInIndia()
  const invoiceLines = gst ? invoiceLinesFor(gst.checkout, gst.items, gst.tax) : []
  const sum = (key: 'taxable' | 'cgst' | 'sgst' | 'igst') => round2(invoiceLines.reduce((acc, line) => acc + line[key], 0))
  const billing = gst?.checkout.billing_company_name ? gst.checkout : null
  const invoiceRow = {
    invoice_number: invoiceNumber,
    order_id: order.id,
    company_id: order.companyId,
    invoice_date: today,
    due_date: today,
    amount: order.amount,
    status: 'paid',
    notes: [
      `Paid online (personalized-gifts checkout) for order ${order.number}. Prices include GST.`,
      gst?.checkout.promo_code ? `Promo code ${gst.checkout.promo_code}: -${Number(gst.checkout.discount_amount) || 0}.` : '',
    ]
      .filter(Boolean)
      .join(' '),
    ...(invoiceLines.length > 0
      ? {
          taxable_amount: sum('taxable'),
          cgst_amount: sum('cgst'),
          sgst_amount: sum('sgst'),
          igst_amount: sum('igst'),
          place_of_supply_state: placeOfSupply(gst!.checkout),
          seller_state: gst!.tax.sellerState,
        }
      : {}),
    ...(billing
      ? {
          buyer_name: billing.billing_company_name,
          buyer_gstin: billing.billing_gstin || null,
          buyer_address: billing.billing_address || [billing.delivery_address_line, billing.delivery_city, billing.delivery_postal_code].filter(Boolean).join(', '),
          buyer_state: billing.billing_state || billing.delivery_state || null,
        }
      : {}),
  }
  // Buyer columns arrive with 20261106; GST split columns arrive with 20261103. Retry without each
  // group (and then without both) so a paid order still gets an invoice if either migration is missing.
  const INVOICE_BUYER_KEYS = ['buyer_name', 'buyer_gstin', 'buyer_address', 'buyer_state'] as const
  const INVOICE_GST_KEYS = ['taxable_amount', 'cgst_amount', 'sgst_amount', 'igst_amount', 'place_of_supply_state', 'seller_state'] as const
  const fallbackNotes = billing
    ? `${invoiceRow.notes} Bill to: ${billing.billing_company_name}${billing.billing_gstin ? `, GSTIN ${billing.billing_gstin}` : ''}.`
    : invoiceRow.notes
  let insertedInvoice = await admin.from('invoices').insert(invoiceRow).select('id').single()
  if (isMissingColumnError(insertedInvoice.error)) {
    insertedInvoice = await admin
      .from('invoices')
      .insert({ ...withoutKeys(invoiceRow, INVOICE_BUYER_KEYS), notes: fallbackNotes })
      .select('id')
      .single()
  }
  if (isMissingColumnError(insertedInvoice.error)) {
    insertedInvoice = await admin
      .from('invoices')
      .insert({ ...withoutKeys(invoiceRow, INVOICE_GST_KEYS) })
      .select('id')
      .single()
  }
  if (isMissingColumnError(insertedInvoice.error)) {
    insertedInvoice = await admin
      .from('invoices')
      .insert({ ...withoutKeys(invoiceRow, [...INVOICE_BUYER_KEYS, ...INVOICE_GST_KEYS]), notes: fallbackNotes })
      .select('id')
      .single()
  }
  const { data: invoice, error: invoiceError } = insertedInvoice
  if (invoiceError || !invoice) {
    console.error('[checkout] invoice insert failed', invoiceError?.message)
    return
  }
  if (invoiceLines.length > 0) {
    const { error: linesError } = await admin.from('invoice_items').insert(invoiceLines.map((line) => ({ ...line, invoice_id: invoice.id })))
    if (linesError) console.error('[checkout] invoice lines insert failed', linesError.message)
  }
  const { error: paymentError } = await admin.from('payments').insert({
    invoice_id: invoice.id,
    payment_date: today,
    amount: order.amount,
    method: 'other',
    reference,
    notes: 'Online payment from the personalized-gifts checkout.',
  })
  if (paymentError) console.error('[checkout] payment insert failed', paymentError.message)
}

type CheckoutItemRow = {
  product_id: string
  variant_id: string | null
  quantity: number
  unit_price: number
  mrp_snapshot: number | null
  line_total: number
  gst_percent?: number | null
  customization: Record<string, string> | null
  /** Chosen size (migration 20261130), or null/absent for products without sizes. */
  size?: string | null
  product?: { name?: string; hsn_code?: string | null } | { name?: string; hsn_code?: string | null }[] | null
  variant?: { colour?: string; display_name?: string } | { colour?: string; display_name?: string }[] | null
}

/** Per-line GST for a paid checkout: prices are GST-inclusive and the promo discount is shared across lines. */
function lineTaxes(checkout: CheckoutRow, items: CheckoutItemRow[], tax: TaxContext) {
  return checkoutTotals({
    lines: items.map((item) => ({ lineTotal: Number(item.line_total) || 0, gstPercent: gstRate(item.gst_percent, tax.defaultGst) })),
    discount: Number(checkout.discount_amount) || 0,
    delivery: Number(checkout.delivery_charge) || 0,
    deliveryGstPercent: tax.defaultGst,
  })
}

/** Invoice lines (products, then shipping) with the CGST/SGST or IGST split, for accounting and Tally. */
function invoiceLinesFor(checkout: CheckoutRow, items: CheckoutItemRow[], tax: TaxContext) {
  const totals = lineTaxes(checkout, items, tax)
  const pos = placeOfSupply(checkout)
  const lines = items.map((item, index) => {
    const product = Array.isArray(item.product) ? item.product[0] : item.product
    const variant = Array.isArray(item.variant) ? item.variant[0] : item.variant
    const rate = gstRate(item.gst_percent, tax.defaultGst)
    const split = calculateLineGstSplit(totals.lines[index].base, rate, tax.sellerState, pos)
    const qty = Number(item.quantity) || 1
    return {
      description: [product?.name || 'Product', variant?.display_name || variant?.colour || '', item.size ? `Size ${item.size}` : ''].filter(Boolean).join(' — '),
      hsn_code: (product as { hsn_code?: string | null } | undefined)?.hsn_code || null,
      qty,
      unit_price: round2((Number(item.line_total) || 0) / (1 + rate / 100) / qty),
      discount: round2(totals.lines[index].discount / (1 + rate / 100)),
      taxable: split.taxable,
      gst_percent: rate,
      cgst: split.cgst,
      sgst: split.sgst,
      igst: split.igst,
      total: totals.lines[index].net,
    }
  })
  const delivery = Number(checkout.delivery_charge) || 0
  if (delivery > 0) {
    const base = round2(delivery / (1 + tax.defaultGst / 100))
    const split = calculateLineGstSplit(base, tax.defaultGst, tax.sellerState, pos)
    lines.push({ description: 'Shipping', hsn_code: null, qty: 1, unit_price: base, discount: 0, taxable: split.taxable, gst_percent: tax.defaultGst, cgst: split.cgst, sgst: split.sgst, igst: split.igst, total: delivery })
  }
  return lines
}

function buildOrderItems(orderId: string, items: CheckoutItemRow[], taxes?: ReturnType<typeof lineTaxes>, defaultGst = 18) {
  return items.map((item, index) => {
    const product = Array.isArray(item.product) ? item.product[0] : item.product
    const variant = Array.isArray(item.variant) ? item.variant[0] : item.variant
    const variantLabel = variant?.display_name || variant?.colour
    const customizationSummary = formatCustomization(item.customization, '; ')
    const descriptionParts = [product?.name || 'Product', variantLabel ? `Colour: ${variantLabel}` : '', item.size ? `Size: ${item.size}` : '', customizationSummary].filter(Boolean)
    return {
      order_id: orderId,
      product_id: item.product_id,
      variant_id: item.variant_id,
      description: descriptionParts.join(' — '),
      quantity: item.quantity,
      unit_price: item.unit_price,
      mrp_snapshot: item.mrp_snapshot,
      // What was actually paid for the line (after any promo share), GST included.
      line_total: taxes ? taxes.lines[index].net : item.line_total,
      customization: item.customization,
      ...(item.size ? { size: item.size } : {}),
      ...(taxes
        ? {
            tax_percent: gstRate(item.gst_percent, defaultGst),
            taxable: taxes.lines[index].base,
            discount_percent: Number(item.line_total) > 0 ? round2((taxes.lines[index].discount / Number(item.line_total)) * 100) : 0,
          }
        : {}),
    }
  })
}

/** Inserts order lines, retrying without the GST columns if the database does not have them. */
async function insertOrderItems(admin: SupabaseClient, rows: ReturnType<typeof buildOrderItems>) {
  let { error } = await admin.from('order_items').insert(rows)
  if (isMissingColumnError(error)) ({ error } = await admin.from('order_items').insert(rows.map((row) => withoutKeys(row, ['tax_percent', 'taxable', 'discount_percent']))))
  return { error }
}

/** An order younger than this may still be mid-creation by a concurrent caller, so it is not repaired. */
const REPAIR_AFTER_MS = 60_000

/**
 * A previous attempt created the order row but may have stopped before the items, the invoice or the
 * payment entry were written (a transient database error). Fill in whatever is missing. Safe to repeat:
 * items are only inserted when the order has none, and the invoice/payment step is idempotent.
 */
async function completeExistingOrder(
  admin: SupabaseClient,
  checkout: CheckoutRow,
  existing: { id: string; order_number: string | null; company_id: string | null; created_at: string | null },
  items: CheckoutItemRow[],
  reference: string | null,
): Promise<{ orderId: string }> {
  const age = existing.created_at ? Date.now() - new Date(existing.created_at).getTime() : Infinity
  if (age < REPAIR_AFTER_MS) return { orderId: existing.id }

  const tax = await taxContext(admin)
  const { count } = await admin.from('order_items').select('id', { count: 'exact', head: true }).eq('order_id', existing.id)
  if (!count) {
    const { error } = await insertOrderItems(admin, buildOrderItems(existing.id, items, lineTaxes(checkout, items, tax), tax.defaultGst))
    if (error) console.error('[checkout] order items repair failed', error.message)
    else await assignPreferredSuppliers(admin, existing.id)
  }
  if (!checkout.order_id) await admin.from('storefront_checkouts').update({ order_id: existing.id, status: 'paid' }).eq('id', checkout.id)
  if (existing.company_id) {
    await recordOnlinePayment(admin, { id: existing.id, number: existing.order_number || '', companyId: existing.company_id, amount: Number(checkout.total_amount) || 0 }, reference, { checkout, items, tax })
  }
  await admin.rpc('redeem_promo_code', { p_checkout_id: checkout.id })
  return { orderId: existing.id }
}

/**
 * Creates the real orders/order_items rows from a paid checkout, so
 * fulfilment staff see it in the exact same CRM pipeline as every other
 * order. Idempotent at the DATABASE level: orders.storefront_checkout_id is
 * unique, so even two truly concurrent callers (duplicate PayU callbacks, or
 * the demo/PayU paths racing) can only ever insert one order - the loser's
 * insert hits the unique index and it returns the winner's order instead.
 */
export async function createOrderFromCheckout(
  checkoutId: string,
  payment?: { reference: string | null },
): Promise<{ orderId: string } | { error: string }> {
  const admin = createAdminClient()
  if (!admin) return { error: 'Service unavailable.' }

  const { data: checkoutData, error: checkoutError } = await admin
    .from('storefront_checkouts')
    .select('*')
    .eq('id', checkoutId)
    .single()
  if (checkoutError || !checkoutData) return { error: checkoutError?.message || 'Checkout not found.' }
  const checkout = checkoutData as CheckoutRow

  const { data: items, error: itemsError } = await admin
    .from('storefront_checkout_items')
    .select('*, product:products(name, hsn_code), variant:product_variants(colour, display_name)')
    .eq('checkout_id', checkoutId)
  if (itemsError) return { error: itemsError.message }
  if (!items || items.length === 0) return { error: 'Checkout has no items.' }

  // Already created (duplicate callback, or a retry after a partial failure): never create a second order,
  // but do complete anything the first attempt left unfinished.
  const { data: alreadyThere } = await admin
    .from('orders')
    .select('id, order_number, company_id, created_at')
    .eq('storefront_checkout_id', checkout.id)
    .maybeSingle()
  if (alreadyThere) return completeExistingOrder(admin, checkout, alreadyThere, items as CheckoutItemRow[], payment?.reference || null)
  if (checkout.order_id) return { orderId: checkout.order_id }

  const customer = await resolveCustomer(admin, checkout)
  if ('error' in customer) return { error: customer.error }

  const { data: orderNumber, error: orderNumberError } = await admin.rpc('next_order_number')
  if (orderNumberError || !orderNumber) return { error: orderNumberError?.message || 'Could not allocate an order number.' }

  const shippingAddress = {
    name: checkout.customer_name,
    phone: checkout.customer_phone,
    email: checkout.customer_email,
    address_line: checkout.delivery_address_line,
    city: checkout.delivery_city,
    state: checkout.delivery_state,
    postal_code: checkout.delivery_postal_code,
    country: checkout.delivery_country,
  }

  const { data: order, error: orderError } = await admin
    .from('orders')
    .insert({
      order_number: orderNumber,
      company_id: customer.companyId,
      contact_id: customer.contactId,
      order_value: checkout.total_amount,
      status: 'created',
      order_type: 'b2c',
      payment_status: 'paid',
      payment_reference: payment?.reference || null,
      storefront_checkout_id: checkout.id,
      shipping_address: shippingAddress,
      notes: [
        `B2C storefront order. Delivery: ${checkout.delivery_address_line}, ${checkout.delivery_city}${checkout.delivery_state ? `, ${checkout.delivery_state}` : ''}${checkout.delivery_postal_code ? ` ${checkout.delivery_postal_code}` : ''}, ${checkout.delivery_country}.`,
        checkout.promo_code ? `Promo code ${checkout.promo_code} (-${Number(checkout.discount_amount) || 0}).` : '',
        checkout.billing_company_name
          ? `GST invoice to ${checkout.billing_company_name}${checkout.billing_gstin ? `, GSTIN ${checkout.billing_gstin}` : ''}.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
    })
    .select('id')
    .single()

  if (orderError?.code === '23505') {
    // Lost a race to a concurrent caller for this same checkout - return its order.
    const { data: existing } = await admin.from('orders').select('id, order_number, company_id, created_at').eq('storefront_checkout_id', checkout.id).maybeSingle()
    if (existing) return completeExistingOrder(admin, checkout, existing, items as CheckoutItemRow[], payment?.reference || null)
  }
  if (orderError || !order) return { error: orderError?.message || 'Could not create the order.' }

  const tax = await taxContext(admin)
  const typedItems = items as CheckoutItemRow[]
  const orderItems = buildOrderItems(order.id, typedItems, lineTaxes(checkout, typedItems, tax), tax.defaultGst)

  const { error: orderItemsError } = await insertOrderItems(admin, orderItems)
  if (orderItemsError) return { error: orderItemsError.message }

  const { error: updateError } = await admin
    .from('storefront_checkouts')
    .update({ order_id: order.id, status: 'paid' })
    .eq('id', checkoutId)
  if (updateError) return { error: updateError.message }

  // Back-office bookkeeping. None of it may undo a paid order, so failures are logged, not returned.
  const supplierResult = await assignPreferredSuppliers(admin, order.id)
  if (supplierResult.error) console.error('[checkout] supplier auto-assign failed', supplierResult.error)
  await ensureLead(admin, customer.companyId, customer.contactId, orderNumber as string, Number(checkout.total_amount) || 0)
  await recordOnlinePayment(
    admin,
    { id: order.id, number: orderNumber as string, companyId: customer.companyId, amount: Number(checkout.total_amount) || 0 },
    payment?.reference || null,
    { checkout, items: typedItems, tax },
  )
  // One use of the promo code, counted once per checkout (no-op without a code or before migration 20261106).
  const { error: promoError } = await admin.rpc('redeem_promo_code', { p_checkout_id: checkout.id })
  if (promoError && !/redeem_promo_code|function/i.test(promoError.message)) console.error('[checkout] promo redeem failed', promoError.message)

  await notifyOrderCreated(order.id)
  return { orderId: order.id }
}
