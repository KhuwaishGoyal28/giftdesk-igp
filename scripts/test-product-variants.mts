// Product photos per colour, default colour, sizes, and colour + size through the cart and checkout.
// Isolated: pure functions plus server actions on the in-memory fake database. No real data, storage or network.
import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { FakeDb, install, profile, signIn, call, isError, form } from './stubs/harness.mts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { planGallery, syncProductImages } from '../src/lib/products/gallery.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { cleanSizes, pickSize, optionLabel } from '../src/lib/products/sizes.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { galleryFor, defaultVariantId } from '../src/lib/products/gallery-view.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { setPrimaryProductPhoto, setDefaultVariant, saveProductSizes } from '../src/app/crm/products/variant-actions.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { createCheckout } from '../src/app/checkout/actions.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { createAdminClient } from './stubs/next-stubs.mts'

type Row = Record<string, unknown>
const P = '70000000-0000-4000-8000-000000000001'
const BLACK = '71000000-0000-4000-8000-00000000000b'
const WHITE = '71000000-0000-4000-8000-00000000000a'
const BLUE = '71000000-0000-4000-8000-00000000000c'
const img = (id: string, variant_id: string | null, sort_order: number, is_primary = false) => ({ id, variant_id, image_url: `https://x.supabase.co/storage/v1/object/public/product-images/${P}/${variant_id || 'shared'}/${id}.jpg`, sort_order, is_primary })

// ---------- 1. planGallery: one primary per gallery; colour photos never replace the main photo ----------
{
  const images = [img('main', null, 0, true), img('b1', BLACK, 0), img('b2', BLACK, 1, true), img('w1', WHITE, 0), img('w2', WHITE, 1)]
  const plan = planGallery(images, [{ id: BLACK, sort_order: 0 }, { id: WHITE, sort_order: 1 }])
  assert.equal(plan.productImageUrl, images[0].image_url, 'the product main photo stays the main image')
  assert.deepEqual(plan.set, ['w1'], 'a colour without a primary gets its first photo as primary')
  assert.deepEqual(plan.clear, [], 'Black keeps the primary the admin chose (b2), main keeps its own')
}
{
  // Two primaries in one gallery (old data): the earliest-ordered primary wins, the other is cleared.
  const plan = planGallery([img('m1', null, 0, true), img('m2', null, 1, true)], [])
  assert.deepEqual(plan.clear, ['m2'])
}
{
  // No own photos: the DEFAULT colour's primary is the main image, not simply the first colour.
  const plan = planGallery([img('b1', BLACK, 0, true), img('w1', WHITE, 0, true)], [{ id: BLACK, sort_order: 0 }, { id: WHITE, sort_order: 1, is_default: true }])
  assert.ok(String(plan.productImageUrl).includes('/w1.jpg'), 'default colour White provides the main image')
  const noDefault = planGallery([img('b1', BLACK, 0, true), img('w1', WHITE, 0, true)], [{ id: WHITE, sort_order: 1 }, { id: BLACK, sort_order: 0 }])
  assert.ok(String(noDefault.productImageUrl).includes('/b1.jpg'), 'without a default, the first colour by order')
  assert.equal(planGallery([], []).productImageUrl, null, 'no photos: no main image (never a random one)')
}

{
  // Diary case from the live data: both photos sit on a size-only variant row (no colour). They are product photos.
  const SIZE_ROW = '72000000-0000-4000-8000-000000000001'
  const plan = planGallery([img('d1', SIZE_ROW, 0, true), img('d2', SIZE_ROW, 1)], [])
  assert.ok(String(plan.productImageUrl).includes('/d1.jpg'), 'the first diary photo is the main image')
  assert.deepEqual(plan.clear, [], 'one primary in the product gallery')
}

// ---------- 2. Storefront gallery: what the customer sees ----------
{
  const shared = [{ url: 'main.jpg', alt: '' }]
  const variants = [
    { id: BLACK, colour: 'Black', images: [{ url: 'b-front.jpg', alt: '' }, { url: 'b-back.jpg', alt: '' }, { url: 'b-side.jpg', alt: '' }] },
    { id: WHITE, colour: 'White', images: [{ url: 'w-front.jpg', alt: '' }, { url: 'w-back.jpg', alt: '' }, { url: 'w-side.jpg', alt: '' }], isDefault: true },
    { id: BLUE, colour: 'Blue', images: [] },
  ]
  assert.equal(defaultVariantId(variants), WHITE, 'the admin default colour is selected first')
  assert.equal(defaultVariantId(variants.map((v) => ({ ...v, isDefault: false }))), BLACK, 'no default: the first colour')
  const opening = galleryFor(shared, variants, WHITE, false).map((i) => i.url)
  assert.deepEqual(opening, ['main.jpg', 'w-front.jpg', 'w-back.jpg', 'w-side.jpg'], 'opens on the main photo, then the default colour')
  const black = galleryFor(shared, variants, BLACK, true).map((i) => i.url)
  assert.deepEqual(black, ['b-front.jpg', 'b-back.jpg', 'b-side.jpg'], 'picking Black shows only Black photos')
  assert.ok(!black.some((u) => u.startsWith('w-')), 'no White photo in the Black gallery')
  assert.deepEqual(galleryFor(shared, variants, BLUE, true).map((i) => i.url), ['main.jpg'], 'a colour without photos shows the main photo, not another colour')
  assert.deepEqual(galleryFor(shared, [], null, false).map((i) => i.url), ['main.jpg'], 'no colours: just the product photos, nothing added')
}

// ---------- 3. Sizes ----------
assert.deepEqual(cleanSizes(['XS', ' s ', 'M', 'm', '', 'XL']), ['XS', 's', 'M', 'XL'], 'trimmed, de-duplicated case-insensitively, order kept')
assert.deepEqual(cleanSizes('6, 7 / 8|9'), ['6', '7', '8', '9'], 'old free-text sizes are split')
assert.equal(pickSize(['S', 'M', 'L'], 'm'), 'M', 'chosen size matches the product size')
assert.equal(pickSize(['S', 'M', 'L'], 'XXL'), null, 'a size the product does not have is refused')
assert.equal(optionLabel('Black', 'M'), 'Black · Size M')
assert.equal(optionLabel(null, null), '')

// ---------- 4. Admin actions on the fake database ----------
function adminWorld() {
  const db = new FakeDb()
  install(db)
  db.seed('products', [{ id: P, name: 'TEST Tee', image_url: null, sizes: [] }])
  db.seed('product_variants', [
    { id: BLACK, product_id: P, colour: 'Black', status: 'active', sort_order: 0, is_default: false },
    { id: WHITE, product_id: P, colour: 'White', status: 'active', sort_order: 1, is_default: false },
  ])
  db.seed('product_images', [img('main', null, 0, true), img('b1', BLACK, 0, true), img('b2', BLACK, 1), img('w1', WHITE, 0, true)].map((i) => ({ ...i, product_id: P })))
  signIn(db, profile(db, 'admin'))
  return db
}
const primaryOf = (db: InstanceType<typeof FakeDb>, variant: string | null) => (db.rows('product_images') as Row[]).filter((i) => i.variant_id === variant && i.is_primary).map((i) => i.id)
const mainImage = (db: InstanceType<typeof FakeDb>) => (db.rows('products')[0] as Row).image_url as string
{
  const db = adminWorld()
  await syncProductImages(createAdminClient() as Parameters<typeof syncProductImages>[0], P)
  assert.ok(mainImage(db).includes('/main.jpg'), 'sync sets the own main photo as the product image')

  // Making b2 primary for Black changes Black only: the main photo and White are untouched.
  await call(() => setPrimaryProductPhoto(form({ image_id: 'b2', product_id: P })))
  assert.deepEqual(primaryOf(db, BLACK), ['b2'])
  assert.deepEqual(primaryOf(db, null), ['main'], 'main photo still primary')
  assert.deepEqual(primaryOf(db, WHITE), ['w1'], 'White primary untouched')
  assert.ok(mainImage(db).includes('/main.jpg'), 'a colour primary never replaces the main photo')

  // Default colour: one per product.
  await call(() => setDefaultVariant(form({ variant_id: WHITE, product_id: P })))
  await call(() => setDefaultVariant(form({ variant_id: BLACK, product_id: P })))
  const defaults = (db.rows('product_variants') as Row[]).filter((v) => v.is_default).map((v) => v.id)
  assert.deepEqual(defaults, [BLACK], 'exactly one default colour')

  // Sizes saved as an ordered, cleaned list on the product.
  const fd = form({ product_id: P })
  for (const s of ['XS', 'S', 'M', 'L', 'XL', 's']) fd.append('sizes', s)
  await call(() => saveProductSizes(fd))
  assert.deepEqual((db.rows('products')[0] as Row).sizes, ['XS', 'S', 'M', 'L', 'XL'])
}

// ---------- 5. Checkout: colour + size are validated and stored ----------
function shopWorld() {
  const db = new FakeDb()
  install(db, { headers: { 'x-forwarded-for': '203.0.113.71', host: 'localhost:3000' } })
  db.seed('products', [
    { id: P, name: 'TEST Tee', price: 500, mrp: 600, status: 'active', customization_enabled: false, sales_channel: 'both', gst_percent: 5, sizes: ['S', 'M', 'L'] },
    { id: '70000000-0000-4000-8000-000000000002', name: 'TEST Mug', price: 300, mrp: null, status: 'active', customization_enabled: false, sales_channel: 'both', gst_percent: 18, sizes: [] },
  ])
  db.seed('product_variants', [{ id: BLACK, product_id: P, colour: 'Black', extra_price: 0, status: 'active' }])
  db.seed('org_settings', [{ id: 'org', default_tax_percent: 18, delivery_charge: 0 }])
  signIn(db, null)
  return db
}
const customer = { fullName: 'TEST Buyer', email: 'buyer@example.test', phone: '9876543210', addressLine: '1 Test Street, Area', city: 'Bengaluru', state: 'Karnataka', postalCode: '560001' }
const tee = (size?: string) => ({ lineId: 'l1', id: P, sku: 'T1', name: 'TEST Tee', price: 500, variantId: BLACK, variantColour: 'Black', size: size ?? null, quantity: 2 })
{
  const db = shopWorld()
  const missing = await call(() => createCheckout([tee()], customer))
  assert.ok(isError(missing) && /choose a size/i.test(missing.error), `a sized product without a size is refused, got ${JSON.stringify(missing)}`)
  const wrong = await call(() => createCheckout([tee('XXL')], customer))
  assert.ok(isError(wrong), 'a size the product does not offer is refused')
  assert.equal(db.rows('storefront_checkout_items').length, 0, 'nothing saved for refused carts')

  const ok = (await call(() => createCheckout([tee('m'), { lineId: 'l2', id: '70000000-0000-4000-8000-000000000002', sku: 'M1', name: 'TEST Mug', price: 300, size: 'L', quantity: 1 }], customer))) as Row
  assert.ok(typeof ok.checkoutId === 'string', `checkout created, got ${JSON.stringify(ok)}`)
  const lines = db.rows('storefront_checkout_items') as Row[]
  const teeLine = lines.find((l) => l.product_id === P)!
  assert.equal(teeLine.variant_id, BLACK, 'colour stored')
  assert.equal(teeLine.size, 'M', 'size stored as the product spells it')
  const mugLine = lines.find((l) => l.product_id !== P)!
  assert.equal(mugLine.size, undefined, 'a product without sizes never carries a size')
}

console.log('product variant tests: all assertions passed')
