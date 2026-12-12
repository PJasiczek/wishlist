import { useId, useRef, useState } from 'react'
import { useAction, useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { api } from '../../convex/_generated/api'
import { perfumeUrl, volumeFromUrl } from '../../convex/lib/perfumes'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { formatPriceInput, normalizePriceInput, parseMoneyInput } from '@/lib/money'

type Draft = { url: string; name: string; brand?: string; volume: string; imageUrl?: string; price: string; readPrice?: number }

export function AddPerfumeForm() {
  const id = useId()
  const read = useAction(api.pages.readPerfume)
  const save = useMutation(api.products.savePerfume)
  const [url, setUrl] = useState('')
  const [draft, setDraft] = useState<Draft>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)

  async function preview() {
    let canonical: string
    try { canonical = perfumeUrl(url) } catch { setStatus('Paste an HTTPS product link from perfumehub.pl.'); return }
    setBusy(true)
    setStatus('Reading the PerfumeHub page…')
    try {
      const { reading } = await read({ url: canonical })
      const product = reading.kind === 'blocked' ? { name: reading.suggestedName } : reading.product
      const price = reading.kind === 'full' && reading.price.currency === 'PLN' ? reading.price.amount : undefined
      setDraft({ url: canonical, name: product.name, brand: product.brand, imageUrl: product.imageUrl?.startsWith('https://') ? product.imageUrl : undefined, volume: volumeFromUrl(canonical), price: price === undefined ? '' : formatPriceInput(price), readPrice: price })
      setStatus(price === undefined ? 'We couldn’t read the price. Enter the details manually; you can leave the price blank.' : 'Check the name, size and price before adding.')
      requestAnimationFrame(() => nameRef.current?.focus())
    } catch (error) {
      setStatus(error instanceof ConvexError ? String(error.data) : 'Couldn’t read the page. Try again.')
    } finally { setBusy(false) }
  }

  async function confirm() {
    if (!draft) return
    const price = parseMoneyInput(draft.price, 'PLN')
    if (draft.price.trim() && !price) { setStatus('Enter a positive price in PLN or leave the field blank.'); return }
    setBusy(true)
    try {
      const result = await save({ url: draft.url, name: draft.name, volume: draft.volume, brand: draft.brand, imageUrl: draft.imageUrl, pricePln: price?.amount, priceSource: price && price.amount === draft.readPrice ? 'page' : 'manual' })
      if (result.status === 'duplicate') { setStatus('This link is already on your list.'); return }
      setStatus(`Added ${draft.name} to the end of your ranking.`)
      setDraft(undefined)
      setUrl('')
      document.getElementById(id)?.focus()
    } catch (error) {
      setStatus(error instanceof ConvexError ? String(error.data) : 'Couldn’t save. Your details are still in the form.')
    } finally { setBusy(false) }
  }

  return (
    <div className="mt-8 max-w-3xl">
      <form onSubmit={(event) => { event.preventDefault(); void preview() }}>
        <label htmlFor={id} className="mb-2 block font-medium">Add a fragrance from PerfumeHub</label>
        <div className="wishlist-link-field flex flex-wrap gap-3 rounded-2xl border border-input p-3 sm:flex-nowrap">
          <Input id={id} type="url" required disabled={busy} value={url} onChange={(event) => { setUrl(event.target.value); setDraft(undefined) }} placeholder="https://perfumehub.pl/…" aria-describedby={`${id}-hint ${id}-status`} className="h-11 min-w-0 flex-1" />
          <Button disabled={busy} type="submit">{busy ? 'Please wait…' : 'Add link'}</Button>
        </div>
        <p id={`${id}-hint`} className="mt-3 text-sm text-muted-foreground">Paste a link for the size you want. New fragrances go to the end of your list.</p>
      </form>
      <p role="status" id={`${id}-status`} className="mt-3 text-sm">{status}</p>
      {draft && (
        <form className="mt-4 rounded-2xl border bg-card p-5" onSubmit={(event) => { event.preventDefault(); void confirm() }}>
          <h2 className="mb-4 text-lg font-semibold">Review fragrance details</h2>
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label htmlFor={`${id}-name`} className="mb-2 block">Name</label><Input ref={nameRef} id={`${id}-name`} required maxLength={500} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} /></div>
            <div><label htmlFor={`${id}-volume`} className="mb-2 block">Size</label><Input id={`${id}-volume`} required maxLength={50} placeholder="50 ml" value={draft.volume} onChange={(event) => setDraft({ ...draft, volume: event.target.value })} /></div>
            <div><label htmlFor={`${id}-price`} className="mb-2 block">Price from (PLN, optional)</label><Input id={`${id}-price`} inputMode="decimal" value={draft.price} onChange={(event) => setDraft({ ...draft, price: event.target.value })} onPaste={(event) => { event.preventDefault(); setDraft({ ...draft, price: normalizePriceInput(event.clipboardData.getData('text')) }) }} onBlur={(event) => setDraft({ ...draft, price: normalizePriceInput(event.target.value) })} /></div>
            <p className="text-sm text-muted-foreground sm:col-span-2">Prices may change. Check delivery costs on PerfumeHub. Edited prices are marked as entered manually.</p>
            <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit">Save to ranking</Button><Button type="button" variant="outline" onClick={() => { setDraft(undefined); document.getElementById(id)?.focus() }}>Cancel</Button></div>
          </fieldset>
        </form>
      )}
    </div>
  )
}
