/**
 * Rejects number fields that were filled in with a negative, non-numeric or (where required) fractional value,
 * instead of silently saving them as blank. Returns the first problem as a sentence, or null when all are fine.
 */
export function numberFieldError(formData: FormData, fields: { key: string; label: string; whole?: boolean; min?: number }[]): string | null {
  for (const f of fields) {
    const raw = String(formData.get(f.key) ?? '').trim()
    if (!raw) continue
    const n = Number(raw)
    const min = f.min ?? 0
    if (!Number.isFinite(n)) return `${f.label} must be a number.`
    if (n < min) return min === 0 ? `${f.label} cannot be negative.` : `${f.label} must be at least ${min}.`
    if (f.whole && !Number.isInteger(n)) return `${f.label} must be a whole number.`
  }
  return null
}
