import type { PublicProduct } from '@/lib/catalogue/products'

/**
 * Hands out catalogue products for a page so that no product (and no photo) is shown twice.
 * take() prefers the given candidates, then tops up from the whole pool when fill is on.
 */
export function createPicker(pool: PublicProduct[]) {
  const usedIds = new Set<string>()
  const usedImages = new Set<string>()
  const free = (p: PublicProduct) => {
    const image = p.image_url?.trim()
    return Boolean(image) && !usedIds.has(p.id) && !usedImages.has(image as string)
  }
  const mark = (p: PublicProduct) => {
    usedIds.add(p.id)
    usedImages.add((p.image_url as string).trim())
  }
  function take(candidates: PublicProduct[], n: number, fill = true): PublicProduct[] {
    const out: PublicProduct[] = []
    for (const list of fill ? [candidates, pool] : [candidates]) {
      for (const p of list) {
        if (out.length >= n) return out
        if (free(p)) {
          mark(p)
          out.push(p)
        }
      }
    }
    return out
  }
  return { take, one: (candidates: PublicProduct[], fill = true) => take(candidates, 1, fill)[0] ?? null }
}
