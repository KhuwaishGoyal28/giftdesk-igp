import { BUSINESS } from '@/lib/site/business-info'

/**
 * Policy pages (needed by payment gateways such as PayU). DRAFT TEXT written for the site: it describes the flows the
 * platform actually has (online checkout with GST-inclusive prices, shipping slabs, courier tracking, quotations for
 * bulk/branded orders). The business must review it before going live. Time windows are settings, not facts:
 * change them with the NEXT_PUBLIC_POLICY_* environment variables (see .env.example).
 */
const setting = (key: string, fallback: string) => (process.env[key] || '').trim() || fallback

export const POLICY_TERMS = {
  /** Hours after delivery within which damage or a wrong item must be reported. */
  damageReportHours: setting('NEXT_PUBLIC_POLICY_DAMAGE_REPORT_HOURS', '48'),
  /** Working days to process an approved refund after it is approved. */
  refundDays: setting('NEXT_PUBLIC_POLICY_REFUND_DAYS', '7'),
  lastUpdated: setting('NEXT_PUBLIC_POLICY_LAST_UPDATED', '20 November 2026'),
}

export type PolicySection = { heading: string; body: string[] }
export type Policy = { slug: string; title: string; description: string; sections: PolicySection[] }

const contactLine = () =>
  [
    BUSINESS.email ? `email ${BUSINESS.email}` : null,
    BUSINESS.phone ? `call ${BUSINESS.phone}` : null,
    'or use the Request a quote form on this website',
  ]
    .filter(Boolean)
    .join(', ')

export function getPolicies(): Policy[] {
  const name = BUSINESS.legalName
  return [
    {
      slug: 'privacy',
      title: 'Privacy policy',
      description: `How ${name} collects, uses and protects your information.`,
      sections: [
        { heading: 'What we collect', body: ['When you place an order, request a quote, create an account or contact us, we collect the details you give us: your name, email, phone number, company name, delivery and billing addresses, GSTIN (if provided) and the products and quantities you are interested in.', 'When you browse, your cart and wishlist are kept in your own browser. We use cookies that are needed for signing in and for remembering whether you are shopping for personal or corporate gifts.'] },
        { heading: 'How we use it', body: ['To process and deliver your orders, prepare quotations, issue GST invoices, send order and tracking updates, and respond to your enquiries.', 'We do not sell your personal information.'] },
        { heading: 'Payments', body: ['Online payments are handled by our payment partner on their secure pages. We do not see or store your card, UPI or net-banking details.'] },
        { heading: 'Who we share it with', body: ['Only with the partners needed to fulfil your order: our payment partner, courier companies (name, address and phone for delivery) and suppliers or printers working on your order.'] },
        { heading: 'Your choices', body: [`You can ask us to correct or delete your information at any time: ${contactLine()}. We keep invoices and order records for as long as the law requires.`] },
      ],
    },
    {
      slug: 'terms',
      title: 'Terms of use',
      description: `Terms for using the ${name} website and placing orders.`,
      sections: [
        { heading: 'Using this website', body: [`This website is operated by ${name}. By using it or placing an order you agree to these terms.`] },
        { heading: 'Products and prices', body: ['Product photos are for illustration; colours and finishes can vary slightly. Prices for the online store are shown per piece and include GST. Corporate prices are shown to signed-in company accounts and are confirmed in the quotation.', 'We may correct errors in prices or descriptions. If an error affects an order you have placed, we will contact you before processing it.'] },
        { heading: 'Orders', body: ['An online order is confirmed once payment succeeds and you receive an order confirmation. Bulk, branded and corporate orders are confirmed when you accept the quotation, and their timelines and terms are the ones stated in that quotation.'] },
        { heading: 'Branding and personalisation', body: ['For branded or personalised items you confirm that you have the right to use any logo, name or artwork you send us. Production starts only after you approve the mockup.'] },
        { heading: 'Contact', body: [`Questions about these terms: ${contactLine()}.`] },
      ],
    },
    {
      slug: 'refund',
      title: 'Refund & cancellation policy',
      description: `When and how ${name} cancels orders and issues refunds.`,
      sections: [
        { heading: 'Cancelling an order', body: ['You can cancel an online order before it is dispatched; we refund the full amount paid. Once an order has been dispatched it can no longer be cancelled.', 'Branded or personalised items cannot be cancelled once you have approved the mockup and production has started.'] },
        { heading: 'Damaged, defective or wrong items', body: [`Please tell us within ${POLICY_TERMS.damageReportHours} hours of delivery, with photos of the item and the packaging. We will replace the item or refund it.`] },
        { heading: 'Returns', body: ['Because gifts are packed to order, we do not accept returns of items that arrive in good condition, unless the product page says otherwise. Personalised and branded items cannot be returned.'] },
        { heading: 'How refunds are paid', body: [`Approved refunds are made to the original payment method within ${POLICY_TERMS.refundDays} working days. Your bank may take a few more days to show it.`] },
        { heading: 'Corporate and bulk orders', body: ['For orders placed through a quotation, cancellation and refund terms are the ones agreed in that quotation.'] },
        { heading: 'Contact', body: [`To cancel or report a problem: ${contactLine()}. Please include your order number.`] },
      ],
    },
    {
      slug: 'shipping',
      title: 'Shipping & delivery policy',
      description: `How ${name} ships orders across India.`,
      sections: [
        { heading: 'Where we deliver', body: ['We deliver across India using courier partners. Every shipment gets a tracking link, and you can follow your order on the Track your order page.'] },
        { heading: 'Shipping charges (online store)', body: ['Shipping is calculated on the number of items in your order and shown in your cart and again at checkout before you pay. The current rates are listed below.'] },
        { heading: 'Dispatch and delivery times', body: ['Online orders are dispatched after payment is confirmed; the expected timeline is shown at checkout and in your order confirmation. Delivery time depends on the destination and the courier.', 'Bulk, branded and corporate orders follow the delivery date agreed in the quotation, which allows for mockup approval, production and quality checks.'] },
        { heading: 'Address and delivery issues', body: ['Please check the delivery address and phone number carefully. If a delivery fails because of an incorrect address or the recipient being unavailable, re-delivery may be charged.'] },
        { heading: 'Contact', body: [`For delivery questions: ${contactLine()}. Please include your order number.`] },
      ],
    },
  ]
}

export function getPolicy(slug: string): Policy | null {
  return getPolicies().find((p) => p.slug === slug) || null
}
