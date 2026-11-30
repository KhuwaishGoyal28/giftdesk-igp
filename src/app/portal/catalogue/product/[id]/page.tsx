import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { BackButton } from '@/components/ui/back-button'
import { formatCurrency, formatUnits } from '@/lib/utils'
import { ProductDetailProvider, ProductGallerySlot, ColorSelectorSlot, SizeSelectorSlot } from '@/components/site/product-detail-view'
import { sizesOf } from '@/lib/products/sizes'
import { ShortlistButtonSlot, shortlistKey } from '@/components/portal/shortlist-button'

export default async function PortalProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  // Basic shape check first: an invalid uuid would otherwise surface a database
  // error instead of a clean "not available" page.
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    notFound()
  }

  const supabase = await createClient()

  // Reading through client_products means an id belonging to another company's
  // catalogue simply returns no row. The response is an ordinary "not available"
  // page that reveals nothing about whether the product exists.
  const { data: product } = await supabase
    .from('client_products')
    .select('id, name, sku, description, image_url, price, moq, category_name, brand_name')
    .eq('id', id)
    .maybeSingle()

  if (!product) notFound()

  const [variantResult, { data: imageRows }, sizesResult] = await Promise.all([
    supabase.from('client_product_variants').select('id, colour, display_name, is_default').eq('product_id', product.id).order('sort_order'),
    // Each gallery's primary photo first, then the admin's order.
    supabase.from('client_product_images').select('id, variant_id, image_url, is_primary').eq('product_id', product.id).order('is_primary', { ascending: false }).order('sort_order'),
    supabase.from('client_products').select('sizes').eq('id', product.id).maybeSingle(),
  ])
  // Before migration 20261130 the views have no is_default / sizes: fall back without them.
  let variantRows = variantResult.data as { id: string; colour: string | null; display_name: string | null; is_default?: boolean | null }[] | null
  if (variantResult.error) {
    variantRows = (await supabase.from('client_product_variants').select('id, colour, display_name').eq('product_id', product.id).order('sort_order')).data
  }
  const sizes = sizesResult.error ? [] : sizesOf(sizesResult.data as { sizes?: unknown } | null)

  const imagesByVariant = new Map<string, { url: string; alt: string }[]>()
  const sharedImages: { url: string; alt: string }[] = []
  const colourIds = new Set((variantRows || []).filter((v) => v.colour).map((v) => v.id))
  for (const row of imageRows || []) {
    const image = { url: row.image_url as string, alt: product.name }
    // Photos of a size-only variant row (no colour) belong to the product itself.
    if (row.variant_id && colourIds.has(row.variant_id as string)) {
      const list = imagesByVariant.get(row.variant_id as string) || []
      list.push(image)
      imagesByVariant.set(row.variant_id as string, list)
    } else {
      sharedImages.push(image)
    }
  }
  const variants = (variantRows || [])
    .filter((v) => v.colour)
    .map((v) => ({ id: v.id as string, colour: (v.display_name || v.colour) as string, images: imagesByVariant.get(v.id as string) || [], isDefault: Boolean(v.is_default) }))
  // The main photo always opens the gallery (not repeated when it is a colour's own primary photo).
  const colourUrls = new Set(variants.flatMap((v) => v.images.map((i) => i.url)))
  if (product.image_url && !sharedImages.some((i) => i.url === product.image_url) && !colourUrls.has(product.image_url)) {
    sharedImages.unshift({ url: product.image_url, alt: product.name })
  }

  const { data: companyId } = await supabase.rpc('client_company_id')
  // '*' so the size column (migration 20261130) is read when it exists.
  const { data: shortlistRows } = await supabase
    .from('company_product_interests')
    .select('*')
    .eq('company_id', companyId)
    .eq('product_id', product.id)
  const shortlistedKeys = (shortlistRows || []).map((row) => shortlistKey((row.variant_id as string | null) || null, (row.size as string | null) || null))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <BackButton href="/portal/catalogue" label="Back to gifts" className="min-h-10" />

      <ProductDetailProvider productName={product.name} sharedImages={sharedImages} variants={variants} sizes={sizes}>
        <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div className="h-72 border-b border-gray-100 md:h-full md:border-b-0 md:border-r">
              <ProductGallerySlot className="h-full" />
            </div>

            <div className="space-y-4 p-5 sm:p-6">
              {product.category_name && (
                <p className="text-[10px] font-bold uppercase tracking-wider text-[var(--color-primary)]">
                  {product.category_name}
                </p>
              )}
              <h1 className="text-2xl font-bold text-gray-900">{product.name}</h1>

              {product.brand_name && <p className="text-xs text-gray-500">by {product.brand_name}</p>}

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-600">
                {product.description || 'Get in touch and we will share full details, samples and branding options.'}
              </p>

              {variants.length > 1 && <ColorSelectorSlot />}
              <SizeSelectorSlot />

              <div className="border-t border-gray-100 pt-4">
                <p className="text-xl font-semibold text-gray-900">{formatCurrency(product.price)}</p>
                <p className="mt-0.5 text-xs text-gray-400">Minimum order {formatUnits(product.moq ?? 1)}</p>
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <ShortlistButtonSlot productId={product.id} shortlistedKeys={shortlistedKeys} />
                <Link
                  href="/portal/requirements/new"
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-[#E2E8F0] bg-white px-4 text-sm font-semibold text-[#9C7A33] hover:bg-[#F5F7FA]"
                >
                  Create requirement
                </Link>
                <p className="text-xs text-gray-500">
                  Add gifts you like to your Shortlist, then request samples or create a requirement so your account manager can prepare a quotation with branding and packaging options.
                </p>
              </div>
            </div>
          </div>
        </div>
      </ProductDetailProvider>
    </div>
  )
}
