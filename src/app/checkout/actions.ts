'use server'

import { pickSize, sizesOf } from '@/lib/products/sizes'
import { createAdminClient } from '@/lib/supabase/admin'
import { isClientPortalUser } from '@/lib/auth/client-guard'
import { b2bOnlyProductIds } from '@/lib/catalogue/channel'
import { isUuid } from '@/lib/utils'
import { PERSONALISATION_MAX, type CartItem } from '@/lib/site/cart'
import { RATE_LIMIT_MESSAGE } from '@/lib/security/rate-limit'
import { RATE_RULES, isRateLimited } from '@/lib/security/rate-limit-server'
import { deliveryChargeFor } from '@/lib/checkout/delivery'
import { validateCheckoutCustomer, type CheckoutCustomer, type CheckoutFieldErrors } from '@/lib/checkout/validation'
import { checkoutTotals, gstRate, validateCheckoutBilling, type CheckoutBilling, type CheckoutBillingErrors } from '@/lib/checkout/pricing'
import { isMissingColumnError, withoutKeys } from '@/lib/supabase/tolerant'

/** Columns added by migration 20261106; the checkout is still created without them before it is applied. */
const NEW_CHECKOUT_COLUMNS = ['unit_count', 'taxable_amount', 'gst_amount', 'billing_company_name', 'billing_gstin', 'billing_address', 'billing_state'] as const

const CUSTOMIZATION_UNSUPPORTED_MESSAGE =
  'Personalisation is not available on individual orders. Please remove it from your cart and try again.'

function hasCustomizationPayload(item: unknown): boolean {
  if (!item || typeof item !== 'object') return false
  const { customization, customizationFilePath } = item as { customization?: unknown; customizationFilePath?: unknown }
  if (typeof customizationFilePath === 'string' ? customizationFilePath.trim() !== '' : Boolean(customizationFilePath)) return true
  if (customization && typeof customization === 'object') return Object.keys(customization).length > 0
  return Boolean(customization)
}

/**
 * Creates a real checkout from the cart — this is the "real order, not just
 * a lead" entry point. Every price is re-resolved from the database here;
 * whatever price/total the browser sent along with the cart is ignored.
 */
export async function createCheckout(
  cartItems: CartItem[],
  customer: CheckoutCustomer,
  billing?: Partial<CheckoutBilling>,
): Promise<{ error?: string; fieldErrors?: CheckoutFieldErrors; billingErrors?: CheckoutBillingErrors; checkoutId?: string }> {
  // Corporate (B2B) client users order through requirements and quotations, never B2C checkout.
  if (await isClientPortalUser()) {
    return { error: 'Corporate accounts request products through the client portal. Please use Requirements instead of checkout.' }
  }

  if (await isRateLimited(RATE_RULES.order)) return { error: RATE_LIMIT_MESSAGE }

  // Never trust the browser's validation: re-check every field here.
  const { errors, value } = validateCheckoutCustomer(customer)
  if (Object.keys(errors).length > 0) return { error: 'Please fix the highlighted fields.', fieldErrors: errors }
  const { fullName, email, phone, addressLine, city } = value
  const state = value.state || null
  const postalCode = value.postalCode
  const billingCheck = validateCheckoutBilling(billing)
  if (Object.keys(billingCheck.errors).length > 0) return { error: 'Please fix the highlighted billing fields.', billingErrors: billingCheck.errors }
  const billingValue = billingCheck.value

  if (!Array.isArray(cartItems) || cartItems.length === 0) return { error: 'Your cart is empty.' }

  // Individual orders do not support personalisation. Refuse (rather than silently drop) before any database access.
  if (cartItems.some(hasCustomizationPayload)) return { error: CUSTOMIZATION_UNSUPPORTED_MESSAGE }

  const admin = createAdminClient()
  if (!admin) return { error: 'Unable to start checkout just now. Please try again shortly.' }

  const productIds = Array.from(new Set(cartItems.map((item) => item.id).filter(isUuid)))
  if (productIds.length === 0) return { error: 'Your cart items could not be resolved. Please re-add them.' }

  const [{ data: products, error: productsError }, { data: variants, error: variantsError }, { data: settings, error: settingsError }] = await Promise.all([
    admin.from('products').select('id, name, price, mrp, status, customization_enabled').in('id', productIds),
    admin.from('product_variants').select('id, product_id, colour, extra_price, status').in('product_id', productIds),
    // '*' so the shipping slabs are read when the column exists, without failing before it does.
    admin.from('org_settings').select('*').limit(1).maybeSingle(),
  ])
  if (productsError) return { error: productsError.message }
  // The delivery charge is part of what the customer pays: never fall back to "free" because settings could not be read.
  if (settingsError) return { error: 'Unable to start checkout just now. Please try again shortly.' }
  if (variantsError) return { error: variantsError.message }

  const b2bOnly = await b2bOnlyProductIds(admin, productIds)
  if (b2bOnly.size > 0) return { error: 'Some items in your cart are available to corporate customers only. Please remove them or request a quote.' }

  const productById = new Map((products || []).map((p) => [p.id, p]))
  const variantById = new Map((variants || []).map((v) => [v.id, v]))

  const resolvedItems: {
    product_id: string
    variant_id: string | null
    quantity: number
    unit_price: number
    mrp_snapshot: number | null
    line_total: number
    gst_percent: number
    customization: Record<string, string> | null
    size?: string
  }[] = []
  const defaultGst = gstRate(settings?.default_tax_percent)
  // Per-product GST rate (migration 20261106); without it every product uses the default rate.
  const { data: gstRows, error: gstError } = await admin.from('products').select('id, gst_percent').in('id', productIds)
  const gstByProduct = new Map(gstError ? [] : (gstRows || []).map((row) => [row.id as string, row.gst_percent as number | null]))
  // Product sizes (migration 20261130); before it, no product has sizes.
  const { data: sizeRows, error: sizeError } = await admin.from('products').select('id, sizes').in('id', productIds)
  const sizesByProduct = new Map(sizeError ? [] : ((sizeRows || []) as { id: string; sizes?: unknown }[]).map((row) => [row.id, sizesOf(row)]))

  for (const item of cartItems) {
    const product = productById.get(item.id)
    if (!product || product.status !== 'active') {
      return { error: `"${item.name}" is no longer available. Please remove it from your cart and try again.` }
    }
    const quantity = Math.round(Number(item.quantity) || 0)
    if (quantity < 1 || quantity > 999) return { error: `Please choose a quantity between 1 and 999 for "${item.name}".` }
    let unitPrice = Number(product.price) || 0
    let extra = 0
    let variantId: string | null = null
    if (item.variantId) {
      const variant = variantById.get(item.variantId)
      if (!variant || variant.product_id !== item.id || (variant.status && variant.status !== 'active')) {
        return { error: `The selected colour for "${item.name}" is no longer available.` }
      }
      variantId = variant.id
      extra = Number(variant.extra_price) || 0
      unitPrice += extra
    }
    if (unitPrice <= 0) return { error: `"${item.name}" is not available for online purchase right now.` }
    // A product with sizes needs one of its sizes; a product without sizes never carries one.
    const productSizes = sizesByProduct.get(product.id as string) || []
    const size = productSizes.length ? pickSize(productSizes, item.size) : null
    if (productSizes.length && !size) return { error: `Please choose a size for "${item.name}" (open it from your cart and pick a size).` }
    const mrpSnapshot = product.mrp != null ? Number(product.mrp) + extra : null
    // The only personalisation an individual order can carry: a short name or message, on products that allow it.
    const rawText = typeof item.personalisation === 'string' ? item.personalisation.replace(/\s+/g, ' ').trim() : ''
    if (rawText && !product.customization_enabled) return { error: `"${item.name}" cannot be personalised. Please remove the message and try again.` }
    if (rawText.length > PERSONALISATION_MAX) return { error: `Please keep the message for "${item.name}" under ${PERSONALISATION_MAX} characters.` }

    resolvedItems.push({
      product_id: product.id,
      variant_id: variantId,
      quantity,
      unit_price: unitPrice,
      mrp_snapshot: mrpSnapshot,
      line_total: Math.round(unitPrice * quantity * 100) / 100,
      gst_percent: gstRate(gstByProduct.get(product.id as string), defaultGst),
      customization: rawText ? { personalized_text: rawText } : null,
      ...(size ? { size } : {}),
    })
  }

  // Shop prices are GST-inclusive: no tax is added on top. The GST inside the price is worked out for the
  // breakup and the invoice. Any promo code is applied on the review page, the final step before payment.
  const unitCount = resolvedItems.reduce((sum, item) => sum + item.quantity, 0)
  const itemsTotal = Math.round(resolvedItems.reduce((sum, item) => sum + item.line_total, 0) * 100) / 100
  const deliveryCharge = deliveryChargeFor(itemsTotal, settings, unitCount)
  const totals = checkoutTotals({
    lines: resolvedItems.map((item) => ({ lineTotal: item.line_total, gstPercent: item.gst_percent })),
    delivery: deliveryCharge,
    deliveryGstPercent: defaultGst,
  })
  const subtotal = totals.subtotal
  const taxAmount = 0
  const totalAmount = totals.total

  // No CRM company/contact is created here: that happens only once payment
  // succeeds (createOrderFromCheckout), so abandoned checkouts leave no trace
  // in the CRM. The customer details live on the checkout until then.
  const checkoutRow = {
      status: 'awaiting_payment',
      customer_name: fullName,
      customer_email: email,
      customer_phone: phone,
      delivery_address_line: addressLine,
      delivery_city: city,
      delivery_state: state,
      delivery_postal_code: postalCode,
      subtotal,
      tax_amount: taxAmount,
      delivery_charge: deliveryCharge,
      total_amount: totalAmount,
      unit_count: unitCount,
      taxable_amount: totals.taxable,
      gst_amount: totals.gst,
      billing_company_name: billingValue.wantsInvoice ? billingValue.companyName : null,
      billing_gstin: billingValue.wantsInvoice ? billingValue.gstin || null : null,
      billing_address: billingValue.wantsInvoice ? billingValue.billingAddress || null : null,
      billing_state: billingValue.wantsInvoice ? billingValue.billingState || null : null,
  }
  let inserted = await admin.from('storefront_checkouts').insert(checkoutRow).select('id').single()
  if (isMissingColumnError(inserted.error)) {
    inserted = await admin.from('storefront_checkouts').insert(withoutKeys(checkoutRow, NEW_CHECKOUT_COLUMNS)).select('id').single()
  }
  const { data: checkout, error: checkoutError } = inserted
  if (checkoutError || !checkout) return { error: 'Unable to start checkout. Please try again.' }

  const itemRows = resolvedItems.map((item) => ({ checkout_id: checkout.id, ...item }))
  let { error: itemsError } = await admin.from('storefront_checkout_items').insert(itemRows)
  if (isMissingColumnError(itemsError)) {
    ;({ error: itemsError } = await admin.from('storefront_checkout_items').insert(itemRows.map((row) => withoutKeys(row, ['gst_percent']))))
  }
  if (itemsError) return { error: itemsError.message }

  return { checkoutId: checkout.id }
}
