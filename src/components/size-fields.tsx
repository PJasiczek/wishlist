import { useId, useState } from 'react'
import { CLOTHING_SIZES, sizeKind } from '../../convex/lib/sizes'
import type { ProductSize } from '../../convex/lib/sizes'
import { Input } from '@/components/ui/input'

// Bind a draft to its category type, including category renames received live.
export function useSizeDraft(categoryName?: string, initial?: ProductSize) {
  const kind = sizeKind(categoryName)
  const [draft, setDraft] = useState({ kind: initial?.kind, value: initial ? String(initial.value) : '' })
  const value = draft.kind === kind ? draft.value : ''
  return { value, onChange: (value: string) => setDraft({ kind, value }) }
}

export function SizeFields({ categoryName, value, onChange, disabled, errorId }: {
  categoryName?: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  errorId?: string
}) {
  const id = useId()
  const kind = sizeKind(categoryName)
  if (!kind) return null
  if (kind === 'shoes') return <div className="grid gap-2">
    <label htmlFor={id} className="text-sm font-medium">Shoe size · EU · optional</label>
    <Input id={id} type="number" inputMode="decimal" min={20} max={50} step={0.5} value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled} aria-describedby={`${id}-hint${errorId ? ` ${errorId}` : ''}`} aria-invalid={!!errorId} className="h-11" />
    <p id={`${id}-hint`} className="text-sm text-muted-foreground">20 to 50, in half sizes. Leave blank if unspecified.</p>
  </div>
  return <fieldset disabled={disabled} aria-describedby={errorId} className="min-w-0">
    <legend className="mb-2 text-sm font-medium">Clothing size · optional</legend>
    <div className="flex flex-wrap gap-2">
      {['', ...CLOTHING_SIZES].map((size) => <label key={size} className="relative cursor-pointer">
        <input type="radio" name={id} value={size} checked={value === size} onChange={() => onChange(size)} className="peer sr-only" />
        <span className="flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl border border-input bg-card px-3 text-sm peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:cursor-default peer-disabled:opacity-50">
          {value === size && <span aria-hidden="true">✓</span>}{size || 'Not specified'}
        </span>
      </label>)}
    </div>
  </fieldset>
}
