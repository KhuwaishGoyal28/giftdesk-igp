// Pure-function tests for the Nov 2026 platform changes: shipping slabs, GST-inclusive breakup, promo codes,
// GSTIN / billing validation, budget filter, bulk enquiry validation, B2B price and courier tracking links.
import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { DEFAULT_SHIPPING_SLABS, deliveryChargeFor, parseShippingSlabs, slabChargeFor, describeShippingSlabs, shippingSlabsFrom } from '../src/lib/checkout/delivery.ts'
// @ts-expect-error -- see above
import { inclusiveSplit, checkoutTotals, evaluatePromo, normalizePromoCode, validateCheckoutBilling, gstRate, GSTIN_RE } from '../src/lib/checkout/pricing.ts'
// @ts-expect-error -- see above
import { budgetRange, parseBudget, budgetLabel } from '../src/lib/catalogue/budget.ts'
// @ts-expect-error -- see above
import { validateBulkEnquiry, BULK_ENQUIRY_THRESHOLD } from '../src/lib/site/bulk-enquiry.ts'
// @ts-expect-error -- see above
import { trackingLinkFromTemplate, safeTrackingUrl } from '../src/lib/orders/tracking-link.ts'
// @ts-expect-error -- see above
import { isMissingColumnError, withoutKeys } from '../src/lib/supabase/tolerant.ts'

// --- Shipping slabs -------------------------------------------------------
const slabs = [{ max_units: 1, charge: 80 }, { max_units: 10, charge: 120 }, { max_units: null, charge: 150 }]
assert.deepEqual(DEFAULT_SHIPPING_SLABS, slabs)
assert.equal(slabChargeFor(1, slabs), 80)
assert.equal(slabChargeFor(2, slabs), 120)
assert.equal(slabChargeFor(10, slabs), 120)
assert.equal(slabChargeFor(11, slabs), 150)
assert.equal(slabChargeFor(500, slabs), 150)
assert.equal(slabChargeFor(5, [{ max_units: 1, charge: 80 }]), null, 'no slab covers 5 units')
assert.deepEqual(parseShippingSlabs('[{"max_units":10,"charge":120},{"max_units":null,"charge":150},{"max_units":1,"charge":80}]'), slabs, 'sorted, open slab last')
assert.deepEqual(parseShippingSlabs([{ max_units: 0, charge: 1 }, { max_units: 'x', charge: 2 }, { charge: -5 }, null]), [], 'malformed entries dropped')
assert.deepEqual(parseShippingSlabs('not json'), [])
assert.deepEqual(shippingSlabsFrom({ delivery_charge: 50 }), slabs, 'no column yet: standard slabs')
assert.deepEqual(shippingSlabsFrom(null), slabs, 'no settings row: standard slabs')
assert.deepEqual(shippingSlabsFrom({ shipping_slabs: [] }), [], 'explicit empty list: flat charge')
assert.deepEqual(describeShippingSlabs(slabs).map((r) => r.label), ['1 item', '2–10 items', '11+ items'])
// deliveryChargeFor: slabs win over the flat charge, free threshold wins over both, flat charge without slabs
assert.equal(deliveryChargeFor(500, { delivery_charge: 50, shipping_slabs: slabs }, 1), 80)
assert.equal(deliveryChargeFor(500, { delivery_charge: 50, shipping_slabs: slabs }, 2), 120)
assert.equal(deliveryChargeFor(500, { delivery_charge: 50, shipping_slabs: slabs }, 12), 150)
assert.equal(deliveryChargeFor(5000, { delivery_charge: 50, free_delivery_above: 3000, shipping_slabs: slabs }, 12), 0)
assert.equal(deliveryChargeFor(500, { delivery_charge: 50, shipping_slabs: [] }, 12), 50, 'empty slabs: flat charge')
assert.equal(deliveryChargeFor(500, { delivery_charge: 50 }), 80, 'no slab column yet: standard slabs apply')

// --- GST-inclusive breakup ----------------------------------------------
assert.deepEqual(inclusiveSplit(175, 18), { base: 148.31, gst: 26.69 }, "Aayush's example")
assert.deepEqual(inclusiveSplit(0, 18), { base: 0, gst: 0 })
assert.deepEqual(inclusiveSplit(100, 0), { base: 100, gst: 0 })
assert.equal(gstRate(null), 18)
assert.equal(gstRate('12'), 12)
assert.equal(gstRate(40), 18, 'out of range falls back')
const t = checkoutTotals({ lines: [{ lineTotal: 175, gstPercent: 18 }, { lineTotal: 325, gstPercent: 12 }], discount: 50, delivery: 80 })
assert.equal(t.subtotal, 500)
assert.equal(t.discount, 50)
assert.equal(t.total, 530)
assert.equal(t.lines[0].discount + t.lines[1].discount, 50, 'discount fully allocated')
assert.equal(t.lines[0].discount, 17.5, 'shared in proportion to value')
assert.equal(t.lines[0].net, 157.5)
assert.equal(Math.round((t.taxable + t.gst) * 100) / 100, t.total, 'taxable + gst = total')
for (const l of t.lines) assert.equal(Math.round((l.base + l.gst) * 100) / 100, l.net)
const capped = checkoutTotals({ lines: [{ lineTotal: 100, gstPercent: 18 }], discount: 500 })
assert.equal(capped.discount, 100, 'discount never above the subtotal')
assert.equal(capped.total, 0)

// --- Promo codes ----------------------------------------------------------
const now = new Date('2026-11-10T10:00:00+05:30')
assert.equal(normalizePromoCode(' diwali10 '), 'DIWALI10')
assert.equal(normalizePromoCode('a b'), null)
assert.equal(normalizePromoCode('x'), null)
assert.deepEqual(evaluatePromo({ code: 'P10', discount_type: 'percent', discount_value: 10 }, 1000, now), { ok: true, discount: 100, label: '10% off' })
assert.equal((evaluatePromo({ code: 'P10', discount_type: 'percent', discount_value: 10, max_discount: 50 }, 1000, now) as { discount: number }).discount, 50, 'capped')
assert.equal((evaluatePromo({ code: 'F', discount_type: 'flat', discount_value: 300 }, 200, now) as { discount: number }).discount, 200, 'flat never above subtotal')
assert.equal(evaluatePromo({ code: 'M', discount_type: 'flat', discount_value: 100, min_subtotal: 999 }, 500, now).ok, false)
assert.equal(evaluatePromo({ code: 'E', discount_type: 'flat', discount_value: 100, ends_at: '2026-11-01T00:00:00Z' }, 500, now).ok, false, 'expired')
assert.equal(evaluatePromo({ code: 'S', discount_type: 'flat', discount_value: 100, starts_at: '2026-12-01T00:00:00Z' }, 500, now).ok, false, 'not started')
assert.equal(evaluatePromo({ code: 'U', discount_type: 'flat', discount_value: 100, usage_limit: 5, used_count: 5 }, 500, now).ok, false, 'used up')
assert.equal(evaluatePromo({ code: 'I', discount_type: 'flat', discount_value: 100, is_active: false }, 500, now).ok, false, 'paused')
assert.equal(evaluatePromo(null, 500, now).ok, false, 'unknown code')

// --- GSTIN / billing ------------------------------------------------------
assert.ok(GSTIN_RE.test('29ABCDE1234F1Z5'))
assert.ok(!GSTIN_RE.test('29ABCDE1234F1X5'), 'the 14th character is Z')
assert.ok(!GSTIN_RE.test('00ABCDE1234F1Z5'), 'state code 00 is not valid')
assert.deepEqual(validateCheckoutBilling({ wantsInvoice: false, companyName: '' }).errors, {}, 'nothing required without a company invoice')
assert.ok(validateCheckoutBilling({ wantsInvoice: true, companyName: '' }).errors.companyName)
assert.ok(validateCheckoutBilling({ wantsInvoice: true, companyName: 'Acme', gstin: '1234' }).errors.gstin)
const billing = validateCheckoutBilling({ wantsInvoice: true, companyName: '  Acme   Pvt Ltd ', gstin: '29abcde1234f1z5' })
assert.deepEqual(billing.errors, {})
assert.equal(billing.value.gstin, '29ABCDE1234F1Z5')
assert.equal(billing.value.companyName, 'Acme Pvt Ltd')

// --- Budget filter --------------------------------------------------------
assert.equal(parseBudget('300'), 300)
assert.equal(parseBudget('₹1,000'), 1000)
assert.equal(parseBudget('-5'), null)
assert.equal(parseBudget('abc'), null)
assert.deepEqual(budgetRange('400', '300'), { min: 300, max: 400 }, 'swapped')
assert.equal(budgetLabel(300, 400), '₹300 – ₹400')
assert.equal(budgetLabel(null, null), null)

// --- Bulk enquiry ---------------------------------------------------------
assert.equal(BULK_ENQUIRY_THRESHOLD, 10)
const enquiry = { fullName: 'Asha', email: 'asha@example.com', phone: '9876543210', companyName: '', productName: 'Diary', quantity: '10', requirements: '' }
assert.equal(validateBulkEnquiry(enquiry), null, 'company is optional')
assert.ok(validateBulkEnquiry({ ...enquiry, phone: '123' }))
assert.ok(validateBulkEnquiry({ ...enquiry, quantity: '2.5' }))
assert.ok(validateBulkEnquiry({ ...enquiry, email: 'x' }))

// --- Courier tracking -----------------------------------------------------
assert.equal(trackingLinkFromTemplate('https://c.example/track?awb={awb}', 'AB 12'), 'https://c.example/track?awb=AB%2012')
assert.equal(trackingLinkFromTemplate('http://c.example/{awb}', '1'), null, 'https only')
assert.equal(trackingLinkFromTemplate('https://c.example/track', '1'), null, 'needs {awb}')
assert.equal(safeTrackingUrl('javascript:alert(1)'), null)
assert.equal(safeTrackingUrl('https://c.example/x'), 'https://c.example/x')

// --- Tolerant writes ------------------------------------------------------
assert.ok(isMissingColumnError({ code: 'PGRST204', message: "Could not find the 'b2b_price' column" }))
assert.ok(isMissingColumnError({ code: '42703', message: 'column x does not exist' }))
assert.ok(!isMissingColumnError({ code: '23505', message: 'duplicate key' }))
assert.deepEqual(withoutKeys({ a: 1, b: 2, c: 3 }, ['b']), { a: 1, c: 3 })

console.log('platform changes tests: all assertions passed')
