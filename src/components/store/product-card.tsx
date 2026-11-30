import Link from 'next/link'
import { Lock } from 'lucide-react'
import { productPlaceholder } from '@/lib/placeholder-media'
import { ProductImage } from '@/components/ui/product-image'
import { WishlistHeartButton } from '@/components/site/wishlist-heart-button'
import { lineOf } from '@/lib/catalogue/product-lines'
import { cardTitle, percentOff, productTags } from '@/lib/catalogue/product-tags'
import { swatchHex } from '@/lib/products/colours'
import { cn, formatCurrency } from '@/lib/utils'
import type { PublicProduct } from '@/lib/catalogue/products'

/**
 * The one product tile used across the storefront (home rails, listings, related products).
 *
 * The whole card is one link to the product (the title's overlay covers the card; the wishlist heart and the action
 * buttons sit above it). Title: the product's name, or its range/category with the RG code in small grey text when
 * the product is named by its code. Price in bold with MRP struck through and a green "x% off" badge only when MRP is
 * genuinely higher. Up to two tags from data (lib/catalogue/product-tags.ts). Signed-out corporate visitors see a small
 * "Sign in for price" line instead of any price.
 */
export function StoreProductCard({
  product,
  href,
  hidePrices = false,
  retail = false,
  badge,
  bestseller = false,
  className,
  action,
  footer,
}: {
  product: PublicProduct
  href: string
  hidePrices?: boolean
  /** Personalized storefront (retail prices). Kept for callers; MRP is shown whenever it is genuinely higher. */
  retail?: boolean
  /** Extra label from the caller (shown before the data tags). */
  badge?: string | null
  /** Among the best-selling products (real orders). */
  bestseller?: boolean
  className?: string
  /** Compact control in the price row, e.g. the add-to-cart "+" button. */
  action?: React.ReactNode
  /** Slot under the card body, e.g. the corporate quote button. */
  footer?: React.ReactNode
}) {
  void retail
  const line = lineOf(product)
  const eyebrow = line?.label || product.category_name
  const { title, code } = cardTitle(product)
  const tags = [...(badge ? [badge] : []), ...productTags(product, { bestseller })].filter((t, i, all) => all.indexOf(t) === i).slice(0, 2)
  const off = hidePrices ? 0 : percentOff(product.price, product.mrp)

  return (
    <div
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--rg-line)] bg-white transition-shadow duration-300 hover:shadow-[0_18px_40px_-20px_rgba(22,21,43,0.32)] motion-reduce:transition-none',
        className,
      )}
    >
      <div className="relative block aspect-square overflow-hidden bg-[var(--rg-sand)]">
        <ProductImage
          thumb
          src={product.image_url}
          placeholder={productPlaceholder(product)}
          alt={code ? `${title} ${code}` : title}
          size="md"
          fit="cover"
          className="absolute inset-0 h-full w-full"
          imgClassName="transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
        />
        {tags.length ? (
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-col items-start gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide',
                  tag === 'Bestseller' ? 'bg-[var(--rg-gold-2)] text-[var(--rg-ink)]' : tag === 'New' ? 'bg-[var(--rg-ink)] text-white' : 'bg-white/95 text-[var(--rg-ink)] ring-1 ring-[var(--rg-line)]',
                )}
              >
                {tag}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <WishlistHeartButton
        product={{ id: product.id, sku: product.sku, name: product.name, price: hidePrices ? null : product.price, image_url: product.image_url, category_name: product.category_name }}
      />

      <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5 sm:px-3.5 sm:pb-3.5 sm:pt-3">
        {eyebrow ? <p className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--rg-gold-ink)] sm:text-[10.5px]">{eyebrow}</p> : null}
        {/* The overlay on this link makes the whole card clickable. */}
        <Link href={href} className="mt-1 line-clamp-2 min-h-[2.6em] text-[13.5px] font-medium leading-[1.3] text-[var(--rg-ink)] after:absolute after:inset-0 after:content-[''] hover:text-[var(--rg-gold-ink)] sm:text-[14px]">
          {title}
        </Link>
        <p className="mt-0.5 h-4 truncate text-[11.5px] text-[var(--rg-muted)]">{code}</p>

        {product.variantColours.length > 1 ? (
          <div className="mt-1.5 flex items-center gap-1" aria-label={`${product.variantColours.length} colours available`}>
            {product.variantColours.slice(0, 6).map((colour, i) => (
              <span key={`${colour}-${i}`} title={colour} className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: swatchHex(colour) || '#E6DCCD' }} />
            ))}
            {product.variantColours.length > 6 ? <span className="text-[10px] text-[var(--rg-muted)]">+{product.variantColours.length - 6}</span> : null}
          </div>
        ) : null}

        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          {hidePrices ? (
            <Link
              href={`/login?corporate=1&next=${encodeURIComponent(href)}`}
              data-price-gate=""
              className="relative z-10 inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--rg-muted)] hover:text-[var(--rg-ink)]"
            >
              <Lock size={12} aria-hidden="true" /> Sign in for price
            </Link>
          ) : product.price == null ? (
            <span className="text-[12.5px] text-[var(--rg-muted)]">Price on request</span>
          ) : (
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-[15px] font-bold text-[var(--rg-ink)] sm:text-[16px]">{formatCurrency(product.price)}</span>
              {off > 0 ? (
                <>
                  <span className="text-[11.5px] text-[var(--rg-muted)] line-through" aria-label={`MRP ${formatCurrency(product.mrp)}`}>
                    {formatCurrency(product.mrp)}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-1.5 py-px text-[10.5px] font-semibold text-emerald-700">{off}% off</span>
                </>
              ) : null}
            </p>
          )}
          {action ? <div className="relative z-10 shrink-0">{action}</div> : null}
        </div>
        {footer ? <div className="relative z-10 mt-2.5">{footer}</div> : null}
      </div>
    </div>
  )
}

export function StoreCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--rg-line)] bg-white" aria-hidden="true">
      <div className="aspect-square animate-pulse bg-[var(--rg-sand)]" />
      <div className="space-y-2 p-3.5">
        <div className="h-2.5 w-1/3 animate-pulse rounded bg-[var(--rg-sand)]" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--rg-sand)]" />
        <div className="h-3 w-1/4 animate-pulse rounded bg-[var(--rg-sand)]" />
      </div>
    </div>
  )
}
