/**
 * Builds a courier tracking link from a courier's template, e.g. "https://www.courier.example/track?awb={awb}".
 * Only https templates that contain {awb} are used; the AWB is URL-encoded. Returns null otherwise.
 */
export function trackingLinkFromTemplate(template: string | null | undefined, awb: string | null | undefined): string | null {
  const t = String(template || '').trim()
  const number = String(awb || '').trim()
  if (!t || !number || !/^https:\/\//i.test(t) || !t.includes('{awb}')) return null
  return t.split('{awb}').join(encodeURIComponent(number))
}

/** A customer-safe tracking link: https only, otherwise nothing is shown. */
export function safeTrackingUrl(url: unknown): string | null {
  const value = String(url || '').trim()
  return /^https:\/\/[^\s"'<>]+$/i.test(value) ? value : null
}
