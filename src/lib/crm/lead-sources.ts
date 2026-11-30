/**
 * Lead sources. 'direct' and 'social_media' are added to the lead_source enum by migration
 * 20261126_lead_source_values.sql; until it is applied they are saved under a stored fallback with the real
 * source written at the top of the notes, so creating a lead never fails on the source.
 */
export const LEAD_SOURCES = [
  { value: 'inbound', label: 'Inbound' },
  { value: 'referral', label: 'Referral' },
  { value: 'website', label: 'Website' },
  { value: 'direct', label: 'Direct' },
  { value: 'social_media', label: 'Social media' },
  { value: 'event', label: 'Event' },
  { value: 'outbound', label: 'Outbound' },
  { value: 'other', label: 'Other' },
] as const

export type LeadSource = (typeof LEAD_SOURCES)[number]['value']

/** Values that exist in the original enum (always safe to store). */
const BASE: readonly string[] = ['inbound', 'referral', 'event', 'outbound', 'website', 'other']
const FALLBACK: Record<string, string> = { direct: 'inbound', social_media: 'other' }

/** Unknown or empty input becomes 'other' (the column is required). */
export function cleanLeadSource(raw: unknown): LeadSource {
  const v = String(raw ?? '').trim()
  return (LEAD_SOURCES.some((s) => s.value === v) ? v : 'other') as LeadSource
}

export function leadSourceLabel(v: string | null | undefined): string {
  return LEAD_SOURCES.find((s) => s.value === v)?.label || 'Other'
}

/** For a database that has not had the new enum values added yet. */
export function fallbackLeadSource(v: LeadSource): { source: string; note: string | null } {
  if (BASE.includes(v)) return { source: v, note: null }
  return { source: FALLBACK[v] || 'other', note: `Source: ${leadSourceLabel(v)}` }
}

/** Postgres "invalid input value for enum" (22P02). */
export function isEnumValueError(error: { code?: string; message?: string } | null): boolean {
  return !!error && (error.code === '22P02' || /invalid input value for enum/i.test(error.message || ''))
}

/** A database error turned into words a person can act on (never the raw message). */
export function friendlyLeadError(error: { code?: string; message?: string }): string {
  if (error.code === '23502') return 'Please fill in all required fields.'
  if (error.code === '23503') return 'The selected company, contact or owner no longer exists. Refresh and try again.'
  if (error.code === '42501') return 'You do not have permission to do that.'
  return 'Could not save the lead. Please check the fields and try again.'
}
