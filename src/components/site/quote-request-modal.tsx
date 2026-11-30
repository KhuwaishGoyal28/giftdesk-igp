'use client'

import { QuoteDialog } from '@/components/store/quote-dialog'

/**
 * "Request a Quote" on a product page: opens the enquiry form in place, already carrying the product's SKU and the
 * colour the shopper picked, instead of sending them off to /request-quote and losing that selection.
 */
export function QuoteRequestModal({
  productId,
  productName,
  productSku,
  variantColour,
  variantSize,
}: {
  productId: string
  productName: string
  productSku: string
  variantColour?: string | null
  variantSize?: string | null
}) {
  return (
    <QuoteDialog
      title={productName}
      subtitle={[productSku, variantColour, variantSize ? `Size ${variantSize}` : null].filter(Boolean).join(' — ') || null}
      productId={productId}
      productName={productName}
      variantColour={variantColour}
      variantSize={variantSize}
    />
  )
}
