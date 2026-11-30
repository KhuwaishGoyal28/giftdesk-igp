import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import type { PDFFont, PDFPage } from 'pdf-lib'

/**
 * Seller configuration for corporate gifting documents.
 * Never invent client business facts: all business facts are placeholders with // TODO(client).
 */
export type SellerInfo = {
  name: string
  gstin: string
  address: string
  state: string
  bankName: string
  accountNumber: string
  ifsc: string
  branch?: string
}

export function getDefaultSellerInfo(orgSettings?: { organisation_name?: string } | null): SellerInfo {
  return {
    name: orgSettings?.organisation_name || process.env.NEXT_PUBLIC_APP_NAME || 'Robust Gifting',
    // TODO(client): Replace with client registered GSTIN
    gstin: '27AAAAA0000A1Z5',
    // TODO(client): Replace with client registered office address
    address: '101, Corporate Heights, Business District, Andheri East, Mumbai 400069',
    // TODO(client): Replace with client state and state code
    state: 'Maharashtra (State Code: 27)',
    // TODO(client): Replace with client bank name
    bankName: 'HDFC Bank',
    // TODO(client): Replace with client bank account number
    accountNumber: '50200012345678',
    // TODO(client): Replace with client bank IFSC code
    ifsc: 'HDFC0001234',
    // TODO(client): Replace with client bank branch name
    branch: 'Main Branch',
  }
}

export type BuyerInfo = {
  name: string
  gstin?: string | null
  address?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
  contactName?: string | null
  contactEmail?: string | null
  contactPhone?: string | null
}

export type CommonDocumentLine = {
  description: string
  hsn?: string | null
  quantity: number
  rate: number
  discountPercent: number
  taxableAmount: number
  gstPercent: number
  amount: number
}

export type CommonDocumentTotals = {
  subtotal: number
  discountPercent?: number
  discountAmount: number
  taxableAmount: number
  gstPercent?: number
  gstAmount: number
  cgstAmount?: number
  sgstAmount?: number
  igstAmount?: number
  grandTotal: number
}

export type CommonDocumentData = {
  documentType: 'QUOTATION' | 'TAX INVOICE'
  documentNumber: string
  documentDate: string
  dateLabel?: string
  validityOrDueDateLabel: string
  validityOrDueDate: string
  referenceLabel?: string
  referenceValue?: string | null
  seller: SellerInfo
  buyer: BuyerInfo
  lines: CommonDocumentLine[]
  totals: CommonDocumentTotals
  notes?: string | null
  terms?: string[] | string | null
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function convertLessThanOneThousand(n: number): string {
  let res = ''
  if (n >= 100) {
    res += ONES[Math.floor(n / 100)] + ' Hundred'
    n %= 100
    if (n > 0) res += ' '
  }
  if (n >= 20) {
    res += TENS[Math.floor(n / 10)]
    if (n % 10 > 0) res += ' ' + ONES[n % 10]
  } else if (n > 0) {
    res += ONES[n]
  }
  return res.trim()
}

/**
 * Converts numbers to Indian currency words format (Lakh / Crore).
 * e.g. 125000.50 -> "Rupees One Lakh Twenty Five Thousand and Fifty Paise Only"
 */
export function numberToWordsIndian(amount: number): string {
  if (typeof amount !== 'number' || Number.isNaN(amount)) return 'Rupees Zero Only'
  const isNegative = amount < 0
  const totalPaise = Math.round(Math.abs(amount) * 100)
  const rupees = Math.floor(totalPaise / 100)
  const paise = totalPaise % 100

  function intToWords(num: number): string {
    if (num === 0) return ''
    let res = ''
    const crore = Math.floor(num / 10000000)
    num %= 10000000
    const lakh = Math.floor(num / 100000)
    num %= 100000
    const thousand = Math.floor(num / 1000)
    num %= 1000
    const remainder = num

    if (crore > 0) {
      res += intToWords(crore) + ' Crore '
    }
    if (lakh > 0) {
      res += convertLessThanOneThousand(lakh) + ' Lakh '
    }
    if (thousand > 0) {
      res += convertLessThanOneThousand(thousand) + ' Thousand '
    }
    if (remainder > 0) {
      res += convertLessThanOneThousand(remainder) + ' '
    }
    return res.trim()
  }

  const rWords = intToWords(rupees)
  const pWords = paise > 0 ? convertLessThanOneThousand(paise) : ''

  let result = ''
  if (isNegative) result += 'Minus '

  if (rupees > 0 && paise > 0) {
    result += `Rupees ${rWords} and ${pWords} Paise Only`
  } else if (rupees > 0) {
    result += `Rupees ${rWords} Only`
  } else if (paise > 0) {
    result += `${pWords} Paise Only`
  } else {
    result += 'Rupees Zero Only'
  }

  return result
}

export const amountInWordsIndian = numberToWordsIndian

/**
 * Formats a number with Indian currency grouping (e.g. 1,25,000.50).
 */
export function formatIndianCurrency(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) return '0.00'
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}

/**
 * Strips or converts characters that WinAnsi (StandardFonts.Helvetica) cannot encode.
 */
export function sanitizePdfText(text: string | null | undefined): string {
  if (!text) return ''
  return String(text)
    .replace(/₹\s*/g, 'INR ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/[^\x20-\x7E\r\n\t]/g, ' ')
}

/**
 * Wraps text to fit within maxWidth points for the given font and fontSize.
 */
export function wrapText(text: string, maxWidth: number, font: PDFFont, fontSize: number): string[] {
  const safe = sanitizePdfText(text)
  const lines: string[] = []
  const paragraphs = safe.split('\n')
  for (const para of paragraphs) {
    const trimmed = para.trim()
    if (!trimmed) {
      continue
    }
    const words = trimmed.split(/\s+/)
    let currentLine = words[0] || ''
    for (let i = 1; i < words.length; i++) {
      const word = words[i]
      const testLine = `${currentLine} ${word}`
      const width = font.widthOfTextAtSize(testLine, fontSize)
      if (width <= maxWidth) {
        currentLine = testLine
      } else {
        lines.push(currentLine)
        currentLine = word
      }
    }
    if (currentLine) {
      lines.push(currentLine)
    }
  }
  return lines.length > 0 ? lines : ['—']
}

/**
 * Renders an A4 PDF document for Quotation or Tax Invoice using pdf-lib.
 */
export async function renderDocumentPdf(data: CommonDocumentData): Promise<Uint8Array> {
  const doc = await PDFDocument.create()

  const helvetica = await doc.embedFont(StandardFonts.Helvetica)
  const helveticaBold = await doc.embedFont(StandardFonts.HelveticaBold)
  const helveticaOblique = await doc.embedFont(StandardFonts.HelveticaOblique)

  // Colors
  const brandGold = rgb(0.612, 0.478, 0.200) // #9C7A33
  const textDark = rgb(0.12, 0.16, 0.22) // #1F2937
  const textMuted = rgb(0.40, 0.43, 0.48) // #666E7A
  const borderGray = rgb(0.85, 0.87, 0.90) // #D9DEE5
  const tableHeaderBg = rgb(0.96, 0.95, 0.92) // Soft warm gold/beige
  const rowAlternateBg = rgb(0.985, 0.985, 0.99)
  const boxBg = rgb(0.98, 0.985, 0.99)

  const pageWidth = 595.28
  const pageHeight = 841.89
  const marginX = 40
  const contentWidth = pageWidth - marginX * 2 // 515.28 pt

  type ColDef = {
    header: string
    width: number
    align: 'left' | 'center' | 'right'
  }

  const columns: ColDef[] = [
    { header: 'Description', width: 160, align: 'left' },
    { header: 'HSN', width: 45, align: 'center' },
    { header: 'Qty', width: 35, align: 'right' },
    { header: 'Rate', width: 55, align: 'right' },
    { header: 'Disc %', width: 40, align: 'right' },
    { header: 'Taxable', width: 60, align: 'right' },
    { header: 'GST %', width: 45, align: 'right' },
    { header: 'Amount', width: 75.28, align: 'right' },
  ]

  let page = doc.addPage([pageWidth, pageHeight])
  let currentY = pageHeight - marginX

  const drawPageHeader = (isFirstPage: boolean) => {
    // Top Gold Bar
    page.drawRectangle({
      x: marginX,
      y: pageHeight - 20,
      width: contentWidth,
      height: 4,
      color: brandGold,
    })

    if (isFirstPage) {
      let topY = pageHeight - 42

      // Seller Info (Left)
      page.drawText(sanitizePdfText(data.seller.name), {
        x: marginX,
        y: topY,
        size: 14,
        font: helveticaBold,
        color: textDark,
      })
      topY -= 14

      const sellerAddrLines = wrapText(data.seller.address, 260, helvetica, 8)
      for (const line of sellerAddrLines.slice(0, 2)) {
        page.drawText(line, { x: marginX, y: topY, size: 8, font: helvetica, color: textMuted })
        topY -= 10
      }

      page.drawText(sanitizePdfText(data.seller.state), {
        x: marginX,
        y: topY,
        size: 8,
        font: helvetica,
        color: textMuted,
      })
      topY -= 11

      page.drawText(`GSTIN: ${sanitizePdfText(data.seller.gstin)}`, {
        x: marginX,
        y: topY,
        size: 8.5,
        font: helveticaBold,
        color: textDark,
      })

      // Document Info (Right)
      let rightY = pageHeight - 44
      const rightX = marginX + contentWidth

      const title = sanitizePdfText(data.documentType)
      const titleWidth = helveticaBold.widthOfTextAtSize(title, 18)
      page.drawText(title, {
        x: rightX - titleWidth,
        y: rightY,
        size: 18,
        font: helveticaBold,
        color: brandGold,
      })
      rightY -= 18

      const numText = sanitizePdfText(data.documentNumber)
      const numWidth = helveticaBold.widthOfTextAtSize(numText, 11)
      page.drawText(numText, {
        x: rightX - numWidth,
        y: rightY,
        size: 11,
        font: helveticaBold,
        color: textDark,
      })
      rightY -= 14

      const dateLabel = data.dateLabel || 'Date'
      const dateText = `${dateLabel}: ${sanitizePdfText(data.documentDate)}`
      const dateWidth = helvetica.widthOfTextAtSize(dateText, 8.5)
      page.drawText(dateText, {
        x: rightX - dateWidth,
        y: rightY,
        size: 8.5,
        font: helvetica,
        color: textDark,
      })
      rightY -= 12

      const dueText = `${sanitizePdfText(data.validityOrDueDateLabel)}: ${sanitizePdfText(data.validityOrDueDate)}`
      const dueWidth = helveticaBold.widthOfTextAtSize(dueText, 8.5)
      page.drawText(dueText, {
        x: rightX - dueWidth,
        y: rightY,
        size: 8.5,
        font: helveticaBold,
        color: textDark,
      })
      rightY -= 12

      if (data.referenceValue) {
        const refLabel = data.referenceLabel || 'Reference'
        const refText = `${refLabel}: ${sanitizePdfText(data.referenceValue)}`
        const refWidth = helvetica.widthOfTextAtSize(refText, 8.5)
        page.drawText(refText, {
          x: rightX - refWidth,
          y: rightY,
          size: 8.5,
          font: helvetica,
          color: textMuted,
        })
      }

      // Separator Line
      currentY = pageHeight - 110
      page.drawLine({
        start: { x: marginX, y: currentY },
        end: { x: marginX + contentWidth, y: currentY },
        thickness: 0.75,
        color: borderGray,
      })

      // Buyer & Bank Details Boxes
      currentY -= 10
      const boxHeight = 72
      const boxWidth = (contentWidth - 12) / 2

      // Left Box: Buyer
      page.drawRectangle({
        x: marginX,
        y: currentY - boxHeight,
        width: boxWidth,
        height: boxHeight,
        color: boxBg,
        borderColor: borderGray,
        borderWidth: 0.5,
      })

      let buyerY = currentY - 14
      page.drawText('BILL TO / BUYER', {
        x: marginX + 10,
        y: buyerY,
        size: 7.5,
        font: helveticaBold,
        color: brandGold,
      })
      buyerY -= 12

      page.drawText(sanitizePdfText(data.buyer.name), {
        x: marginX + 10,
        y: buyerY,
        size: 9,
        font: helveticaBold,
        color: textDark,
      })
      buyerY -= 11

      const buyerLocation = [data.buyer.address, data.buyer.city, data.buyer.state]
        .filter(Boolean)
        .join(', ')
      const buyerLocationLines = wrapText(buyerLocation || '—', boxWidth - 20, helvetica, 7.5)
      for (const line of buyerLocationLines.slice(0, 1)) {
        page.drawText(line, {
          x: marginX + 10,
          y: buyerY,
          size: 7.5,
          font: helvetica,
          color: textMuted,
        })
        buyerY -= 10
      }

      const buyerGstin = data.buyer.gstin
        ? `GSTIN: ${data.buyer.gstin}`
        : 'GSTIN: Not Provided / Unregistered'
      page.drawText(sanitizePdfText(buyerGstin), {
        x: marginX + 10,
        y: buyerY,
        size: 8,
        font: helveticaBold,
        color: textDark,
      })
      buyerY -= 10

      if (data.buyer.contactName) {
        page.drawText(`Contact: ${sanitizePdfText(data.buyer.contactName)}`, {
          x: marginX + 10,
          y: buyerY,
          size: 7.5,
          font: helvetica,
          color: textMuted,
        })
      }

      // Right Box: Bank Details
      const bankX = marginX + boxWidth + 12
      page.drawRectangle({
        x: bankX,
        y: currentY - boxHeight,
        width: boxWidth,
        height: boxHeight,
        color: boxBg,
        borderColor: borderGray,
        borderWidth: 0.5,
      })

      let bankY = currentY - 14
      page.drawText('BANK DETAILS FOR SETTLEMENT', {
        x: bankX + 10,
        y: bankY,
        size: 7.5,
        font: helveticaBold,
        color: brandGold,
      })
      bankY -= 12

      page.drawText(`Bank: ${sanitizePdfText(data.seller.bankName)}`, {
        x: bankX + 10,
        y: bankY,
        size: 8,
        font: helvetica,
        color: textDark,
      })
      bankY -= 11

      page.drawText(`A/C No: ${sanitizePdfText(data.seller.accountNumber)}`, {
        x: bankX + 10,
        y: bankY,
        size: 8.5,
        font: helveticaBold,
        color: textDark,
      })
      bankY -= 11

      page.drawText(`IFSC: ${sanitizePdfText(data.seller.ifsc)}`, {
        x: bankX + 10,
        y: bankY,
        size: 8.5,
        font: helveticaBold,
        color: textDark,
      })
      bankY -= 10

      if (data.seller.branch) {
        page.drawText(`Branch: ${sanitizePdfText(data.seller.branch)}`, {
          x: bankX + 10,
          y: bankY,
          size: 7.5,
          font: helvetica,
          color: textMuted,
        })
      }

      currentY = currentY - boxHeight - 14
    } else {
      // Continuation page header
      const topY = pageHeight - 38
      page.drawText(
        `${sanitizePdfText(data.documentType)}: ${sanitizePdfText(data.documentNumber)} (Continuation)`,
        {
          x: marginX,
          y: topY,
          size: 10,
          font: helveticaBold,
          color: textDark,
        }
      )
      currentY = topY - 16
    }
  }

  const drawTableHeader = () => {
    const headerHeight = 20
    page.drawRectangle({
      x: marginX,
      y: currentY - headerHeight,
      width: contentWidth,
      height: headerHeight,
      color: tableHeaderBg,
      borderColor: borderGray,
      borderWidth: 0.5,
    })

    let colX = marginX
    for (const col of columns) {
      const headerText = sanitizePdfText(col.header)
      const textWidth = helveticaBold.widthOfTextAtSize(headerText, 7.5)
      let textX = colX + 4
      if (col.align === 'center') {
        textX = colX + (col.width - textWidth) / 2
      } else if (col.align === 'right') {
        textX = colX + col.width - textWidth - 4
      }

      page.drawText(headerText, {
        x: textX,
        y: currentY - 13,
        size: 7.5,
        font: helveticaBold,
        color: textDark,
      })
      colX += col.width
    }

    currentY -= headerHeight
  }

  // Draw Page 1 header & table header
  drawPageHeader(true)
  drawTableHeader()

  // Draw Line Items
  let rowIndex = 0
  for (const line of data.lines) {
    const descLines = wrapText(line.description, columns[0].width - 8, helvetica, 8)
    const rowHeight = Math.max(18, descLines.length * 9.5 + 8)

    // Check for page break
    if (currentY - rowHeight < 170) {
      page = doc.addPage([pageWidth, pageHeight])
      currentY = pageHeight - marginX
      drawPageHeader(false)
      drawTableHeader()
    }

    // Background for alternate row
    if (rowIndex % 2 === 1) {
      page.drawRectangle({
        x: marginX,
        y: currentY - rowHeight,
        width: contentWidth,
        height: rowHeight,
        color: rowAlternateBg,
      })
    }

    // Row bottom separator
    page.drawLine({
      start: { x: marginX, y: currentY - rowHeight },
      end: { x: marginX + contentWidth, y: currentY - rowHeight },
      thickness: 0.5,
      color: borderGray,
    })

    const textBaselineY = currentY - 11

    // 0: Description
    let descY = textBaselineY
    for (const dLine of descLines) {
      page.drawText(dLine, {
        x: marginX + 4,
        y: descY,
        size: 8,
        font: helvetica,
        color: textDark,
      })
      descY -= 9.5
    }

    // 1: HSN
    let colX = marginX + columns[0].width
    const hsnText = sanitizePdfText(line.hsn || '—')
    const hsnWidth = helvetica.widthOfTextAtSize(hsnText, 7.5)
    page.drawText(hsnText, {
      x: colX + (columns[1].width - hsnWidth) / 2,
      y: textBaselineY,
      size: 7.5,
      font: helvetica,
      color: textMuted,
    })
    colX += columns[1].width

    // 2: Qty
    const qtyText = String(line.quantity)
    const qtyWidth = helvetica.widthOfTextAtSize(qtyText, 8)
    page.drawText(qtyText, {
      x: colX + columns[2].width - qtyWidth - 4,
      y: textBaselineY,
      size: 8,
      font: helvetica,
      color: textDark,
    })
    colX += columns[2].width

    // 3: Rate
    const rateText = formatIndianCurrency(line.rate)
    const rateWidth = helvetica.widthOfTextAtSize(rateText, 8)
    page.drawText(rateText, {
      x: colX + columns[3].width - rateWidth - 4,
      y: textBaselineY,
      size: 8,
      font: helvetica,
      color: textDark,
    })
    colX += columns[3].width

    // 4: Disc %
    const discText = line.discountPercent > 0 ? `${line.discountPercent}%` : '0%'
    const discWidth = helvetica.widthOfTextAtSize(discText, 8)
    page.drawText(discText, {
      x: colX + columns[4].width - discWidth - 4,
      y: textBaselineY,
      size: 8,
      font: helvetica,
      color: textMuted,
    })
    colX += columns[4].width

    // 5: Taxable
    const taxableText = formatIndianCurrency(line.taxableAmount)
    const taxableWidth = helvetica.widthOfTextAtSize(taxableText, 8)
    page.drawText(taxableText, {
      x: colX + columns[5].width - taxableWidth - 4,
      y: textBaselineY,
      size: 8,
      font: helvetica,
      color: textDark,
    })
    colX += columns[5].width

    // 6: GST %
    const gstText = `${line.gstPercent || 18}%`
    const gstWidth = helvetica.widthOfTextAtSize(gstText, 8)
    page.drawText(gstText, {
      x: colX + columns[6].width - gstWidth - 4,
      y: textBaselineY,
      size: 8,
      font: helvetica,
      color: textMuted,
    })
    colX += columns[6].width

    // 7: Amount
    const amountText = formatIndianCurrency(line.amount)
    const amountWidth = helveticaBold.widthOfTextAtSize(amountText, 8)
    page.drawText(amountText, {
      x: colX + columns[7].width - amountWidth - 4,
      y: textBaselineY,
      size: 8,
      font: helveticaBold,
      color: textDark,
    })

    currentY -= rowHeight
    rowIndex++
  }

  // Draw Totals and Terms Section
  // Ensure we have enough space for totals block (~140 pt)
  if (currentY < 180) {
    page = doc.addPage([pageWidth, pageHeight])
    currentY = pageHeight - marginX
    drawPageHeader(false)
  }

  currentY -= 14
  const totalsSectionTop = currentY

  // Left Column: Words & Terms
  const leftColWidth = 275
  let wordsY = totalsSectionTop

  page.drawText('AMOUNT CHARGEABLE (IN WORDS):', {
    x: marginX,
    y: wordsY,
    size: 7,
    font: helveticaBold,
    color: textMuted,
  })
  wordsY -= 11

  const words = numberToWordsIndian(data.totals.grandTotal)
  const wordsLines = wrapText(words, leftColWidth, helveticaBold, 8)
  for (const line of wordsLines) {
    page.drawText(line, {
      x: marginX,
      y: wordsY,
      size: 8,
      font: helveticaBold,
      color: brandGold,
    })
    wordsY -= 10
  }

  wordsY -= 10
  page.drawText('TERMS & CONDITIONS:', {
    x: marginX,
    y: wordsY,
    size: 7,
    font: helveticaBold,
    color: textMuted,
  })
  wordsY -= 10

  const termsText =
    data.notes ||
    (Array.isArray(data.terms) ? data.terms.join('\n') : data.terms) ||
    '1. Goods once sold will not be taken back without prior authorization.\n2. Payment due strictly as per agreed payment terms.\n3. Subject to local jurisdiction only.'
  const termsLines = wrapText(termsText, leftColWidth, helvetica, 7)
  for (const tLine of termsLines.slice(0, 5)) {
    page.drawText(tLine, {
      x: marginX,
      y: wordsY,
      size: 7,
      font: helvetica,
      color: textDark,
    })
    wordsY -= 9
  }

  // Right Column: Summary Table
  const totalsBoxWidth = 220
  const totalsBoxX = marginX + contentWidth - totalsBoxWidth
  let totalsY = totalsSectionTop

  type TotalRow = { label: string; value: string; isBold?: boolean; isHighlight?: boolean }
  const totalRows: TotalRow[] = []

  totalRows.push({
    label: 'Subtotal:',
    value: formatIndianCurrency(data.totals.subtotal),
  })

  if (data.totals.discountAmount > 0) {
    const discLabel = data.totals.discountPercent
      ? `Discount (${data.totals.discountPercent}%):`
      : 'Discount:'
    totalRows.push({
      label: discLabel,
      value: `-${formatIndianCurrency(data.totals.discountAmount)}`,
    })
  }

  totalRows.push({
    label: 'Taxable Amount:',
    value: formatIndianCurrency(data.totals.taxableAmount),
  })

  // Tax Breakdown: CGST/SGST, IGST, or GST Total
  if (data.totals.cgstAmount !== undefined && data.totals.sgstAmount !== undefined) {
    totalRows.push({
      label: 'CGST:',
      value: formatIndianCurrency(data.totals.cgstAmount),
    })
    totalRows.push({
      label: 'SGST:',
      value: formatIndianCurrency(data.totals.sgstAmount),
    })
  } else if (data.totals.igstAmount !== undefined) {
    totalRows.push({
      label: 'IGST:',
      value: formatIndianCurrency(data.totals.igstAmount),
    })
  } else {
    const taxLabel = data.totals.gstPercent
      ? `GST / Tax (${data.totals.gstPercent}%):`
      : 'GST / Tax Total:'
    totalRows.push({
      label: taxLabel,
      value: formatIndianCurrency(data.totals.gstAmount),
    })
  }

  totalRows.push({
    label: 'Grand Total (INR):',
    value: formatIndianCurrency(data.totals.grandTotal),
    isBold: true,
    isHighlight: true,
  })

  // Draw Totals Box
  const rowH = 16
  const boxTotalHeight = (totalRows.length - 1) * rowH + 24
  page.drawRectangle({
    x: totalsBoxX,
    y: totalsY - boxTotalHeight + 6,
    width: totalsBoxWidth,
    height: boxTotalHeight,
    color: boxBg,
    borderColor: borderGray,
    borderWidth: 0.5,
  })

  let ty = totalsY
  for (const tr of totalRows) {
    if (tr.isHighlight) {
      page.drawRectangle({
        x: totalsBoxX,
        y: ty - 18,
        width: totalsBoxWidth,
        height: 24,
        color: rgb(0.96, 0.94, 0.90),
        borderColor: brandGold,
        borderWidth: 0.5,
      })

      page.drawText(tr.label, {
        x: totalsBoxX + 8,
        y: ty - 11,
        size: 9.5,
        font: helveticaBold,
        color: textDark,
      })

      const valWidth = helveticaBold.widthOfTextAtSize(tr.value, 10.5)
      page.drawText(tr.value, {
        x: totalsBoxX + totalsBoxWidth - valWidth - 8,
        y: ty - 11,
        size: 10.5,
        font: helveticaBold,
        color: brandGold,
      })
      ty -= 24
    } else {
      const font = tr.isBold ? helveticaBold : helvetica
      page.drawText(tr.label, {
        x: totalsBoxX + 8,
        y: ty,
        size: 8,
        font,
        color: textDark,
      })

      const valWidth = font.widthOfTextAtSize(tr.value, 8)
      page.drawText(tr.value, {
        x: totalsBoxX + totalsBoxWidth - valWidth - 8,
        y: ty,
        size: 8,
        font,
        color: textDark,
      })
      ty -= rowH
    }
  }

  // Draw Footers on all pages
  const totalPages = doc.getPageCount()
  for (let i = 0; i < totalPages; i++) {
    const p = doc.getPage(i)
    p.drawLine({
      start: { x: marginX, y: 32 },
      end: { x: marginX + contentWidth, y: 32 },
      thickness: 0.5,
      color: borderGray,
    })

    p.drawText(`This is a computer-generated document. | ${sanitizePdfText(data.seller.name)}`, {
      x: marginX,
      y: 20,
      size: 7,
      font: helvetica,
      color: textMuted,
    })

    const pageStr = `Page ${i + 1} of ${totalPages}`
    const pageStrWidth = helvetica.widthOfTextAtSize(pageStr, 7)
    p.drawText(pageStr, {
      x: marginX + contentWidth - pageStrWidth,
      y: 20,
      size: 7,
      font: helvetica,
      color: textMuted,
    })
  }

  return await doc.save()
}
