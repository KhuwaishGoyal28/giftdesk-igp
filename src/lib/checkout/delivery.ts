export type ShippingSlab = { max_units: number | null; charge: number }

export type DeliverySettings =
  | { delivery_charge?: unknown; free_delivery_above?: unknown; shipping_slabs?: unknown }
  | null
  | undefined

/**
 * The standard online-store shipping slabs, by the number of units in the order. Used when org_settings has no
 * shipping_slabs column yet (migration 20261106 not applied). Admins change them in CRM > Settings.
 */
export const DEFAULT_SHIPPING_SLABS: ShippingSlab[] = [
  { max_units: 1, charge: 80 },
  { max_units: 10, charge: 120 },
  { max_units: null, charge: 150 },
]

/** Base charge: a missing, negative or non-numeric setting counts as 0. */
export function baseDeliveryCharge(settings: DeliverySettings): number {
  const value = Number(settings?.delivery_charge)
  return Number.isFinite(value) && value > 0 ? value : 0
}

/** Free-delivery threshold. Blank, zero, negative or non-numeric means "no threshold" (zero would make every order free). */
export function freeDeliveryThreshold(settings: DeliverySettings): number | null {
  const raw = settings?.free_delivery_above
  if (raw === null || raw === undefined || raw === '') return null
  const value = Number(raw)
  return Number.isFinite(value) && value > 0 ? value : null
}

/**
 * Cleans a stored slab list: drops malformed entries, sorts by max_units, keeps at most one open-ended
 * (max_units null) slab, which always comes last. Returns [] when nothing usable is left.
 */
export function parseShippingSlabs(raw: unknown): ShippingSlab[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw)
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  const bounded: ShippingSlab[] = []
  let open: ShippingSlab | null = null
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue
    const charge = Number((entry as { charge?: unknown }).charge)
    if (!Number.isFinite(charge) || charge < 0) continue
    const rawMax = (entry as { max_units?: unknown }).max_units
    if (rawMax === null || rawMax === undefined || rawMax === '') {
      if (!open) open = { max_units: null, charge }
      continue
    }
    const max = Math.floor(Number(rawMax))
    if (!Number.isFinite(max) || max < 1) continue
    if (bounded.some((s) => s.max_units === max)) continue
    bounded.push({ max_units: max, charge })
  }
  bounded.sort((a, b) => (a.max_units as number) - (b.max_units as number))
  return open ? [...bounded, open] : bounded
}

/**
 * The slabs in force: the stored ones; the standard slabs when the column does not exist yet (migration 20261106 not
 * applied), so the online store always charges standard shipping. An explicitly stored empty list still means
 * "use the flat delivery charge".
 */
export function shippingSlabsFrom(settings: DeliverySettings): ShippingSlab[] {
  if (!settings || !('shipping_slabs' in settings)) return DEFAULT_SHIPPING_SLABS
  return parseShippingSlabs(settings.shipping_slabs)
}

/** Charge for this many units, or null when no slab covers it (empty list, or above the last bounded slab). */
export function slabChargeFor(units: number, slabs: ShippingSlab[]): number | null {
  const count = Math.max(1, Math.floor(Number(units) || 0))
  for (const slab of slabs) {
    if (slab.max_units === null || count <= slab.max_units) return slab.charge
  }
  return null
}

/** "1 item", "2–10 items", "11+ items": labels for the default slabs, for the cart and the settings page. */
export function describeShippingSlabs(slabs: ShippingSlab[]): { label: string; charge: number }[] {
  let from = 1
  return slabs.map((slab) => {
    const label =
      slab.max_units === null
        ? `${from}+ items`
        : slab.max_units === from
          ? `${from} item${from === 1 ? '' : 's'}`
          : `${from}–${slab.max_units} items`
    if (slab.max_units !== null) from = slab.max_units + 1
    return { label, charge: slab.charge }
  })
}

/**
 * What the customer pays for delivery. Free above the free-delivery threshold (if one is set); otherwise the
 * shipping slab for the number of units; otherwise (no usable slabs) the flat delivery charge.
 */
export function deliveryChargeFor(subtotal: number, settings: DeliverySettings, units = 1): number {
  const threshold = freeDeliveryThreshold(settings)
  if (threshold !== null && subtotal >= threshold) return 0
  const slabs = shippingSlabsFrom(settings)
  const slab = slabs.length > 0 ? slabChargeFor(units, slabs) : null
  return slab ?? baseDeliveryCharge(settings)
}
