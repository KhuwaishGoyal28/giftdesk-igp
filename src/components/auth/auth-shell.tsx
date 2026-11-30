import type { ReactNode } from 'react'
import Image from 'next/image'
import Link from 'next/link'

/** Frame for sign-up, forgot-password and reset-password: the storefront look, without any internal (CRM) wording. */
export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: ReactNode
  subtitle?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="store-skin flex min-h-screen flex-col justify-center bg-[#FBF7F0] px-4 py-12 sm:px-6 lg:px-8">
      <div className="text-center sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/home" className="inline-flex flex-col items-center gap-2">
          <Image src="/logo.png" alt="Robust Gifting logo" width={112} height={112} className="h-14 w-14 rounded-full" />
          <span className="font-serif text-[24px] text-[#16152B]">Robust Gifting</span>
        </Link>
        <h1 className="mt-4 font-serif text-[28px] leading-tight text-[#16152B]">{title}</h1>
        {subtitle ? <p className="mt-2 text-[14px] text-[#6A6676]">{subtitle}</p> : null}
      </div>
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-lg">
        <div className="rounded-[24px] border border-[#E8DECE] bg-white px-6 py-8 shadow-[0_24px_50px_-30px_rgba(22,21,43,0.35)] sm:px-10">{children}</div>
      </div>
    </div>
  )
}
