import { useEffect, useId, useRef, useState } from 'react'
import { useAction, useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { errorMessage } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toPageUrl } from '@/lib/links'
import { MANUAL_REASONS } from '@/lib/price-updates'

// Swaps a dead link for a working one and tries to read the price from it right away.
export function ReplaceLinkForm({ offerId, name, onDone, onCancel }: {
  offerId: Id<'offers'>; name: string; onDone: (message: string) => void; onCancel: () => void
}) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const replaceUrl = useMutation(api.offers.replaceUrl)
  const tryAutomatic = useAction(api.prices.tryAutomatic)
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { inputRef.current?.focus() }, [])

  return <form className="mt-3 grid max-w-xl gap-2" onSubmit={async (event) => {
    event.preventDefault()
    if (busy) return
    const url = toPageUrl(link)
    if (!url) return setError('Paste a link to a product page.')
    setBusy(true)
    setError('')
    try {
      await replaceUrl({ offerId, url })
      const kind = await tryAutomatic({ offerId })
      onDone(`Link replaced for ${name}. ${kind === 'full' ? 'Its price is up to date.' : `${MANUAL_REASONS[kind]}. Update the price yourself.`}`)
    } catch (error) {
      setError(errorMessage(error))
      setBusy(false)
    }
  }}>
    <label htmlFor={id} className="text-sm font-medium">New link for {name}</label>
    <Input id={id} ref={inputRef} value={link} onChange={(event) => setLink(event.target.value)} autoComplete="off" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} className="h-11" />
    {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="submit" disabled={busy}>{busy ? 'Reading the shop page…' : 'Save link'}</Button>
      <Button type="button" variant="ghost" onClick={onCancel}>Cancel</Button>
    </div>
  </form>
}
