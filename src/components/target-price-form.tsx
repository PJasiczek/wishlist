import { useId, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { errorMessage } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatPriceInput, normalizePriceInput, parseMoneyInput } from '@/lib/money'

// The price worth an alert. An empty field removes the target.
export function TargetPriceForm({ productId, targetPln, lowestPln }: { productId: Id<'products'>; targetPln?: number; lowestPln?: number }) {
  const id = useId()
  const setTarget = useMutation(api.products.setTarget)
  const [value, setValue] = useState(targetPln === undefined ? '' : formatPriceInput(targetPln))
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  return <form className="mt-5" onSubmit={async (event) => {
    event.preventDefault()
    setStatus('')
    const target = parseMoneyInput(value, 'PLN')?.amount
    if (value.trim() && target === undefined) return setError('Enter the price as a number, for example 5999 or 5 999,00.')
    setError('')
    try {
      await setTarget({ productId, targetPln: target })
      setStatus(target === undefined
        ? 'Target price removed.'
        : lowestPln !== undefined && lowestPln <= target ? 'Saved. The price is already at or below your target.' : 'Target price saved.')
    } catch (error) { setError(errorMessage(error)) }
  }}>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium">Target price in PLN · optional</label>
    <div className="flex gap-2">
      <Input id={id} inputMode="decimal" autoComplete="off" value={value} onChange={(event) => setValue(event.target.value)}
        onBlur={() => setValue(normalizePriceInput(value))} aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`} className="h-11 max-w-40 tabular-nums" />
      <Button type="submit" variant="outline">Save target</Button>
    </div>
    <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">We'll alert you when the lowest price reaches it.</p>
    {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
    <p role="status" className="mt-1 text-sm empty:hidden">{status}</p>
  </form>
}
