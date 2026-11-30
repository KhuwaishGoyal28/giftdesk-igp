'use client'

import Link from 'next/link'
import { useState } from 'react'

type Option = { label: string; value: string }

/**
 * "Not sure what to gift?" quiz: two quick questions (occasion, budget), then a link into the
 * live catalogue filtered by the answers. Nothing is stored; it only builds the link.
 */
export function GiftQuiz({ occasions, budgets, catalogue }: { occasions: (Option & { href: string })[]; budgets: Option[]; catalogue: string }) {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0)
  const [occasion, setOccasion] = useState<(Option & { href: string }) | null>(null)
  const [budget, setBudget] = useState<Option | null>(null)

  const resultHref = budget ? `${catalogue}?budget=${encodeURIComponent(budget.value)}` : occasion?.href || catalogue

  if (step === 0) {
    return (
      <div>
        <h2 className="font-serif text-[1.75rem] leading-snug text-[#14141F]">
          “Not sure what to gift?
          <br />
          Answer a few questions and find the perfect match!”
        </h2>
        <p className="mt-4 text-[15px] leading-relaxed text-[#14141F]/80">
          Let us guide you to the perfect gift! Answer a few quick questions, and we will show a selection matched to your recipient and occasion.
        </p>
        <button type="button" onClick={() => setStep(1)} className="mt-6 rounded-lg bg-[#B08A4E] px-7 py-3 font-serif text-base text-white hover:bg-[#8E6B36]">
          Start a Quiz
        </button>
      </div>
    )
  }

  const nav = (
    <div className="mt-6 flex items-center gap-3">
      <button type="button" aria-label="Previous question" onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2) : 0))} className="h-10 w-10 rounded-lg border-[1.6px] border-[#B08A4E] bg-white text-lg text-[#B08A4E]">‹</button>
      <button
        type="button"
        aria-label="Next question"
        disabled={(step === 1 && !occasion) || (step === 2 && !budget) || step === 3}
        onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 2 | 3) : 3))}
        className="h-10 w-10 rounded-lg border-[1.6px] border-[#B08A4E] bg-white text-lg text-[#B08A4E] disabled:opacity-40"
      >
        ›
      </button>
      <button type="button" onClick={() => setStep(0)} className="ml-auto rounded-lg bg-[#B08A4E] px-5 py-2 text-sm text-white">Back</button>
    </div>
  )

  if (step === 1 || step === 2) {
    const options = step === 1 ? occasions : budgets
    const chosen = step === 1 ? occasion?.value : budget?.value
    return (
      <div>
        <p className="text-[12px] uppercase tracking-[0.2em] text-[#B08A4E]">Question {step} of 2</p>
        <h2 className="mt-2 font-serif text-2xl text-[#14141F]">{step === 1 ? 'What is the occasion?' : 'What is your budget per gift?'}</h2>
        <div className="mt-5 grid grid-cols-2 gap-3">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => {
                if (step === 1) setOccasion(o as Option & { href: string })
                else setBudget(o)
                setStep((step + 1) as 2 | 3)
              }}
              className={`rounded-lg border px-4 py-3 text-left font-serif text-[15px] transition-colors ${chosen === o.value ? 'border-[#14141F] bg-[#14141F] text-white' : 'border-[#E6DCCD] bg-white text-[#14141F] hover:border-[#B08A4E]'}`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {nav}
      </div>
    )
  }

  return (
    <div>
      <p className="text-[12px] uppercase tracking-[0.2em] text-[#B08A4E]">Your match</p>
      <h2 className="mt-2 font-serif text-2xl text-[#14141F]">
        {occasion?.label}
        {budget ? `, ${budget.label}` : ''}
      </h2>
      <p className="mt-3 text-[15px] text-[#14141F]/80">We have picked gifts from the live catalogue that fit your answers.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={resultHref} className="rounded-lg bg-[#B08A4E] px-6 py-3 font-serif text-base text-white hover:bg-[#8E6B36]">See my gifts</Link>
        {occasion ? <Link href={occasion.href} className="rounded-lg border-[1.6px] border-[#B08A4E] px-6 py-3 font-serif text-base text-[#B08A4E]">All {occasion.label}</Link> : null}
      </div>
      {nav}
    </div>
  )
}
