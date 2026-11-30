'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ImagePlus, Plus, Star, Trash2, X } from 'lucide-react'

type Photo = { id: string; file: File; url: string }
type Row = { key: string; colour: string; photos: Photo[] }

const ACCEPT = 'image/png,image/jpeg,image/webp'
const MAX_BYTES = 5 * 1024 * 1024
let counter = 0
const nextKey = (prefix = 'v') => `${prefix}${Date.now()}${++counter}`

/**
 * Colour variants for the "Add product" form. Each colour has its own photos: add several (front, back, side,
 * close-up…), preview them, remove one, change the order and pick the colour's primary photo (shown first and used as
 * the colour's thumbnail). One colour can be the default (the colour the product page opens on).
 *
 * Posted with the form as parallel arrays `variant_key` / `variant_colour`, `variant_default` (the default row's key)
 * and one file input per colour, `variant_photos_<key>`, whose files are kept in the order shown with the primary
 * photo first, so createProduct stores them in that order with the first as the colour's primary.
 */
export function VariantsField() {
  const [rows, setRows] = useState<Row[]>([])
  const [defaultKey, setDefaultKey] = useState<string | null>(null)
  const [error, setError] = useState('')

  // Free preview URLs when photos are removed or the form unmounts.
  const urls = useRef(new Set<string>())
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const update = (key: string, fn: (row: Row) => Row) => setRows((prev) => prev.map((r) => (r.key === key ? fn(r) : r)))
  const addPhotos = (key: string, files: FileList | null) => {
    if (!files?.length) return
    const ok: Photo[] = []
    let rejected = 0
    for (const file of Array.from(files)) {
      if (!ACCEPT.split(',').includes(file.type) || file.size > MAX_BYTES) {
        rejected++
        continue
      }
      const url = URL.createObjectURL(file)
      urls.current.add(url)
      ok.push({ id: nextKey('p'), file, url })
    }
    setError(rejected ? `${rejected} file${rejected > 1 ? 's were' : ' was'} skipped: use JPG, PNG or WebP under 5 MB.` : '')
    update(key, (r) => ({ ...r, photos: [...r.photos, ...ok] }))
  }
  const removePhoto = (key: string, id: string) =>
    update(key, (r) => {
      const photo = r.photos.find((p) => p.id === id)
      if (photo) {
        URL.revokeObjectURL(photo.url)
        urls.current.delete(photo.url)
      }
      return { ...r, photos: r.photos.filter((p) => p.id !== id) }
    })
  const movePhoto = (key: string, index: number, by: -1 | 1) =>
    update(key, (r) => {
      const j = index + by
      if (j < 0 || j >= r.photos.length) return r
      const photos = [...r.photos]
      ;[photos[index], photos[j]] = [photos[j], photos[index]]
      return { ...r, photos }
    })
  const makePrimary = (key: string, index: number) =>
    update(key, (r) => ({ ...r, photos: [r.photos[index], ...r.photos.filter((_, i) => i !== index)] }))
  const removeRow = (key: string) => {
    rows.find((r) => r.key === key)?.photos.forEach((p) => URL.revokeObjectURL(p.url))
    setRows((prev) => prev.filter((r) => r.key !== key))
    if (defaultKey === key) setDefaultKey(null)
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] text-gray-500">
          Only if this product comes in more than one colour. Each colour keeps the same product and SKU and gets its own photos;
          the first photo of a colour is its primary photo.
        </p>
        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, { key: nextKey(), colour: '', photos: [] }])}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#9C7A33] px-2.5 py-1.5 text-[11px] font-semibold text-[#9C7A33] hover:bg-[#9C7A33] hover:text-white"
        >
          <Plus size={12} /> Add colour
        </button>
      </div>
      {error ? <p className="text-[11px] text-red-700">{error}</p> : null}
      {defaultKey ? <input type="hidden" name="variant_default" value={defaultKey} /> : null}

      {rows.map((row, i) => (
        <div key={row.key} className="space-y-3 rounded-xl border border-gray-200 p-3">
          <input type="hidden" name="variant_key" value={row.key} />
          <div className="flex flex-wrap items-center gap-2">
            <input
              name="variant_colour"
              required
              aria-label={`Colour ${i + 1} name`}
              placeholder={`Colour ${i + 1}, e.g. Black`}
              value={row.colour}
              onChange={(e) => update(row.key, (r) => ({ ...r, colour: e.target.value }))}
              className="min-w-0 flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:ring-1 focus:ring-[#9C7A33] focus:outline-none"
            />
            {rows.length > 1 ? (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-700">
                <input type="radio" name="variant_default_choice" checked={defaultKey === row.key} onChange={() => setDefaultKey(row.key)} />
                Default colour
              </label>
            ) : null}
            <button type="button" onClick={() => removeRow(row.key)} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50">
              <Trash2 size={12} /> Remove colour
            </button>
          </div>

          <PhotoFiles name={`variant_photos_${row.key}`} photos={row.photos} />
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {row.photos.map((photo, index) => (
              <figure key={photo.id} className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                <div className="relative aspect-square bg-gray-50">
                  {/* eslint-disable-next-line @next/next/no-img-element -- local preview of a file not uploaded yet */}
                  <img src={photo.url} alt={`${row.colour || `Colour ${i + 1}`} photo ${index + 1}`} className="h-full w-full object-cover" />
                  <span className="absolute right-1 top-1 rounded-full bg-black/55 px-1.5 py-0.5 text-[9px] font-bold text-white">{index + 1}</span>
                  {index === 0 ? <span className="absolute left-1 top-1 rounded-full bg-[#9C7A33] px-1.5 py-0.5 text-[9px] font-bold text-white">Primary</span> : null}
                </div>
                <div className="flex items-center justify-center gap-0.5 border-t border-gray-200 bg-gray-50 py-1">
                  <button type="button" onClick={() => movePhoto(row.key, index, -1)} disabled={index === 0} aria-label="Move earlier" className="rounded p-1.5 text-gray-700 hover:bg-gray-200 disabled:opacity-30"><ArrowLeft size={12} /></button>
                  {index > 0 ? (
                    <button type="button" onClick={() => makePrimary(row.key, index)} aria-label="Make primary for this colour" title="Make primary for this colour" className="rounded p-1.5 text-gray-700 hover:bg-gray-200"><Star size={12} /></button>
                  ) : null}
                  <button type="button" onClick={() => removePhoto(row.key, photo.id)} aria-label="Remove photo" className="rounded p-1.5 text-red-600 hover:bg-red-50"><X size={12} /></button>
                  <button type="button" onClick={() => movePhoto(row.key, index, 1)} disabled={index === row.photos.length - 1} aria-label="Move later" className="rounded p-1.5 text-gray-700 hover:bg-gray-200 disabled:opacity-30"><ArrowRight size={12} /></button>
                </div>
              </figure>
            ))}
            <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-gray-300 text-[11px] font-semibold text-gray-500 hover:border-[#9C7A33] hover:text-[#7C6224]">
              <ImagePlus size={18} />
              Add photos
              <input type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => (addPhotos(row.key, e.target.files), (e.target.value = ''))} />
            </label>
          </div>
        </div>
      ))}
    </div>
  )
}

/** A hidden file input whose files mirror `photos` in order, so the form posts exactly what is shown. */
function PhotoFiles({ name, photos }: { name: string; photos: Photo[] }) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!ref.current) return
    const dt = new DataTransfer()
    photos.forEach((p) => dt.items.add(p.file))
    ref.current.files = dt.files
  }, [photos])
  return <input ref={ref} type="file" name={name} multiple className="hidden" tabIndex={-1} aria-hidden="true" />
}
