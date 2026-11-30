import { ForgotPasswordForm } from './forgot-password-form'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Reset your password',
  description: "Get a link to reset your Robust Gifting password.",
  robots: { index: false },
}

export const dynamic = 'force-dynamic'

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />
}
