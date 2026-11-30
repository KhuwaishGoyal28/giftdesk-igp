'use client';

import React, { useState } from 'react';
import { media } from '@/lib/placeholder-media';
import { MediaImage } from '@/components/ui/media-image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from './actions';
import { Mail, Loader2 } from 'lucide-react';
import { PasswordField } from '@/components/auth/password-field';
import { BrandName } from '@/components/brand/brand-name';
import { rememberThisTab, forgetRememberedTab } from '@/lib/auth/remember-client';
import { getTabId } from '@/lib/supabase/client';
import { TAB_QUERY } from '@/lib/auth/tab';
import { useHydrated } from '@/lib/use-hydrated'

function isNextRedirect(err: unknown) {
  const digest =
    typeof err === 'object' && err && 'digest' in err
      ? String((err as { digest?: unknown }).digest)
      : ''
  return digest.startsWith('NEXT_REDIRECT')
}

export function LoginForm({
  next = '',
  resetSuccess = false,
  confirmedSuccess = false,
  linkError = '',
  corporate = false,
}: {
  next?: string;
  resetSuccess?: boolean;
  confirmedSuccess?: boolean;
  linkError?: string;
  /** Arrived from Corporate Gifts: explain why sign-in is needed and offer work-email sign-up. */
  corporate?: boolean;
}) {
  const router = useRouter();
  const hydrated = useHydrated()
  const [error, setError] = useState<string | null>(linkError || null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  const authenticate = async (loginEmail: string, loginPassword: string) => {
    if (!loginEmail.trim() || !loginPassword) {
      setError('Email and password are required');
      return;
    }
    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.set('email', loginEmail);
    formData.set('password', loginPassword);
    formData.set('remember', rememberMe ? '1' : '0');
    // Sent explicitly rather than relying on the server sniffing a header or
    // URL query param for it — see the comment on createClient() for why.
    formData.set('tabId', getTabId());
    if (next) formData.set('next', next);
    try {
      const res = await signIn(formData);
      if (res?.error) {
        setError(res.error);
        setLoading(false);
        return;
      }
      if (res?.redirectTo) {
        if (rememberMe) rememberThisTab();
        else forgetRememberedTab();
        // Carry this tab's own id explicitly on the destination URL. A plain
        // router.push() doesn't reliably run through the patched
        // history.pushState (Next's router can call the native one directly),
        // so the very next request can arrive with no tab id in the header or
        // URL — the proxy then falls back to the remembered-tab cookie, which
        // can point at a stale id from an earlier session in this browser and
        // miss the session cookie signIn() just wrote under this tab's real id.
        const dest = new URL(res.redirectTo, window.location.origin);
        dest.searchParams.set(TAB_QUERY, getTabId());
        router.push(`${dest.pathname}${dest.search}`);
        router.refresh();
        return;
      }
      setLoading(false);
    } catch (err) {
      if (isNextRedirect(err)) throw err;
      console.error(err);
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    await authenticate(email, password);
  };

  return (
    <div className="store-skin grid min-h-[100dvh] lg:grid-cols-[1.05fr_1fr]">
      {/* Brand panel (desktop) */}
      <div className="relative hidden overflow-hidden bg-[#16152B] lg:block">
        <MediaImage entry={media('corporate', 'logo-branding')} alt="" fill priority sizes="50vw" className="object-cover object-left opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#16152B]/10 via-[#16152B]/55 to-[#16152B]/95" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <Link href="/home" className="flex items-center gap-3">
            <MediaImage entry={media('site', 'logo')} alt="" className="h-12 w-12 rounded-full" />
            <span className="font-serif text-[22px]">Robust Gifting</span>
          </Link>
          <div className="max-w-md self-end">
            <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-[#DDBA74]">Your account</p>
            <p className="mt-2 font-serif text-[40px] leading-[1.1]">Gifting, from brief to doorstep.</p>
            <p className="mt-3 text-[15px] leading-relaxed text-white/70">
              Company prices, quotations, orders, invoices and tracking, all in one place.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-center bg-[#FBF7F0] px-4 py-10 sm:px-6 lg:px-14">
      <div className="space-y-2 text-center sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/home" aria-label="Robust Gifting home" className="mx-auto inline-flex items-center gap-2.5 lg:hidden">
          <MediaImage entry={media('site', 'logo')} alt="" className="h-11 w-11 rounded-full" />
        </Link>
        <h1 className="font-serif text-[32px] leading-tight text-[#16152B]">{corporate ? 'Sign in for corporate prices' : 'Welcome back'}</h1>
        <p className="text-[14px] text-[#6A6676]">Sign in to your <BrandName /> account.</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="rounded-[24px] border border-[#E8DECE] bg-white px-6 py-8 shadow-[0_24px_50px_-30px_rgba(22,21,43,0.35)] sm:px-9">
          {corporate ? (
            <div className="mb-6 rounded-2xl bg-[#F3EADB] p-4 text-center">
              <p className="text-sm font-semibold text-[#16152B]">Corporate gifting</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#6A6676]">
                The corporate catalogue is available to authorised company users. Sign in with your work email to see your
                company&apos;s products and prices.
              </p>
            </div>
          ) : (
            <span className="sr-only">Sign in</span>
          )}
          <form method="post" onSubmit={handleSubmit} className="space-y-5">
            {next ? <input type="hidden" name="next" value={next} /> : null}
            {resetSuccess && !error && (
              <div className="p-3 bg-green-50 text-green-800 text-xs rounded-xl border border-green-200">
                Password updated successfully. Please sign in with your new password.
              </div>
            )}
            {confirmedSuccess && !error && (
              <div className="p-3 bg-green-50 text-green-800 text-xs rounded-xl border border-green-200">
                Email confirmed. Please sign in below.
              </div>
            )}
            {error && (
              <div className="p-3 bg-red-50 text-red-700 text-xs rounded-xl border border-red-200">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-[12px] font-medium text-[#6A6676]">
                Email address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Mail className="h-4 w-4 text-gray-400" />
                </div>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                  className="block w-full rounded-xl border border-[#E8DECE] bg-white py-3 pl-10 pr-3 text-base text-[#16152B] placeholder-gray-400 transition-colors focus:border-[#B4873A] focus:outline-none focus:ring-2 focus:ring-[#F4E7CC] sm:text-sm"
                  placeholder="Enter your email"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="block text-[12px] font-medium text-[#6A6676]">Password</span>
                <Link href="/forgot-password" className="text-[11px] font-semibold text-[#B4873A] hover:underline">
                  Forgot password?
                </Link>
              </div>
              <PasswordField value={password} onChange={setPassword} />
            </div>

            <label className="flex items-center gap-2 text-xs text-[#4A5568]">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-[#CBD5E1] text-[#B4873A] focus:ring-[#B4873A]"
              />
              Keep me signed in on this device
            </label>

            <button
              type="submit"
              disabled={loading || !hydrated}
              className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#16152B] px-4 text-[14px] font-medium text-white transition-all hover:bg-[#24233F] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
            </button>
          </form>

          <p className="text-xs text-center text-[#4A5568] mt-5">
            Need an account?{' '}
            <Link href={corporate ? '/signup?corporate=1' : '/signup'} className="font-semibold text-[#B4873A] hover:underline">
              {corporate ? 'Sign up with your work email' : 'Sign up'}
            </Link>
          </p>
          {corporate ? (
            <p className="text-xs text-center text-[#4A5568] mt-2">
              Company not onboarded yet?{' '}
              <Link href="/request-quote" className="font-semibold text-[#B4873A] hover:underline">
                Request access
              </Link>
              {' · '}
              <Link href="/personalized" className="font-semibold text-[#B4873A] hover:underline">
                Shop Personalized Gifts
              </Link>
            </p>
          ) : null}
        </div>
      </div>
      </div>
    </div>
  );
}
