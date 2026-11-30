import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { calculateLineGstSplit, summarizeInvoiceGst, isInterstateSupply, getFinancialYear, formatInvoiceNumber, round2 } from '../src/lib/invoices/gst.ts'

// --- 1. Intra-state vs Inter-state supply determination
assert.equal(isInterstateSupply('Karnataka', 'Karnataka'), false, 'same state is intra-state')
assert.equal(isInterstateSupply(' Karnataka ', 'karnataka'), false, 'case-insensitive and trimmed')
assert.equal(isInterstateSupply('Karnataka', 'Maharashtra'), true, 'different states are inter-state')
assert.equal(isInterstateSupply('Delhi', 'Haryana'), true)
assert.equal(isInterstateSupply(null, 'Karnataka'), false, 'missing seller defaults to intra-state')
assert.equal(isInterstateSupply('Karnataka', null), false, 'missing buyer defaults to intra-state')

// --- 2. Intra-state GST calculations: CGST + SGST halves
{
  const split = calculateLineGstSplit(1000, 18, 'Karnataka', 'Karnataka')
  assert.equal(split.isInterstate, false)
  assert.equal(split.taxable, 1000)
  assert.equal(split.gstPercent, 18)
  assert.equal(split.cgst, 90) // 9%
  assert.equal(split.sgst, 90) // 9%
  assert.equal(split.igst, 0)
  assert.equal(split.totalGst, 180)
  assert.equal(split.total, 1180)
}

// --- 3. Inter-state GST calculations: full IGST
{
  const split = calculateLineGstSplit(1000, 18, 'Karnataka', 'Tamil Nadu')
  assert.equal(split.isInterstate, true)
  assert.equal(split.taxable, 1000)
  assert.equal(split.gstPercent, 18)
  assert.equal(split.cgst, 0)
  assert.equal(split.sgst, 0)
  assert.equal(split.igst, 180) // 18%
  assert.equal(split.totalGst, 180)
  assert.equal(split.total, 1180)
}

// --- 4. Mixed GST slabs in an invoice (Intra-state)
{
  const lines = [
    { taxable: 500, gstPercent: 5 },   // 5%: cgst 12.50, sgst 12.50, total 525.00
    { taxable: 1000, gstPercent: 12 }, // 12%: cgst 60.00, sgst 60.00, total 1120.00
    { taxable: 2000, gstPercent: 18 }, // 18%: cgst 180.00, sgst 180.00, total 2360.00
    { taxable: 3000, gstPercent: 28 }, // 28%: cgst 420.00, sgst 420.00, total 3840.00
  ]
  const summary = summarizeInvoiceGst(lines, 'Karnataka', 'Karnataka')

  assert.equal(summary.isInterstate, false)
  assert.equal(summary.taxableAmount, 6500)
  assert.equal(summary.cgstAmount, 672.5) // 12.50 + 60 + 180 + 420 = 672.50
  assert.equal(summary.sgstAmount, 672.5) // 12.50 + 60 + 180 + 420 = 672.50
  assert.equal(summary.igstAmount, 0)
  assert.equal(summary.totalGst, 1345)
  assert.equal(summary.totalAmount, 7845)
  assert.equal(round2(summary.taxableAmount + summary.totalGst), summary.totalAmount)
}

// --- 5. Mixed GST slabs in an invoice (Inter-state)
{
  const lines = [
    { taxable: 500, gstPercent: 5 },   // igst 25.00
    { taxable: 1000, gstPercent: 12 }, // igst 120.00
    { taxable: 2000, gstPercent: 18 }, // igst 360.00
    { taxable: 3000, gstPercent: 28 }, // igst 840.00
  ]
  const summary = summarizeInvoiceGst(lines, 'Karnataka', 'Telangana')

  assert.equal(summary.isInterstate, true)
  assert.equal(summary.taxableAmount, 6500)
  assert.equal(summary.cgstAmount, 0)
  assert.equal(summary.sgstAmount, 0)
  assert.equal(summary.igstAmount, 1345)
  assert.equal(summary.totalGst, 1345)
  assert.equal(summary.totalAmount, 7845)
  assert.equal(round2(summary.taxableAmount + summary.totalGst), summary.totalAmount)
}

// --- 6. Rounding: precision on split rates and odd cents
{
  // 33.33 @ 5% GST intra-state:
  // cgst = round(33.33 * 2.5%) = round(0.83325) = 0.83
  // sgst = round(33.33 * 2.5%) = round(0.83325) = 0.83
  const oddSplit = calculateLineGstSplit(33.33, 5, 'Karnataka', 'Karnataka')
  assert.equal(oddSplit.cgst, 0.83)
  assert.equal(oddSplit.sgst, 0.83)
  assert.equal(oddSplit.totalGst, 1.66)
  assert.equal(oddSplit.total, 34.99)
}

// --- 7. Financial Year boundary (31 Mar vs 1 Apr) in Indian timezone (Asia/Kolkata)
{
  // String format tests
  assert.equal(getFinancialYear('2026-03-31'), '2025-26', '31 March is last day of previous FY')
  assert.equal(getFinancialYear('2026-04-01'), '2026-27', '1 April is first day of new FY')
  assert.equal(getFinancialYear('2027-03-31'), '2026-27', '31 March 2027 is still 2026-27')
  assert.equal(getFinancialYear('2027-04-01'), '2027-28', '1 April 2027 is 2027-28')

  // Exact timestamp boundary with UTC offset (+05:30)
  // 2026-03-31 18:29:59 UTC = 2026-03-31 23:59:59 in Kolkata -> FY 2025-26
  const justBeforeMidnight = new Date('2026-03-31T18:29:59Z')
  assert.equal(getFinancialYear(justBeforeMidnight), '2025-26', '23:59:59 Kolkata time is still 2025-26')

  // 2026-03-31 18:30:00 UTC = 2026-04-01 00:00:00 in Kolkata -> FY 2026-27
  const exactlyMidnight = new Date('2026-03-31T18:30:00Z')
  assert.equal(getFinancialYear(exactlyMidnight), '2026-27', '00:00:00 Kolkata time on April 1 starts 2026-27')

  // Mid-year dates
  assert.equal(getFinancialYear('2026-11-03'), '2026-27')
  assert.equal(getFinancialYear('2027-01-15'), '2026-27')
}

// --- 8. Invoice Number Formatting
{
  assert.equal(formatInvoiceNumber('2026-27', 1), 'INV/2026-27/0001')
  assert.equal(formatInvoiceNumber('2026-27', 42), 'INV/2026-27/0042')
  assert.equal(formatInvoiceNumber('2026-27', 9999), 'INV/2026-27/9999')
  assert.equal(formatInvoiceNumber('2027-28', 1), 'INV/2027-28/0001')
}

console.log('invoice gst tests: all assertions passed')
