/**
 * Personalized-gifts store: from this many units of one product, the shopper is offered a bulk enquiry
 * (bulk pricing, branding) instead of only the regular checkout. Aayush's note leaves the exact number open;
 * 10 is the working assumption. Change it here.
 */
export const BULK_ENQUIRY_THRESHOLD = 10

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export type BulkEnquiryInput = {
  fullName: string
  email: string
  phone: string
  companyName: string
  productName: string
  quantity: string
  requirements: string
}

/** Returns an error message, or null when the enquiry can be saved. Company is optional for individuals. */
export function validateBulkEnquiry(input: BulkEnquiryInput): string | null {
  const name = input.fullName.trim()
  if (name.length < 2) return 'Please share your name.'
  if (name.length > 100) return 'Please keep your name under 100 characters.'
  if (!EMAIL_RE.test(input.email.trim()) || input.email.length > 254) return 'Please share a valid email address.'
  const digits = input.phone.replace(/[\s()+-]/g, '')
  if (!/^\d{10,15}$/.test(digits)) return 'Please share a valid contact number.'
  if (input.companyName.length > 150) return 'Please keep the company name under 150 characters.'
  if (!input.productName.trim()) return 'Please tell us which product you are interested in.'
  if (input.productName.length > 200) return 'Please keep the product name under 200 characters.'
  const quantity = Number(String(input.quantity).replace(/,/g, ''))
  if (!Number.isFinite(quantity) || !Number.isInteger(quantity) || quantity < 1 || quantity > 1_000_000) return 'Please enter the quantity you need as a whole number.'
  if (input.requirements.length > 3000) return 'Please keep the requirements under 3,000 characters.'
  return null
}
