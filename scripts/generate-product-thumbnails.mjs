/**
 * Backfill card-size thumbnails for product photos already in Storage (new uploads create their own).
 * For every image referenced by products.image_url or product_images.image_url in the product-images bucket:
 *   download original -> resize to 480px WebP (q72) -> upload to product-images/thumbs/<path>.webp
 * Additive and idempotent: originals and database rows are never changed; existing thumbnails are skipped.
 *
 * Usage: node scripts/generate-product-thumbnails.mjs [--limit=N] [--apply]
 * Without --apply it only reports what it would create.
 */
import fs from 'fs'
import sharp from 'sharp'
import { createClient } from '@supabase/supabase-js'

for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
  const i = line.indexOf('=')
  if (!line || line.startsWith('#') || i < 0) continue
  const key = line.slice(0, i).trim()
  const value = line.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  if (!process.env[key]) process.env[key] = value
}

const APPLY = process.argv.includes('--apply')
const limitArg = process.argv.find((a) => a.startsWith('--limit='))
const LIMIT = limitArg ? Number(limitArg.split('=')[1]) : Infinity
const BUCKET = 'product-images'
const MARKER = `/storage/v1/object/public/${BUCKET}/`
const WIDTH = 480

const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const thumbPathFor = (p) => `thumbs/${p.replace(/\.[a-z0-9]+$/i, '')}.webp`
const pathOf = (url) => {
  const at = (url || '').indexOf(MARKER)
  if (at < 0) return null
  const p = url.slice(at + MARKER.length).split('?')[0]
  return p && !p.startsWith('thumbs/') ? decodeURIComponent(p) : null
}

const [{ data: products, error: pe }, { data: images, error: ie }] = await Promise.all([
  supabase.from('products').select('image_url').not('image_url', 'is', null).limit(20000),
  supabase.from('product_images').select('image_url').limit(50000),
])
if (pe || ie) throw new Error((pe || ie).message)
const paths = [...new Set([...(products || []), ...(images || [])].map((r) => pathOf(r.image_url)).filter(Boolean))].slice(0, LIMIT)
console.log(`${paths.length} product photos in ${BUCKET}`)

let created = 0, skipped = 0, failed = 0
for (const [n, path] of paths.entries()) {
  const target = thumbPathFor(path)
  const dir = target.slice(0, target.lastIndexOf('/'))
  const name = target.slice(target.lastIndexOf('/') + 1)
  const { data: existing } = await supabase.storage.from(BUCKET).list(dir, { search: name, limit: 1 })
  if (existing?.some((f) => f.name === name)) { skipped++; continue }
  if (!APPLY) { created++; continue }
  try {
    const { data: blob, error } = await supabase.storage.from(BUCKET).download(path)
    if (error) throw new Error(error.message)
    const thumb = await sharp(Buffer.from(await blob.arrayBuffer())).rotate().resize({ width: WIDTH, height: WIDTH, fit: 'cover', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer()
    const { error: upErr } = await supabase.storage.from(BUCKET).upload(target, thumb, { contentType: 'image/webp', upsert: true, cacheControl: '31536000' })
    if (upErr) throw new Error(upErr.message)
    created++
  } catch (e) {
    failed++
    console.error(`  failed ${path}: ${e.message}`)
  }
  if ((n + 1) % 50 === 0) console.log(`  ${n + 1}/${paths.length}`)
}
console.log(`${APPLY ? 'Created' : 'Would create'} ${created}, already there ${skipped}, failed ${failed}.${APPLY ? '' : ' Run with --apply to write them.'}`)
