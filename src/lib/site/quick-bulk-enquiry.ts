/** Short home-page bulk enquiry: shared by the form (client) and its server action. */
export type QuickBulkEnquiry = { fullName: string; email: string; phone: string; quantity: string; message: string }

export const QUANTITY_BANDS = [
  { value: '10-50', label: '10–50' },
  { value: '50-250', label: '50–250' },
  { value: '250+', label: '250+' },
] as const

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateQuickBulkEnquiry(input: QuickBulkEnquiry): string | null {
  const name = input.fullName.trim()
  if (name.length < 2) return 'Please share your name.'
  if (name.length > 100) return 'Please keep your name under 100 characters.'
  if (!EMAIL_RE.test(input.email.trim()) || input.email.length > 254) return 'Please share a valid work email.'
  const digits = input.phone.replace(/[\s()+-]/g, '')
  if (!/^\d{10,15}$/.test(digits)) return 'Please share a valid phone number.'
  if (!QUANTITY_BANDS.some((b) => b.value === input.quantity)) return 'Please pick roughly how many pieces you need.'
  if (input.message.length > 2000) return 'Please keep your message under 2,000 characters.'
  return null
}
