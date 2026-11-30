'use client'

import { useState, useTransition } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Plus, X } from 'lucide-react'
import { MAX_SIZES, MAX_SIZE_LENGTH, SIZE_PRESETS, cleanSizes } from '@/lib/products/sizes'
import { saveProductSizes } from '@/app/crm/products/variant-actions'

/**
 * Size list editor. Add sizes one at a time (or a preset), edit a size in place, remove it, change the order.
 * - In the new-product form (no productId) the sizes go with the form as hidden `sizes` fields.
 * - On the product page (productId given) a "Save sizes" button stores them straight away.
 * Leave the list empty for products without sizes: the customer then sees no size selector.
 */
export function SizesField({ productId, initial = [] }: { productId?: string; initial?: string[] }) {
  const [sizes, setSizes] = useState<string[]>(cleanSizes(initial))
  const [saved, setSaved] = useState<string[]>(cleanSizes(initial))
  const [draft, setDraft] = useState('')
  const [pending, startTransition] = useTransition()
  const dirty = productId ? sizes.join('\n') !== saved.join('\n') : false

  const add = (values: string[]) => {
    const next = cleanSizes([...sizes, ...values])
    if (next.length === sizes.length) toast.error(values.length > 1 ? 'Those sizes are already added' : 'That size is already added')
    setSizes(next)
  }
  const addDraft = () => {
    if (!draft.trim()) return
    add(cleanSizes(draft))
    setDraft('')
  }
  const move = (i: number, by: -1 | 1) => {
    const j = i + by
    if (j < 0 || j >= sizes.length) return
    const next = [...sizes]
    ;[next[i], next[j]] = [next[j], next[i]]
    setSizes(next)
  }
  const rename = (i: number, value: string) => {
    const clean = value.replace(/\s+/g, ' ').trim().slice(0, MAX_SIZE_LENGTH)
    if (!clean) return setSizes(sizes.filter((_, k) => k !== i))
    if (sizes.some((s, k) => k !== i && s.toLowerCase() === clean.toLowerCase())) {
      toast.error('That size is already in the list')
      return
    }
    setSizes(sizes.map((s, k) => (k === i ? clean : s)))
  }
  const save = () => {
    if (!productId) return
    const data = new FormData()
    data.set('product_id', productId)
    sizes.forEach((s) => data.append('sizes', s))
    startTransition(async () => {
      const result = await saveProductSizes(data)
      if (result?.error) toast.error(result.error)
      else {
        setSaved(sizes)
        toast.success(sizes.length ? 'Sizes saved' : 'Sizes removed: no size choice on the product page')
      }
    })
  }

  return (
    <div className="space-y-3">
      {!productId ? sizes.map((s) => <input key={s} type="hidden" name="sizes" value={s} />) : null}

      {sizes.length === 0 ? (
        <p className="text-[11px] text-gray-500">No sizes. Customers will not see a size choice. Add sizes only if this product comes in sizes.</p>
      ) : (
        <ul className="flex flex-wrap gap-2" aria-label="Sizes">
          {sizes.map((size, i) => (
            <li key={`${size}-${i}`} className="flex items-center gap-0.5 rounded-lg border border-gray-200 bg-gray-50 py-0.5 pl-1 pr-0.5">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || pending} aria-label={`Move ${size} earlier`} className="rounded p-1 text-gray-500 hover:bg-gray-200 disabled:opacity-30">
                <ArrowLeft size={11} />
              </button>
              <input
                defaultValue={size}
                aria-label={`Size ${i + 1}`}
                maxLength={MAX_SIZE_LENGTH}
                onBlur={(e) => e.target.value.trim() !== size && rename(i, e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), (e.target as HTMLInputElement).blur())}
                className="w-14 rounded border border-transparent bg-white px-1.5 py-1 text-center text-xs font-semibold text-gray-800 focus:border-gray-200 focus:ring-1 focus:ring-[#9C7A33]"
              />
              <button type="button" onClick={() => move(i, 1)} disabled={i === sizes.length - 1 || pending} aria-label={`Move ${size} later`} className="rounded p-1 text-gray-500 hover:bg-gray-200 disabled:opacity-30">
                <ArrowRight size={11} />
              </button>
              <button type="button" onClick={() => setSizes(sizes.filter((_, k) => k !== i))} disabled={pending} aria-label={`Remove size ${size}`} className="rounded p-1 text-red-600 hover:bg-red-50">
                <X size={12} />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addDraft())}
          placeholder="Add a size, e.g. M or 42"
          aria-label="New size"
          disabled={pending || sizes.length >= MAX_SIZES}
          className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#9C7A33]"
        />
        <button type="button" onClick={addDraft} disabled={pending || !draft.trim()} className="inline-flex items-center gap-1 rounded-lg bg-[#9C7A33] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C6224] disabled:opacity-50">
          <Plus size={12} /> Add size
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
        <span>Quick add:</span>
        {SIZE_PRESETS.map((p) => (
          <button key={p.label} type="button" onClick={() => add(p.sizes)} disabled={pending} className="rounded-full border border-gray-200 px-2.5 py-1 font-semibold text-gray-700 hover:border-[#9C7A33] hover:text-[#7C6224]">
            {p.label} ({p.sizes[0]}–{p.sizes[p.sizes.length - 1]})
          </button>
        ))}
        {sizes.length ? (
          <button type="button" onClick={() => setSizes([])} disabled={pending} className="ml-auto font-semibold text-red-600 hover:text-red-800">
            Clear all
          </button>
        ) : null}
      </div>

      {productId ? (
        <div className="flex items-center gap-3 border-t border-gray-100 pt-3">
          <button type="button" onClick={save} disabled={pending || !dirty} className="rounded-lg bg-[#9C7A33] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#7C6224] disabled:opacity-50">
            {pending ? 'Saving…' : 'Save sizes'}
          </button>
          {dirty ? <span className="text-[11px] text-amber-700">Unsaved changes</span> : <span className="text-[11px] text-gray-400">Saved</span>}
        </div>
      ) : null}
    </div>
  )
}
