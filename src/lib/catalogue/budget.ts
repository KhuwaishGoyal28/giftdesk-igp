/** Budget presets for the corporate catalogue (price per piece, ₹). max null = no upper limit. */
export const BUDGET_PRESETS: { label: string; min: number | null; max: number | null }[] = [
  { label: 'Under ₹300', min: null, max: 300 },
  { label: '₹300 – ₹500', min: 300, max: 500 },
  { label: '₹500 – ₹1,000', min: 500, max: 1000 },
  { label: '₹1,000 – ₹2,500', min: 1000, max: 2500 },
  { label: '₹2,500+', min: 2500, max: null },
]

/** A budget bound from the URL: a whole number of rupees from 0 to 10,00,000, or null when absent or invalid. */
export function parseBudget(raw: string | null | undefined): number | null {
  const value = String(raw ?? '').replace(/[,₹\s]/g, '')
  if (!/^\d{1,7}$/.test(value)) return null
  const n = Number(value)
  return n <= 1_000_000 ? n : null
}

/** Min/max with the two swapped if entered the wrong way round. */
export function budgetRange(minRaw: string | null | undefined, maxRaw: string | null | undefined): { min: number | null; max: number | null } {
  const min = parseBudget(minRaw)
  const max = parseBudget(maxRaw)
  if (min !== null && max !== null && min > max) return { min: max, max: min }
  return { min, max }
}

export function budgetLabel(min: number | null, max: number | null): string | null {
  const inr = (n: number) => `₹${n.toLocaleString('en-IN')}`
  if (min !== null && max !== null) return `${inr(min)} – ${inr(max)}`
  if (min !== null) return `${inr(min)}+`
  if (max !== null) return `Up to ${inr(max)}`
  return null
}
