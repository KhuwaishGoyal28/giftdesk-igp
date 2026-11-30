import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { updateOrgSettings, updateStorefrontContent } from './actions'
import { normaliseStorefrontContent } from '@/lib/site/storefront-content'
import { asFormAction } from '@/lib/form-action'
import { getActiveProviderName } from '@/lib/payments'
import { isWhatsAppConfigured } from '@/lib/notifications'
import { DEFAULT_SHIPPING_SLABS, shippingSlabsFrom } from '@/lib/checkout/delivery'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'admin') {
    return (
      <div>
        <div className="bg-red-50 border border-red-200 text-red-800 p-4 rounded-lg">
          <h2 className="font-bold mb-1">Access Denied</h2>
          <p className="text-sm">You must be an administrator to view this page.</p>
        </div>
      </div>
    )
  }

  const { data: settings } = await supabase.from('org_settings').select('*').limit(1).maybeSingle()
  const slabs = shippingSlabsFrom(settings)
  const rawTrust = (settings?.storefront_content || {}) as { deliveryLine?: unknown }
  const trust = normaliseStorefrontContent(rawTrust)
  const paymentProvider = getActiveProviderName()
  const whatsappReady = isWhatsAppConfigured()
  const emailReady = Boolean(process.env.RESEND_API_KEY && process.env.RESEND_FROM_EMAIL)

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold text-[var(--color-primary)] mb-6">Organization Settings</h1>
      <form action={asFormAction(updateOrgSettings)} className="bg-white p-6 rounded-lg border space-y-4 text-sm">
        <label className="block">
          <span className="text-gray-500 text-xs">Organisation name</span>
          <input name="organisation_name" defaultValue={settings?.organisation_name || 'Robust Gifting'} className="w-full border rounded-lg px-3 py-2 mt-1" />
        </label>
        <label className="block">
          <span className="text-gray-500 text-xs">Default tax percent</span>
          <input name="default_tax_percent" type="number" step="0.01" defaultValue={settings?.default_tax_percent || 18} className="w-full border rounded-lg px-3 py-2 mt-1" />
        </label>
        <label className="block">
          <span className="text-gray-500 text-xs">Currency</span>
          <input name="currency" defaultValue={settings?.currency || 'INR'} className="w-full border rounded-lg px-3 py-2 mt-1" />
        </label>
        <div className="border-t pt-4">
          <p className="text-xs font-semibold text-gray-900">Online store delivery</p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-gray-500 text-xs">Delivery charge per order (₹)</span>
              <input name="delivery_charge" type="number" min={0} step="0.01" defaultValue={settings?.delivery_charge ?? 0} className="w-full border rounded-lg px-3 py-2 mt-1" />
            </label>
            <label className="block">
              <span className="text-gray-500 text-xs">Free delivery above (₹, optional)</span>
              <input name="free_delivery_above" type="number" min={0} step="0.01" defaultValue={settings?.free_delivery_above ?? ''} placeholder="Leave blank for no threshold" className="w-full border rounded-lg px-3 py-2 mt-1" />
            </label>
          </div>
          {settings && 'shipping_slabs' in settings ? (
            <div className="mt-4">
              <p className="text-xs font-semibold text-gray-900">Standard shipping by number of items</p>
              <p className="mt-0.5 text-[11px] text-gray-500">
                Replaces the flat delivery charge above. Clear all three charges to go back to the flat charge. Prices include GST.
              </p>
              <div className="mt-2 grid grid-cols-[auto_1fr_1fr] items-center gap-2 text-xs">
                <span className="text-gray-500">Slab 1</span>
                <label className="block">
                  <span className="text-gray-500">Up to (items)</span>
                  <input name="slab_max_1" type="number" min={1} step={1} defaultValue={slabs[0]?.max_units ?? DEFAULT_SHIPPING_SLABS[0].max_units ?? ''} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </label>
                <label className="block">
                  <span className="text-gray-500">Charge (₹)</span>
                  <input name="slab_charge_1" type="number" min={0} step="0.01" defaultValue={slabs[0]?.charge ?? ''} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </label>
                <span className="text-gray-500">Slab 2</span>
                <label className="block">
                  <span className="text-gray-500">Up to (items)</span>
                  <input name="slab_max_2" type="number" min={2} step={1} defaultValue={slabs[1]?.max_units ?? DEFAULT_SHIPPING_SLABS[1].max_units ?? ''} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </label>
                <label className="block">
                  <span className="text-gray-500">Charge (₹)</span>
                  <input name="slab_charge_2" type="number" min={0} step="0.01" defaultValue={slabs[1]?.charge ?? ''} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </label>
                <span className="text-gray-500">Above</span>
                <span className="text-gray-500">More items than slab 2</span>
                <label className="block">
                  <span className="text-gray-500">Charge (₹)</span>
                  <input name="slab_charge_3" type="number" min={0} step="0.01" defaultValue={slabs[2]?.charge ?? ''} className="w-full border rounded-lg px-3 py-2 mt-1" />
                </label>
              </div>
            </div>
          ) : (
            <p className="mt-3 text-xs text-amber-800">Standard shipping slabs are available after migration 20261106 is applied.</p>
          )}
        </div>
        <div className="border-t pt-4">
          <p className="text-xs font-semibold text-gray-900">Staff notification email</p>
          {settings && 'staff_notification_email' in settings ? (
            <label className="block mt-2">
              <span className="text-gray-500 text-xs">Internal alerts (new requirements, samples, orders, quotation outcomes) are emailed here</span>
              <input name="staff_notification_email" type="email" defaultValue={settings.staff_notification_email ?? ''} placeholder="Leave blank to send no staff email" className="w-full border rounded-lg px-3 py-2 mt-1" />
            </label>
          ) : (
            <p className="mt-1 text-xs text-amber-800">Available after the latest database migration is applied. Until then no staff email is sent.</p>
          )}
        </div>
        <button className="px-4 py-2 bg-[#9C7A33] text-white rounded-lg font-medium text-sm">Save settings</button>
      </form>

      <div className="mt-6 rounded-lg border bg-white p-6 text-sm">
        <h2 className="text-sm font-bold text-gray-900">Storefront copy: trust section, delivery line and footer contacts</h2>
        <p className="mt-1 text-xs text-gray-500">
          Shown on the home pages, product pages and site footer. Empty fields are hidden on the site; the trust section stays hidden until something is filled in.
        </p>
        {settings && 'storefront_content' in settings ? (
          <form action={asFormAction(updateStorefrontContent)} className="mt-4 space-y-5">
            <fieldset>
              <legend className="text-xs font-semibold text-gray-900">Trust section (home pages)</legend>
              <p className="mt-0.5 text-[11px] text-gray-500">Client logos, three big numbers and three testimonials. Use only real clients and quotes you have permission to show.</p>
              <p className="mt-3 text-[11px] font-semibold text-gray-700">Big numbers</p>
              <div className="mt-1 grid gap-2 sm:grid-cols-3">
                {trust.stats.map((st, i) => (
                  <div key={i} className="space-y-1">
                    <input name={`stat_value_${i}`} defaultValue={st.value} placeholder="Number, e.g. 500+" aria-label={`Number ${i + 1}`} className="w-full border rounded-lg px-3 py-2" />
                    <input name={`stat_label_${i}`} defaultValue={st.label} placeholder="Label, e.g. companies served" aria-label={`Number ${i + 1} label`} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] font-semibold text-gray-700">Testimonials</p>
              <div className="mt-1 space-y-3">
                {trust.testimonials.map((t, i) => (
                  <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-3">
                    <textarea name={`t_quote_${i}`} defaultValue={t.quote} rows={2} maxLength={400} placeholder={`Quote ${i + 1}`} aria-label={`Testimonial ${i + 1} quote`} className="w-full border rounded-lg px-3 py-2 sm:col-span-3" />
                    <input name={`t_name_${i}`} defaultValue={t.name} placeholder="Name" aria-label={`Testimonial ${i + 1} name`} className="w-full border rounded-lg px-3 py-2" />
                    <input name={`t_role_${i}`} defaultValue={t.role} placeholder="Role" aria-label={`Testimonial ${i + 1} role`} className="w-full border rounded-lg px-3 py-2" />
                    <input name={`t_company_${i}`} defaultValue={t.company} placeholder="Company" aria-label={`Testimonial ${i + 1} company`} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11px] font-semibold text-gray-700">Client logos</p>
              <p className="text-[11px] text-gray-500">Image path like /clients/name.png (file in public/clients) or a public Supabase Storage URL.</p>
              <div className="mt-1 grid gap-2 sm:grid-cols-2">
                {trust.logos.map((l, i) => (
                  <div key={i} className="grid grid-cols-[1fr_1.4fr] gap-2">
                    <input name={`logo_name_${i}`} defaultValue={l.name} placeholder={`Client ${i + 1} name`} aria-label={`Logo ${i + 1} client name`} className="w-full border rounded-lg px-3 py-2" />
                    <input name={`logo_src_${i}`} defaultValue={l.src} placeholder="/clients/…png" aria-label={`Logo ${i + 1} image`} className="w-full border rounded-lg px-3 py-2" />
                  </div>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-xs font-semibold text-gray-900">Footer contacts and social links</legend>
              <p className="mt-0.5 text-[11px] text-gray-500">Empty fields are left out of the footer. Social links must start with https://.</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {([
                  ['phone', 'Phone', '+91 …'],
                  ['email', 'Email', 'hello@…'],
                  ['whatsapp', 'WhatsApp number (with country code)', '91…'],
                  ['address', 'Address (one line)', ''],
                  ['instagram', 'Instagram URL', 'https://instagram.com/…'],
                  ['linkedin', 'LinkedIn URL', 'https://linkedin.com/company/…'],
                  ['facebook', 'Facebook URL', 'https://facebook.com/…'],
                ] as const).map(([key, label, ph]) => (
                  <label key={key} className={key === 'address' ? 'block sm:col-span-2' : 'block'}>
                    <span className="text-gray-500 text-xs">{label}</span>
                    <input name={`contact_${key}`} defaultValue={trust.contacts[key]} placeholder={ph} className="w-full border rounded-lg px-3 py-2 mt-1" />
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="text-xs font-semibold text-gray-900">Delivery line on product pages</span>
              <input name="delivery_line" defaultValue={typeof rawTrust.deliveryLine === 'string' ? rawTrust.deliveryLine : ''} placeholder="e.g. Usually delivered in 4–7 days across India" className="w-full border rounded-lg px-3 py-2 mt-1" />
            </label>
            <button className="px-4 py-2 bg-[#9C7A33] text-white rounded-lg font-medium text-sm">Save storefront copy</button>
          </form>
        ) : (
          <p className="mt-3 text-xs text-amber-800">Editable after migration 20261125_storefront_content.sql is applied. Until then those fields stay hidden on the site.</p>
        )}
      </div>

      <div className="mt-6 flex items-center justify-between gap-4 rounded-lg border bg-white p-6">
        <div>
          <h2 className="text-sm font-bold text-gray-900">Promo codes</h2>
          <p className="mt-1 text-xs text-gray-500">Discount codes for the online store, entered by customers on the last checkout step.</p>
        </div>
        <Link href="/crm/settings/promo-codes" className="shrink-0 rounded-lg border px-3 py-2 text-xs font-semibold text-[#9C7A33] hover:bg-gray-50">
          Manage promo codes
        </Link>
      </div>

      <div className="mt-6 rounded-lg border bg-white p-6">
        <h2 className="text-sm font-bold text-gray-900">Integrations</h2>
        <p className="mt-1 text-xs text-gray-500">Credentials are set as server environment variables and are never shown here.</p>
        <ul className="mt-4 space-y-3 text-xs">
          <li className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold text-gray-900">Payments (PayU)</p>
              <p className="text-gray-500">
                {paymentProvider === 'payu'
                  ? `Live gateway active (${process.env.PAYU_ENVIRONMENT === 'production' ? 'production' : 'test'} mode).`
                  : 'Demo payment mode. Set PAYMENT_PROVIDER=payu, PAYU_KEY, PAYU_SALT and PAYU_ENVIRONMENT to go live.'}
              </p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${paymentProvider === 'payu' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'}`}>
              {paymentProvider === 'payu' ? 'Connected' : 'Demo'}
            </span>
          </li>
          <li className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold text-gray-900">WhatsApp notifications</p>
              <p className="text-gray-500">
                {whatsappReady
                  ? 'Order, payment and sample messages are being sent.'
                  : 'Messages are generated and logged but not sent. Set WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID to start sending.'}
              </p>
              <Link href="/crm/notifications" className="mt-1 inline-block font-semibold text-[#9C7A33] hover:underline">View notification log →</Link>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${whatsappReady ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'}`}>
              {whatsappReady ? 'Connected' : 'Not connected'}
            </span>
          </li>
          <li className="flex items-start justify-between gap-4">
            <div>
              <p className="font-semibold text-gray-900">Email (Resend)</p>
              <p className="text-gray-500">{emailReady ? 'Transactional email is configured.' : 'Set RESEND_API_KEY and RESEND_FROM_EMAIL.'}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${emailReady ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'}`}>
              {emailReady ? 'Connected' : 'Not connected'}
            </span>
          </li>
        </ul>
      </div>

      <div className="mt-6 rounded-lg border bg-white p-6">
        <h2 className="text-sm font-bold text-gray-900">Role permissions</h2>
        <p className="mt-1 text-xs text-gray-500">
          Control which roles can manage suppliers, procurement and other granular internal permissions.
        </p>
        <Link href="/crm/settings/permissions" className="mt-3 inline-block text-xs font-semibold text-[#9C7A33] hover:underline">
          Manage role permissions →
        </Link>
      </div>
    </div>
  )
}
