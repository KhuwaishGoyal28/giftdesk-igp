import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { numberToWordsIndian, formatIndianCurrency, sanitizePdfText, getDefaultSellerInfo } from '../src/lib/documents/pdf-common.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { generateQuotationPdf } from '../src/lib/documents/quotation-pdf.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { generateInvoicePdf } from '../src/lib/documents/invoice-pdf.ts'

// --- 1. Amount in Words (Indian Format: Lakh / Crore) ---
assert.equal(
  numberToWordsIndian(125000.50),
  'Rupees One Lakh Twenty Five Thousand and Fifty Paise Only',
  '125000.50 must convert with Lakh and Fifty Paise'
)
assert.equal(numberToWordsIndian(0), 'Rupees Zero Only')
assert.equal(numberToWordsIndian(1), 'Rupees One Only')
assert.equal(numberToWordsIndian(0.50), 'Fifty Paise Only')
assert.equal(numberToWordsIndian(100), 'Rupees One Hundred Only')
assert.equal(numberToWordsIndian(1000), 'Rupees One Thousand Only')
assert.equal(numberToWordsIndian(100000), 'Rupees One Lakh Only')
assert.equal(numberToWordsIndian(10000000), 'Rupees One Crore Only')
assert.equal(
  numberToWordsIndian(12345678.90),
  'Rupees One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight and Ninety Paise Only'
)
assert.equal(numberToWordsIndian(-500), 'Minus Rupees Five Hundred Only')

// Currency formatting
assert.equal(formatIndianCurrency(125000.5), '1,25,000.50')
assert.equal(formatIndianCurrency(0), '0.00')

// Text sanitization (WinAnsi encoding safety)
assert.equal(sanitizePdfText('Total: ₹ 100 — “Quote” • item'), 'Total: INR 100 - "Quote" * item')

// --- 2. Seller block placeholder checks ---
const defaultSeller = getDefaultSellerInfo()
assert.ok(defaultSeller.gstin, 'seller gstin present')
assert.ok(defaultSeller.address, 'seller address present')
assert.ok(defaultSeller.state, 'seller state present')
assert.ok(defaultSeller.bankName, 'seller bankName present')
assert.ok(defaultSeller.accountNumber, 'seller accountNumber present')
assert.ok(defaultSeller.ifsc, 'seller ifsc present')

// Verify // TODO(client) comments are present in pdf-common.ts
const pdfCommonSource = readFileSync(join(new URL('..', import.meta.url).pathname, 'src/lib/documents/pdf-common.ts'), 'utf8')
assert.ok(pdfCommonSource.includes('// TODO(client)'), 'must contain TODO(client) comments for seller placeholders')

// --- 3. Quotation PDF Generation ---
const sampleQuote = {
  quotation: {
    quotation_number: 'QT-2026-0042',
    created_at: '2026-11-03T10:00:00Z',
    valid_until: '2026-12-03',
    subtotal: 100000,
    discount_percent: 5,
    discount_amount: 5000,
    tax_percent: 18,
    tax_amount: 17100,
    total: 112100,
    notes: 'Payment: 50% advance, balance on delivery.\nDelivery within 14 business days.',
  },
  company: {
    name: 'Acme Corp India Pvt Ltd',
    gst_number: '27AABCA1234A1Z1',
    address: '42 Tech Park, Hinjawadi',
    city: 'Pune',
    state: 'Maharashtra',
    country: 'India',
  },
  contact: {
    full_name: 'Rahul Sharma',
    email: 'rahul@acme.example.com',
    phone: '+91 98765 43210',
  },
  items: [
    {
      description: 'Customized Bamboo Desk Organizer Set',
      quantity: 100,
      unit_price: 600,
      discount_percent: 5,
      tax_percent: 18,
      line_total: 67260,
      product: { name: 'Bamboo Organizer', sku: 'BAM-ORG-01', hsn_code: '4421' },
    },
    {
      description: 'Stainless Steel Insulated Tumbler 500ml',
      quantity: 100,
      unit_price: 400,
      discount_percent: 5,
      tax_percent: 18,
      line_total: 44840,
      product: { name: 'Steel Tumbler', sku: 'TUM-500', hsn_code: '7323' },
    },
  ],
}

const quotePdfBytes = await generateQuotationPdf(sampleQuote)
assert.ok(quotePdfBytes instanceof Uint8Array, 'PDF output must be Uint8Array')
assert.ok(quotePdfBytes.length > 1000, 'PDF size should be substantial')
const quoteHeader = String.fromCharCode(...quotePdfBytes.slice(0, 4))
assert.equal(quoteHeader, '%PDF', 'Quotation PDF must start with %PDF magic header')

// --- 4. Invoice PDF Generation (CGST / SGST) ---
const sampleInvoiceCgstSgst = {
  invoice: {
    invoice_number: 'INV-2026-0088',
    invoice_date: '2026-11-03',
    due_date: '2026-11-18',
    amount: 112100,
    status: 'unpaid',
    subtotal: 100000,
    discount: 5000,
    cgst: 8550,
    sgst: 8550,
    notes: 'Invoice against Order ORD-2026-0042.',
  },
  company: {
    name: 'Acme Corp India Pvt Ltd',
    gst_number: '27AABCA1234A1Z1',
    address: '42 Tech Park, Hinjawadi',
    city: 'Pune',
    state: 'Maharashtra',
  },
  order: {
    order_number: 'ORD-2026-0042',
  },
  items: [
    {
      description: 'Customized Bamboo Desk Organizer Set',
      quantity: 100,
      unit_price: 600,
      discount_percent: 5,
      tax_percent: 18,
      line_total: 67260,
      product: { hsn_code: '4421' },
    },
    {
      description: 'Stainless Steel Insulated Tumbler 500ml',
      quantity: 100,
      unit_price: 400,
      discount_percent: 5,
      tax_percent: 18,
      line_total: 44840,
      product: { hsn_code: '7323' },
    },
  ],
}

const invoiceCgstBytes = await generateInvoicePdf(sampleInvoiceCgstSgst)
assert.ok(invoiceCgstBytes instanceof Uint8Array, 'Invoice PDF must be Uint8Array')
assert.equal(String.fromCharCode(...invoiceCgstBytes.slice(0, 4)), '%PDF', 'Invoice PDF (CGST/SGST) must start with %PDF')

// --- 5. Invoice PDF Generation (IGST) ---
const sampleInvoiceIgst = {
  invoice: {
    invoice_number: 'INV-2026-0089',
    invoice_date: '2026-11-03',
    due_date: '2026-11-18',
    amount: 118000,
    status: 'unpaid',
    subtotal: 100000,
    discount: 0,
    igst: 18000,
    notes: 'Interstate supply to Karnataka.',
  },
  company: {
    name: 'Bangalore Innovations Pvt Ltd',
    gst_number: '29AAACB2222B1Z3',
    city: 'Bengaluru',
    state: 'Karnataka',
  },
  order: {
    order_number: 'ORD-2026-0050',
  },
  items: [
    {
      description: 'Smart Fitness Tracker with Logo Printing',
      quantity: 50,
      unit_price: 2000,
      line_total: 118000,
      product: { hsn_code: '8517' },
    },
  ],
}

const invoiceIgstBytes = await generateInvoicePdf(sampleInvoiceIgst)
assert.equal(String.fromCharCode(...invoiceIgstBytes.slice(0, 4)), '%PDF', 'Invoice PDF (IGST) must start with %PDF')

// --- 6. Invoice PDF Generation (Fallback to GST Total) ---
const sampleInvoiceFallback = {
  invoice: {
    invoice_number: 'INV-2026-0090',
    invoice_date: '2026-11-03',
    due_date: '2026-11-18',
    amount: 125000.50,
    status: 'unpaid',
  },
  company: {
    name: 'Delta Gifts Ltd',
  },
  items: [
    {
      description: 'Festive Gift Box',
      quantity: 50,
      unit_price: 2500.01,
      line_total: 125000.50,
    },
  ],
}

const invoiceFallbackBytes = await generateInvoicePdf(sampleInvoiceFallback)
assert.equal(String.fromCharCode(...invoiceFallbackBytes.slice(0, 4)), '%PDF', 'Invoice PDF (fallback) must start with %PDF')

console.log('pdf docs tests: all assertions passed')
