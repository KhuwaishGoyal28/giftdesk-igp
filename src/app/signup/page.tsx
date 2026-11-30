import { SignupForm } from './signup-form'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Create an account',
  description: "Create a Robust Gifting account to save gifts, track orders and, with a work email, see your company's prices.",
  robots: { index: false },
}

export const dynamic = 'force-dynamic'

export default function SignupPage() {
  return <SignupForm />
}
