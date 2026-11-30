'use server'

import { validateProductForm, friendlyProductDbError } from '@/lib/products/validation'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { refreshStorefrontCatalogue } from '@/lib/catalogue/refresh'
import { redirect } from 'next/navigation'
import { getProfile, canSeeCosts } from '@/lib/auth'
import { writeAudit } from '@/lib/audit'
import { notifyNewB2bProducts, notifyProductsAvailable } from '@/lib/notifications'
import { syncProductImages } from '@/lib/products/gallery'
import { cleanSizes } from '@/lib/products/sizes'
import { CUSTOMIZATION_FIELDS } from '@/lib/products/customization'
import { thumbPathsFor, uploadProductThumbnail } from '@/lib/products/thumbnails'

const CATALOGUE_ROLES = ['admin', 'sales'] as const
const VISIBILITY_ROLES = ['admin'] as const
type CatalogueRole = (typeof CATALOGUE_ROLES)[number]

const IMAGE_BUCKET = 'product-images'
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
}

function publicImageUrl(objectPath: string) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return objectPath
  return `${base.replace(/\/$/, '')}/storage/v1/object/public/${IMAGE_BUCKET}/${objectPath.replace(/^\/+/, '')}`
}

function normalizeProductStatus(raw: string | null | undefined) {
  const value = (raw || '').trim().toLowerCase()
  return value === 'discontinued' || value === 'inactive' ? 'discontinued' : 'active'
}

/** A subcategory must belong to the chosen category; returns an error message or null. */
async function subcategoryError(supabase: Awaited<ReturnType<typeof createClient>>, subcategoryId: string | null, categoryId: string | null) {
  if (!subcategoryId) return null
  const { data } = await supabase.from('subcategories').select('category_id').eq('id', subcategoryId).maybeSingle()
  if (!data) return 'The selected subcategory does not exist.'
  if (!categoryId || data.category_id !== categoryId) return 'The selected subcategory does not belong to the selected category.'
  return null
}

const SALES_CHANNELS = ['b2b', 'b2c', 'both']

export async function createProduct(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!CATALOGUE_ROLES.includes(profile.role as CatalogueRole)) {
    return { error: 'Not permitted to create products' }
  }

  const supabase = await createClient()
  const name = ((formData.get('name') as string) || '').trim()
  const sku = ((formData.get('sku') as string) || '').trim()
  const category_id = ((formData.get('category_id') as string) || '').trim() || null
  const brand_id = (formData.get('brand_id') as string) || null
  const subcategory_id = ((formData.get('subcategory_id') as string) || '').trim() || null
  const supplier_id = (formData.get('supplier_id') as string) || null
  const description = (formData.get('description') as string) || null
  const price = parseFloat(formData.get('price') as string) || 0
  const mrp = formData.get('mrp') ? parseFloat(formData.get('mrp') as string) : null
  // Only sent by the form once migration 20261106 is applied (b2b_price, gst_percent).
  const pricingFields: Record<string, number | null> = {}
  if (formData.has('b2b_price')) pricingFields.b2b_price = formData.get('b2b_price') ? parseFloat(formData.get('b2b_price') as string) : null
  if (formData.has('gst_percent')) pricingFields.gst_percent = formData.get('gst_percent') ? parseFloat(formData.get('gst_percent') as string) : null
  // Cost and margin are only accepted from roles that may see them; a hand-built request from anyone else is ignored.
  const mayWriteCosts = canSeeCosts(profile.role)
  const supplier_cost = mayWriteCosts && formData.get('supplier_cost') ? parseFloat(formData.get('supplier_cost') as string) : null
  const internal_margin = mayWriteCosts && formData.get('internal_margin') ? parseFloat(formData.get('internal_margin') as string) : null
  const moq = parseInt(formData.get('moq') as string, 10) || 1
  const image_url = ((formData.get('image_url') as string) || '').trim() || null
  const hsn_code = ((formData.get('hsn_code') as string) || '').trim() || null
  // product_status is only active | discontinued; "inactive" maps to discontinued.
  const status = normalizeProductStatus(formData.get('status') as string)
  const catalogue_access =
    profile.role === 'admin' ? ((formData.get('catalogue_access') as string) || 'all') : 'all'
  const selectedCompanies = [
    ...new Set(
      (profile.role === 'admin' ? (formData.getAll('company_ids') as string[]) : []).filter(Boolean)
    ),
  ]

  const fieldErrors = validateProductForm(formData, { creating: true })
  if (Object.keys(fieldErrors).length > 0) {
    return { error: 'Please fix the highlighted fields.', fieldErrors }
  }
  // Only sent by the form when the column exists (migration applied), so saving never fails before then.
  const sales_channel = formData.has('sales_channel') ? String(formData.get('sales_channel') || 'both') : null
  if (sales_channel !== null && !SALES_CHANNELS.includes(sales_channel)) return { error: 'Choose where this product is shown: B2C store, B2B catalogue or both.' }
  const subError = await subcategoryError(supabase, subcategory_id, category_id)
  if (subError) return { error: subError }
  const { data: skuTaken } = await supabase.from('products').select('id').eq('sku', sku.toUpperCase()).limit(1)
  if (skuTaken && skuTaken.length > 0) {
    return { error: 'This SKU is already used by another product.', fieldErrors: { sku: 'This SKU is already used by another product. Choose a different SKU.' } }
  }
  if (image_url && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\b/i.test(image_url)) {
    return { error: 'Image URLs cannot point to localhost. Upload a product photo instead.' }
  }

  const imageFile = formData.get('image')
  if (imageFile instanceof File && imageFile.size > 0) {
    if (!ALLOWED_IMAGE_TYPES[imageFile.type]) {
      return { error: 'Please upload a JPG, PNG or WebP image.' }
    }
    if (imageFile.size > MAX_IMAGE_BYTES) {
      return { error: 'Please upload an image smaller than 5 MB.' }
    }
  }
  if (!['all', 'selected', 'none'].includes(catalogue_access)) {
    return { error: 'Invalid catalogue visibility' }
  }
  if (catalogue_access === 'selected' && selectedCompanies.length === 0) {
    return { error: 'Select at least one company for personalized catalogue access.' }
  }

  const { data: product, error } = await supabase
    .from('products')
    .insert({
      name,
      sku: sku.trim().toUpperCase(),
      category_id,
      subcategory_id,
      ...(sales_channel !== null ? { sales_channel } : {}),
      brand_id,
      supplier_id,
      description,
      price,
      mrp,
      ...pricingFields,
      price_updated_at: new Date().toISOString(),
      supplier_cost,
      internal_margin,
      moq,
      image_url,
      hsn_code,
      status,
      catalogue_access,
      visibility: catalogue_access === 'all' ? 'catalogue' : (catalogue_access === 'selected' ? 'selected_companies' : 'internal_only'),
    })
    .select('id')
    .single()

  if (error) {
    return { error: friendlyProductDbError(error) }
  }

  if (catalogue_access === 'selected') {
    const accessRows = selectedCompanies.map((cId) => ({
      product_id: product.id,
      company_id: cId,
    }))
    const { error: accessError } = await supabase.from('company_product_access').insert(accessRows)
    if (accessError) {
      await supabase.from('products').delete().eq('id', product.id)
      return { error: `Product was not saved because company visibility could not be stored: ${accessError.message}` }
    }
  }
  // New B2B product: every company allowed to see it is told (all onboarded companies for "all", the selected ones
  // otherwise). B2C-only and hidden products are not announced.
  await notifyNewB2bProducts([product.id])

  let imageHint = ''
  let hasPrimaryImage = Boolean(image_url)
  if (imageFile instanceof File && imageFile.size > 0) {
    const extension = ALLOWED_IMAGE_TYPES[imageFile.type]
    if (!extension) {
      imageHint = 'upload-failed'
    } else {
      const objectPath = `${product.id}/shared/${Date.now()}.${extension}`
      const { error: uploadError } = await supabase.storage
        .from(IMAGE_BUCKET)
        .upload(objectPath, imageFile, { contentType: imageFile.type, upsert: false, cacheControl: '31536000' })
      if (uploadError) {
        imageHint = 'upload-failed'
      } else {
        await uploadProductThumbnail(supabase, objectPath, Buffer.from(await imageFile.arrayBuffer()))
        const nextUrl = publicImageUrl(objectPath)
        const { error: imageUpdateError } = await supabase
          .from('products')
          .update({ image_url: nextUrl })
          .eq('id', product.id)
        if (imageUpdateError) {
          imageHint = 'upload-failed'
        } else {
          await supabase.from('product_images').insert({
            product_id: product.id,
            variant_id: null,
            image_url: nextUrl,
            storage_path: objectPath,
            sort_order: 0,
            is_primary: true,
          })
          hasPrimaryImage = true
        }
      }
    }
  }
  const gender = ((formData.get('gender') as string) || '').trim() || null
  const material = ((formData.get('material') as string) || '').trim() || null

  // Sizes are a product-level list (products.sizes), not copied onto each colour row. Old forms that still post a
  // single "size" text (e.g. "S, M, L") are split into the same list.
  const sizes = cleanSizes([...formData.getAll('sizes').map(String), ...cleanSizes(String(formData.get('size') || ''))])
  if (sizes.length) {
    const { error: sizesError } = await supabase.from('products').update({ sizes }).eq('id', product.id)
    if (sizesError) console.error('[products] sizes not saved (apply migration 20261130):', sizesError.message)
  }

  const variantKeys = formData.getAll('variant_key') as string[]
  const variantColours = formData.getAll('variant_colour') as string[]
  const defaultKey = String(formData.get('variant_default') || '')
  if (variantKeys.length > 0) {
    for (let i = 0; i < variantKeys.length; i++) {
      const colour = (variantColours[i] || '').trim()
      if (!colour) continue
      const { data: variant, error: variantError } = await supabase
        .from('product_variants')
        .insert({
          product_id: product.id,
          colour,
          display_name: colour,
          gender,
          material,
          sort_order: i,
        })
        .select('id')
        .single()
      if (variantError || !variant) continue
      if (defaultKey && defaultKey === variantKeys[i]) {
        await supabase.from('product_variants').update({ is_default: true }).eq('id', variant.id)
      }

      // The colour's own photos, in the order chosen in the form; the first is the colour's primary photo. They never
      // become the product's main photo while it has one of its own (see syncProductImages).
      const photos = formData.getAll(`variant_photos_${variantKeys[i]}`).filter(
        (f): f is File => f instanceof File && f.size > 0,
      )
      let order = 0
      for (let p = 0; p < photos.length; p++) {
        const photo = photos[p]
        const extension = ALLOWED_IMAGE_TYPES[photo.type]
        if (!extension || photo.size > MAX_IMAGE_BYTES) continue
        const objectPath = `${product.id}/${variant.id}/${Date.now()}-${p}.${extension}`
        const { error: uploadError } = await supabase.storage
          .from(IMAGE_BUCKET)
          .upload(objectPath, photo, { contentType: photo.type, upsert: false, cacheControl: '31536000' })
        if (uploadError) continue
        await uploadProductThumbnail(supabase, objectPath, Buffer.from(await photo.arrayBuffer()))
        await supabase.from('product_images').insert({
          product_id: product.id,
          variant_id: variant.id,
          image_url: publicImageUrl(objectPath),
          storage_path: objectPath,
          sort_order: order,
          is_primary: order === 0,
        })
        order++
      }
    }
  } else if (gender || material) {
    // No colours, but the product still carries a gender/material combination.
    await supabase.from('product_variants').insert({
      product_id: product.id,
      colour: null,
      gender,
      material,
      sku: ((formData.get('variant_sku') as string) || '').trim().toUpperCase() || null,
      extra_price: parseFloat(String(formData.get('extra_price') || '0')) || 0,
    })
  }

  // One primary per gallery and the right main image (own photo first, else the default colour's primary photo).
  await syncProductImages(supabase, product.id)
  if (!hasPrimaryImage) {
    const { data: after } = await supabase.from('products').select('image_url').eq('id', product.id).maybeSingle()
    imageHint = after?.image_url ? '' : 'needed'
  }

  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  selectedCompanies.forEach((companyId) => revalidatePath('/crm/companies/' + companyId))
  redirect('/crm/products/' + product.id + (imageHint ? `?image=${imageHint}` : ''))
}

export async function updateProduct(productId: string, formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!CATALOGUE_ROLES.includes(profile.role as CatalogueRole)) {
    return { error: 'Not permitted to edit products' }
  }

  const supabase = await createClient()
  const { data: existing } = await supabase
    .from('products')
    .select('sku, price, mrp, category_id')
    .eq('id', productId)
    .maybeSingle()
  if (!existing) return { error: 'Product not found' }
  // Was it already in the B2B catalogue? Used to announce a product that becomes visible to corporate clients.
  const { data: before } = await supabase.from('products').select('status, catalogue_access, sales_channel').eq('id', productId).maybeSingle()
  const wasB2bVisible = Boolean(before && before.status === 'active' && before.catalogue_access === 'all' && before.sales_channel !== 'b2c')

  const fieldErrors = validateProductForm(formData, {
    creating: false,
    existing: { price: existing.price, mrp: existing.mrp, sku: existing.sku },
  })
  if (Object.keys(fieldErrors).length > 0) {
    return { error: 'Please fix the highlighted fields.', fieldErrors }
  }

  // Only write fields the submitted form actually contains. Previously any field
  // missing from the form (supplier, margin) was overwritten with null on save.
  const update: Record<string, unknown> = { updated_at: new Date().toISOString() }

  const text = (key: string, column = key) => {
    if (!formData.has(key)) return
    update[column] = (formData.get(key) as string)?.trim() || null
  }
  const number = (key: string, column = key, fallback: number | null = null) => {
    if (!formData.has(key)) return
    const raw = (formData.get(key) as string)?.trim()
    if (!raw) {
      update[column] = fallback
      return
    }
    const parsed = Number(raw)
    update[column] = Number.isFinite(parsed) ? parsed : fallback
  }

  text('name')
  text('description')
  text('image_url')
  text('category_id')
  if (formData.has('category_id') && !update.category_id) {
    return { error: 'Please select a category' }
  }
  text('brand_id')
  text('subcategory_id')
  if (formData.has('sales_channel')) {
    const channel = String(formData.get('sales_channel') || 'both')
    if (!SALES_CHANNELS.includes(channel)) return { error: 'Choose where this product is shown: B2C store, B2B catalogue or both.' }
    update.sales_channel = channel
  }
  if ('subcategory_id' in update || 'category_id' in update) {
    const nextCategory = 'category_id' in update ? (update.category_id as string | null) : (existing.category_id as string | null)
    // Changing the category without re-picking a subcategory clears the old one rather than leaving a mismatch.
    if ('category_id' in update && !('subcategory_id' in update) && nextCategory !== existing.category_id) update.subcategory_id = null
    const subError = await subcategoryError(supabase, (update.subcategory_id as string | null) ?? null, nextCategory)
    if (subError) return { error: subError }
  }
  text('supplier_id')
  text('hsn_code')
  number('price', 'price', 0)
  number('mrp')
  number('b2b_price')
  number('gst_percent')
  if (canSeeCosts(profile.role)) {
    number('supplier_cost')
    number('internal_margin')
  }
  number('moq', 'moq', 1)

  const nextPrice = 'price' in update ? Number(update.price) : Number(existing.price)
  const nextMrp = 'mrp' in update ? (update.mrp as number | null) : existing.mrp
  if (nextMrp != null && (nextMrp < 0 || nextMrp < nextPrice)) {
    return { error: 'MRP cannot be lower than the selling price' }
  }
  const priceChanged = 'price' in update && Number(update.price) !== Number(existing.price)
  const mrpChanged = 'mrp' in update && (update.mrp ?? null) !== (existing.mrp ?? null)
  if (priceChanged || mrpChanged) update.price_updated_at = new Date().toISOString()

  if (formData.has('status')) {
    update.status = normalizeProductStatus(formData.get('status') as string)
  }

  if (formData.has('catalogue_access')) {
    const catalogue_access = (formData.get('catalogue_access') as string) || 'all'
    if (!['all', 'selected', 'none'].includes(catalogue_access)) {
      return { error: 'Invalid catalogue visibility' }
    }
    update.catalogue_access = catalogue_access
    update.visibility =
      catalogue_access === 'all' ? 'catalogue' : catalogue_access === 'selected' ? 'selected_companies' : 'internal_only'
  }

  if (formData.has('customization_enabled')) {
    const enabled = formData.get('customization_enabled') === 'on' || formData.get('customization_enabled') === 'true'
    update.customization_enabled = enabled
    const validKeys = CUSTOMIZATION_FIELDS.map((f) => f.key) as string[]
    const fields = formData.getAll('customization_fields').map(String).filter((f) => validKeys.includes(f))
    update.customization_fields = enabled && fields.length > 0 ? fields : null
  }

  // SKU is the stable product identifier. It is never changed implicitly, and only
  // an admin may change it deliberately. The audit_products trigger records it.
  if (formData.has('sku')) {
    const submitted = ((formData.get('sku') as string) || '').trim().toUpperCase()
    if (submitted && submitted !== existing.sku) {
      if (profile.role !== 'admin') {
        return { error: 'Only an admin can change a product SKU' }
      }
      update.sku = submitted
    }
  }

  if (formData.has('name') && !update.name) {
    return { error: 'Product name is required' }
  }
  if (typeof update.image_url === 'string' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\b/i.test(update.image_url)) {
    return { error: 'Image URLs cannot point to localhost. Upload a product photo instead.' }
  }

  if (typeof update.sku === 'string') {
    const { data: skuTaken } = await supabase.from('products').select('id').eq('sku', update.sku).neq('id', productId).limit(1)
    if (skuTaken && skuTaken.length > 0) {
      return { error: 'This SKU is already used by another product.', fieldErrors: { sku: 'This SKU is already used by another product. Choose a different SKU.' } }
    }
  }

  const { error } = await supabase.from('products').update(update).eq('id', productId)
  if (error) {
    return { error: friendlyProductDbError(error) }
  }

  if (update.status && update.status !== 'active') {
    await hideDiscontinuedProductFromClients(supabase, productId)
  }
  if (before && !wasB2bVisible) {
    const nowStatus = (update.status as string | undefined) ?? before.status
    const nowAccess = (update.catalogue_access as string | undefined) ?? before.catalogue_access
    const nowChannel = (update.sales_channel as string | undefined) ?? before.sales_channel
    if (nowStatus === 'active' && nowAccess === 'all' && nowChannel !== 'b2c') await notifyNewB2bProducts([productId])
  }

  if (priceChanged || mrpChanged) {
    await supabase.from('product_price_history').insert({
      product_id: productId,
      old_price: existing.price,
      new_price: nextPrice,
      old_mrp: existing.mrp,
      new_mrp: nextMrp,
      source: 'manual',
      changed_by: profile.id,
    })
  }

  revalidatePath('/crm/products/' + productId)
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  return { success: true }
}

/** When a master product is discontinued, hide it from client campaign/catalogue surfaces. */
async function hideDiscontinuedProductFromClients(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string
) {
  await Promise.all([
    supabase
      .from('campaign_products')
      .update({ visibility: 'unpublished' })
      .eq('product_id', productId)
      .eq('visibility', 'published'),
    supabase.from('company_product_access').delete().eq('product_id', productId),
  ])
  revalidatePath('/portal/catalogue')
  revalidatePath('/portal/shortlist')
  revalidatePath('/crm/products/catalogues')
}

function isStoredProductImage(url: string | null | undefined): url is string {
  return Boolean(url && url.includes(`/storage/v1/object/public/${IMAGE_BUCKET}/`))
}

function objectPathFromUrl(url: string) {
  const marker = `/storage/v1/object/public/${IMAGE_BUCKET}/`
  const idx = url.indexOf(marker)
  if (idx === -1) return null
  return decodeURIComponent(url.slice(idx + marker.length))
}

export async function uploadProductImage(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!CATALOGUE_ROLES.includes(profile.role as CatalogueRole)) {
    return { error: 'Not permitted to update product images' }
  }

  const productId = String(formData.get('product_id') || '')
  const file = formData.get('image')
  if (!productId) return { error: 'Unable to upload product image. Please check the file and try again.' }
  if (!(file instanceof File) || file.size === 0) {
    return { error: 'Please upload a JPG, PNG or WebP image.' }
  }
  const extension = ALLOWED_IMAGE_TYPES[file.type]
  if (!extension) return { error: 'Please upload a JPG, PNG or WebP image.' }
  if (file.size > MAX_IMAGE_BYTES) return { error: 'Please upload an image smaller than 5 MB.' }

  const supabase = await createClient()
  const { data: product } = await supabase
    .from('products')
    .select('id, image_url')
    .eq('id', productId)
    .maybeSingle()
  if (!product) return { error: 'Unable to upload product image. Please check the file and try again.' }

  const objectPath = `${productId}/shared/${Date.now()}.${extension}`
  const { error: uploadError } = await supabase.storage
    .from(IMAGE_BUCKET)
    .upload(objectPath, file, { contentType: file.type, upsert: false, cacheControl: '31536000' })
  if (uploadError) return { error: 'Unable to upload product image. Please check the file and try again.' }
  await uploadProductThumbnail(supabase, objectPath, Buffer.from(await file.arrayBuffer()))

  const nextUrl = publicImageUrl(objectPath)
  const { error: updateError } = await supabase
    .from('products')
    .update({ image_url: nextUrl })
    .eq('id', productId)

  if (updateError) {
    await supabase.storage.from(IMAGE_BUCKET).remove([objectPath])
    return { error: 'Unable to upload product image. Please check the file and try again.' }
  }

  // This legacy single-photo control only ever manages the product's shared
  // (variant_id null) primary image, so the multi-photo gallery panel on the
  // same page reflects exactly what it just did.
  // Replaces the product's own primary photo only. If the main image was a colour's photo (no own photos yet), that
  // colour photo is kept: it still belongs to its colour.
  const { data: oldPrimary } = await supabase
    .from('product_images')
    .select('id, storage_path, sort_order')
    .eq('product_id', productId)
    .is('variant_id', null)
    .eq('is_primary', true)
    .maybeSingle()
  if (oldPrimary) {
    await supabase.from('product_images').delete().eq('id', oldPrimary.id)
    if (oldPrimary.storage_path && oldPrimary.storage_path !== objectPath) {
      await supabase.storage.from(IMAGE_BUCKET).remove([oldPrimary.storage_path, ...thumbPathsFor([oldPrimary.storage_path])])
    }
  }
  await supabase.from('product_images').insert({
    product_id: productId,
    variant_id: null,
    image_url: nextUrl,
    storage_path: objectPath,
    sort_order: oldPrimary?.sort_order ?? -1,
    is_primary: true,
  })
  await syncProductImages(supabase, productId)

  revalidatePath(`/crm/products/${productId}`)
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  return { success: true }
}

export async function removeProductImage(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!CATALOGUE_ROLES.includes(profile.role as CatalogueRole)) {
    return { error: 'Not permitted to update product images' }
  }

  const productId = String(formData.get('product_id') || '')
  if (!productId) return { error: 'Unable to upload product image. Please check the file and try again.' }

  const supabase = await createClient()
  const { data: product } = await supabase
    .from('products')
    .select('id, image_url')
    .eq('id', productId)
    .maybeSingle()
  if (!product) return { error: 'Unable to remove product image. Please try again.' }

  // Removes the product's own primary photo (never a colour's photo); the next own photo, or the default colour's
  // primary photo, becomes the main image.
  const { data: ownPrimary } = await supabase
    .from('product_images')
    .select('id, storage_path')
    .eq('product_id', productId)
    .is('variant_id', null)
    .eq('is_primary', true)
    .maybeSingle()
  if (ownPrimary) {
    await supabase.from('product_images').delete().eq('id', ownPrimary.id)
    if (ownPrimary.storage_path) await supabase.storage.from(IMAGE_BUCKET).remove([ownPrimary.storage_path, ...thumbPathsFor([ownPrimary.storage_path])])
  } else if (isStoredProductImage(product.image_url) && product.image_url.includes(`/${IMAGE_BUCKET}/${productId}/shared/`)) {
    // Legacy: a main photo uploaded before the gallery existed, with no product_images row.
    const previous = objectPathFromUrl(product.image_url)
    if (previous) await supabase.storage.from(IMAGE_BUCKET).remove([previous, ...thumbPathsFor([previous])])
    await supabase.from('products').update({ image_url: null }).eq('id', productId)
  }
  await syncProductImages(supabase, productId)

  revalidatePath(`/crm/products/${productId}`)
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  return { success: true }
}

export async function saveCatalogueVisibility(productId: string, mode: string, companyIds: string[]) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!VISIBILITY_ROLES.includes(profile.role as (typeof VISIBILITY_ROLES)[number])) {
    return { error: 'Not permitted to change catalogue visibility' }
  }
  if (!['all', 'selected', 'none'].includes(mode)) {
    return { error: 'Unable to update catalogue visibility. Please try again.' }
  }
  if (mode === 'selected' && (!companyIds || companyIds.length === 0)) {
    return { error: 'Unable to update catalogue visibility. Please try again.' }
  }

  const supabase = await createClient()
  const visibility =
    mode === 'all' ? 'catalogue' : mode === 'selected' ? 'selected_companies' : 'internal_only'
  const { data: accessBefore } = await supabase.from('products').select('catalogue_access').eq('id', productId).maybeSingle()

  const { error: updateError } = await supabase
    .from('products')
    .update({ catalogue_access: mode, visibility })
    .eq('id', productId)
  if (updateError) return { error: 'Unable to update catalogue visibility. Please try again.' }

  const { data: previousAccess } = await supabase.from('company_product_access').select('company_id').eq('product_id', productId)
  const { error: clearError } = await supabase
    .from('company_product_access')
    .delete()
    .eq('product_id', productId)
  if (clearError) return { error: 'Unable to update catalogue visibility. Please try again.' }

  if (mode === 'selected') {
    const rows = [...new Set(companyIds)].map((company_id) => ({ product_id: productId, company_id }))
    const { error: insertError } = await supabase.from('company_product_access').insert(rows)
    if (insertError) return { error: 'Unable to update catalogue visibility. Please try again.' }
    // Only companies that did not already have this product are told about it.
    const already = new Set((previousAccess || []).map((r) => r.company_id as string))
    await notifyProductsAvailable(rows.map((r) => r.company_id).filter((id) => !already.has(id)), [productId])
  }
  // Opened to every company: announce it to all onboarded companies (deduped, so companies already told are not re-told).
  if (mode === 'all' && accessBefore?.catalogue_access !== 'all') await notifyNewB2bProducts([productId])

  await writeAudit(supabase, {
    action: 'assignment_change',
    entity: 'products',
    entityId: productId,
    next: { catalogue_access: mode, companyIds: mode === 'selected' ? companyIds : [] },
    userId: profile.id,
  })

  revalidatePath(`/crm/products/${productId}`)
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  return { success: true }
}

export async function saveProductCustomization(productId: string, enabled: boolean, fields: string[]) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!VISIBILITY_ROLES.includes(profile.role as (typeof VISIBILITY_ROLES)[number])) {
    return { error: 'Not permitted to change product customization' }
  }

  const validKeys = CUSTOMIZATION_FIELDS.map((f) => f.key) as string[]
  const cleanFields = [...new Set(fields)].filter((f) => validKeys.includes(f))

  const supabase = await createClient()
  const { error } = await supabase
    .from('products')
    .update({ customization_enabled: enabled, customization_fields: enabled && cleanFields.length > 0 ? cleanFields : null })
    .eq('id', productId)
  if (error) return { error: 'Unable to update customization. Please try again.' }

  await writeAudit(supabase, {
    action: 'update',
    entity: 'products',
    entityId: productId,
    next: { customization_enabled: enabled, customization_fields: cleanFields },
    userId: profile.id,
  })

  revalidatePath(`/crm/products/${productId}`)
  return { success: true }
}

export async function grantCompanyProductAccess(productId: string, companyId: string) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!VISIBILITY_ROLES.includes(profile.role as (typeof VISIBILITY_ROLES)[number])) {
    return { error: 'Not permitted to change catalogue visibility' }
  }

  const supabase = await createClient()
  if (!companyId) return { error: 'Please select a company' }

  const { data: product } = await supabase
    .from('products')
    .select('id, catalogue_access, status')
    .eq('id', productId)
    .eq('status', 'active')
    .maybeSingle()
  if (!product) return { error: 'Choose an active catalogue product' }

  const { error: insertError } = await supabase
    .from('company_product_access')
    .upsert({ product_id: productId, company_id: companyId }, { onConflict: 'company_id,product_id' })

  if (insertError) return { error: insertError.message }

  if (product.catalogue_access !== 'all') {
    const { error: updateError } = await supabase
      .from('products')
      .update({ catalogue_access: 'selected', visibility: 'selected_companies' })
      .eq('id', productId)
    if (updateError) return { error: updateError.message }
  }

  await notifyProductsAvailable([companyId], [productId])

  revalidatePath('/crm/products/' + productId)
  revalidatePath('/crm/companies/' + companyId)
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  return { success: true }
}

export async function revokeCompanyProductAccess(productId: string, companyId: string) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (!VISIBILITY_ROLES.includes(profile.role as (typeof VISIBILITY_ROLES)[number])) {
    return { error: 'Not permitted to change catalogue visibility' }
  }

  const supabase = await createClient()
  const { error } = await supabase
    .from('company_product_access')
    .delete()
    .eq('product_id', productId)
    .eq('company_id', companyId)

  if (error) return { error: error.message }

  const { data: remaining } = await supabase
    .from('company_product_access')
    .select('company_id')
    .eq('product_id', productId)
  if (!remaining?.length) {
    const { data: product } = await supabase
      .from('products')
      .select('catalogue_access')
      .eq('id', productId)
      .maybeSingle()
    if (product?.catalogue_access === 'selected') {
      await supabase
        .from('products')
        .update({ catalogue_access: 'none', visibility: 'internal_only' })
        .eq('id', productId)
    }
  }

  revalidatePath('/crm/products/' + productId)
  revalidatePath('/crm/companies/' + companyId)
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  return { success: true }
}

export async function removeProduct(formData: FormData) {
  const profile = await getProfile()
  if (!profile) return { error: 'Not authenticated' }
  if (profile.role !== 'admin') return { error: 'Only an admin can remove a product' }

  const productId = String(formData.get('product_id') || '')
  if (!productId) return { error: 'Product is required' }

  const supabase = await createClient()
  const { data: product } = await supabase
    .from('products')
    .select('id, name, image_url, status')
    .eq('id', productId)
    .maybeSingle()
  if (!product) return { error: 'Product not found' }

  const [
    { count: orderItems },
    { count: quotationItems },
    { count: requirementProducts },
    { count: campaignProducts },
    { count: sampleMoves },
  ] = await Promise.all([
    supabase.from('order_items').select('id', { count: 'exact', head: true }).eq('product_id', productId),
    supabase.from('quotation_items').select('id', { count: 'exact', head: true }).eq('product_id', productId),
    supabase.from('requirement_products').select('id', { count: 'exact', head: true }).eq('product_id', productId),
    supabase.from('campaign_products').select('id', { count: 'exact', head: true }).eq('product_id', productId),
    supabase.from('sample_movements').select('id', { count: 'exact', head: true }).eq('product_id', productId),
  ])

  const hasHistory = Boolean(orderItems || quotationItems || requirementProducts || campaignProducts || sampleMoves)

  if (hasHistory) {
    const { error } = await supabase
      .from('products')
      .update({ status: 'discontinued', updated_at: new Date().toISOString() })
      .eq('id', productId)
    if (error) return { error: error.message }
    await hideDiscontinuedProductFromClients(supabase, productId)
    await writeAudit(supabase, {
      action: 'update',
      entity: 'products',
      entityId: productId,
      previous: { status: product.status },
      next: { status: 'discontinued', archived: true },
      userId: profile.id,
    })
    revalidatePath('/crm/products')
    refreshStorefrontCatalogue()
    revalidatePath(`/crm/products/${productId}`)
    revalidatePath('/portal/catalogue')
    redirect(`/crm/products/${productId}?removed=archived`)
  }

  const imageUrl = product.image_url
  const { data: galleryImages } = await supabase
    .from('product_images')
    .select('storage_path')
    .eq('product_id', productId)
  const galleryStoragePaths = (galleryImages || []).map((i) => i.storage_path).filter((p): p is string => Boolean(p))

  const { error } = await supabase.from('products').delete().eq('id', productId)
  if (error) {
    await supabase.from('products').update({ status: 'discontinued' }).eq('id', productId)
    await hideDiscontinuedProductFromClients(supabase, productId)
    return {
      error: 'This product cannot be permanently deleted because related records still exist. It was discontinued instead.',
    }
  }

  // Content-hash dedup (see import-actions.ts's resolveUploadedImage) means a
  // storage path can be shared by more than one product's photos even though
  // this product's own product_images rows are already gone via ON DELETE
  // CASCADE - check every other product/gallery row before removing anything
  // from Storage, the same way replaceProductVariantsAndImages does for CSV
  // overwrites.
  const primaryObjectPath = isStoredProductImage(imageUrl) ? objectPathFromUrl(imageUrl) : null
  const candidatePaths = [...new Set([...(primaryObjectPath ? [primaryObjectPath] : []), ...galleryStoragePaths])]
  if (candidatePaths.length > 0) {
    const [{ data: byGalleryPath }, { count: byProductUrl }] = await Promise.all([
      supabase.from('product_images').select('storage_path').in('storage_path', candidatePaths),
      isStoredProductImage(imageUrl)
        ? supabase.from('products').select('id', { count: 'exact', head: true }).eq('image_url', imageUrl)
        : Promise.resolve({ count: 0 }),
    ])
    const stillReferenced = new Set((byGalleryPath || []).map((r) => r.storage_path))
    if (byProductUrl && primaryObjectPath) stillReferenced.add(primaryObjectPath)
    const orphaned = candidatePaths.filter((p) => !stillReferenced.has(p))
    if (orphaned.length > 0) await supabase.storage.from(IMAGE_BUCKET).remove([...orphaned, ...thumbPathsFor(orphaned)])
  }

  await writeAudit(supabase, {
    action: 'delete',
    entity: 'products',
    entityId: productId,
    previous: { name: product.name },
    userId: profile.id,
  })
  revalidatePath('/crm/products')
  refreshStorefrontCatalogue()
  revalidatePath('/portal/catalogue')
  redirect('/crm/products?removed=deleted')
}
