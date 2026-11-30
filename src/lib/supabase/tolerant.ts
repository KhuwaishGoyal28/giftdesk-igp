/**
 * Several features write columns added by a migration that is applied by hand in the Supabase SQL Editor.
 * Until it is applied, PostgREST rejects a write that names an unknown column. These helpers let a write
 * retry without the optional columns, so the core flow keeps working before the migration is run.
 */
export function isMissingColumnError(error: { code?: string | null; message?: string | null } | null | undefined): boolean {
  if (!error) return false
  if (error.code === 'PGRST204' || error.code === '42703') return true
  const message = String(error.message || '')
  return /column .* does not exist|could not find the .* column/i.test(message)
}

/** The row without the given keys (used for the retry). */
export function withoutKeys<T extends Record<string, unknown>>(row: T, keys: readonly string[]): Partial<T> {
  const copy: Record<string, unknown> = { ...row }
  for (const key of keys) delete copy[key]
  return copy as Partial<T>
}
