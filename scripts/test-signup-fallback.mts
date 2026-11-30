// Corporate sign-up with and without a working email service, and the guard that keeps unproven addresses away from a
// company's prices. Runs with the in-memory fake database: no real account, email or network call is made.
import assert from 'node:assert/strict'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { FakeDb, install, profile, signIn, call, isError, isSuccess, form } from './stubs/harness.mts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { createAdminClient } from './stubs/next-stubs.mts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { signUp } from '../src/app/login/actions.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { linkClientCompanyByDomain } from '../src/lib/auth/corporate-access.ts'
// @ts-expect-error -- run directly by node (type stripping), which needs the .ts extension
import { createPortalClient } from '../src/app/crm/companies/actions.ts'

type Row = Record<string, unknown>
const COMPANY = '40000000-0000-4000-8000-000000000001'
const realFetch = globalThis.fetch
let emailCalls = 0

function world() {
  const db = new FakeDb()
  install(db)
  db.seed('companies', [{ id: COMPANY, name: 'Acme Corp', company_type: 'corporate', allowed_email_domains: ['acme.example'] }])
  return db
}
const signupForm = (email = 'priya@acme.example') =>
  form({ full_name: 'TEST Priya', email, phone: '', company_name: 'Acme', password: 'Str0ng!pass-123', confirm_password: 'Str0ng!pass-123' })
const authUser = (db: InstanceType<typeof FakeDb>, email: string) => db.rows('auth_users').find((u: Row) => u.email === email) as Row | undefined

function useEmail(mode: 'off' | 'fails' | 'works') {
  emailCalls = 0
  if (mode === 'off') {
    delete process.env.RESEND_API_KEY
    delete process.env.RESEND_FROM_EMAIL
  } else {
    process.env.RESEND_API_KEY = 'test-key'
    process.env.RESEND_FROM_EMAIL = 'Robust <hello@example.test>'
  }
  globalThis.fetch = (async (url: string | URL) => {
    if (String(url).includes('resend.com')) {
      emailCalls++
      return new Response(mode === 'works' ? '{"id":"x"}' : '{"error":"bad"}', { status: mode === 'works' ? 200 : 500 })
    }
    throw new Error(`unexpected network call in test: ${String(url)}`)
  }) as typeof fetch
}

// 1. No email service: the account is created, confirmed, flagged unverified and signed in. Nothing is deleted.
{
  const db = world()
  signIn(db, null)
  useEmail('off')
  const result = await call(() => signUp(signupForm()))
  assert.deepEqual(result, { redirectTo: '/portal/catalogue' }, `signup must succeed and open the portal, got ${JSON.stringify(result)}`)
  const user = authUser(db, 'priya@acme.example')
  assert.ok(user, 'the account exists')
  assert.equal(user!.email_confirm, true, 'the account can sign in')
  assert.equal((user!.app_metadata as Row).email_unverified, true, 'the address is marked as never proven')
  assert.ok(!db.writes.includes('auth:deleteUser'), 'the account is not rolled back')
  assert.equal(db.user?.email, 'priya@acme.example', 'the person is signed in')
  assert.equal(emailCalls, 0, 'no email is attempted')
}

// 2. Email service configured but the send fails: same fallback instead of the old "could not send" error.
{
  const db = world()
  signIn(db, null)
  useEmail('fails')
  const result = await call(() => signUp(signupForm()))
  assert.deepEqual(result, { redirectTo: '/portal/catalogue' }, `a failed send must not block signup, got ${JSON.stringify(result)}`)
  const user = authUser(db, 'priya@acme.example')!
  assert.equal(user.email_confirm, true)
  assert.equal((user.app_metadata as Row).email_unverified, true)
  assert.ok(!db.writes.includes('auth:deleteUser'))
  assert.equal(emailCalls, 1, 'the confirmation email was tried once')
}

// 3. Email works: the normal confirm-by-email flow, nothing flagged, not signed in yet.
{
  const db = world()
  signIn(db, null)
  useEmail('works')
  const result = (await call(() => signUp(signupForm()))) as Row
  assert.ok(typeof result.message === 'string' && /check your email/i.test(result.message as string), `asks the person to confirm by email, got ${JSON.stringify(result)}`)
  const user = authUser(db, 'priya@acme.example')!
  assert.equal(user.email_confirm, false, 'stays unconfirmed until the link is clicked')
  assert.notEqual((user.app_metadata as Row).email_unverified, true)
  assert.equal(db.user, null, 'not signed in before confirming')
}

// 4. The same email twice: a clear message, no second account.
{
  const db = world()
  signIn(db, null)
  install(db, { headers: { 'x-forwarded-for': '203.0.113.44', host: 'localhost:3000' } }) // own IP: the limiter counts per caller
  useEmail('off')
  await call(() => signUp(signupForm('dup@acme.example')))
  signIn(db, null)
  const again = await call(() => signUp(signupForm('dup@acme.example')))
  assert.ok(isError(again) && /already exists/i.test(again.error), `duplicate email gets a clear error, got ${JSON.stringify(again)}`)
  assert.equal(db.rows('auth_users').length, 1)
}

// 5. Domain linking: a flagged (unproven) address is never linked, even though its domain matches a company.
{
  const db = world()
  const admin = createAdminClient() as Parameters<typeof linkClientCompanyByDomain>[0]
  const flaggedId = profile(db, 'client_user', { email: 'priya@acme.example' })
  const flagged = await linkClientCompanyByDomain(admin, { id: flaggedId, email: 'priya@acme.example', email_confirmed_at: '2026-11-27', app_metadata: { email_unverified: true } })
  assert.equal(flagged, null, 'an unproven address must not open the company')
  assert.equal((db.rows('profiles').find((p: Row) => p.id === flaggedId) as Row).company_id, null)

  const provenId = profile(db, 'client_user', { email: 'rahul@acme.example' })
  const proven = await linkClientCompanyByDomain(admin, { id: provenId, email: 'rahul@acme.example', email_confirmed_at: '2026-11-27', app_metadata: {} })
  assert.equal(proven, COMPANY, 'an email confirmed by link is still linked automatically')
}

// 6. Staff link a self-signed-up person from the company page; someone already at a company is still refused.
{
  const db = world()
  useEmail('off')
  const selfSignup = profile(db, 'client_user', { email: 'neha@acme.example', company_id: null })
  signIn(db, profile(db, 'admin'))
  const linked = (await call(() => createPortalClient(form({ company_id: COMPANY, email: 'neha@acme.example', full_name: 'Neha', role: 'client_user', generate_password: '1' })))) as Row
  assert.ok(isSuccess(linked) && linked.linkedExisting === true, `links the existing account, got ${JSON.stringify(linked)}`)
  assert.equal((db.rows('profiles').find((p: Row) => p.id === selfSignup) as Row).company_id, COMPANY)
  assert.ok(!db.writes.includes('auth:createUser'), 'no second login is created')

  profile(db, 'client_user', { email: 'old@acme.example', company_id: '40000000-0000-4000-8000-000000000099' })
  const taken = await call(() => createPortalClient(form({ company_id: COMPANY, email: 'old@acme.example', full_name: 'Old', role: 'client_user', generate_password: '1' })))
  assert.ok(isError(taken) && /already exists/i.test(taken.error), 'a person already at another company is not moved')
}

globalThis.fetch = realFetch
console.log('signup fallback tests: all assertions passed')
