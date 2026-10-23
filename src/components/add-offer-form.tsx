import { useId, useState } from 'react'
import { useAction, useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { countryFromUrl, shopFromUrl } from '../../convex/lib/pageReader'
import { PriceFields } from '@/components/price-fields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toPageUrl } from '@/lib/links'
import { parseMoneyInput } from '@/lib/money'

// "Add another shop" under the offers. Same hybrid as adding a product: a readable page
// is added at once; a blocked page or one without a price asks for the price by hand.
export function AddOfferForm({ productId }: { productId: Id<'products'> }) {
  const id = useId()
  const readPage = useAction(api.pages.read)
  const addOffer = useMutation(api.offers.add)
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [manualFor, setManualFor] = useState<{ url: string; blocked: boolean }>()
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState('PLN')

  function done(result: { status: 'added' | 'duplicate' }, shop: string) {
    setStatus(result.status === 'added' ? `Added ${shop}.` : 'This page is already on your list.')
    if (result.status === 'added') {
      setQuery('')
      setManualFor(undefined)
      setPrice('')
    }
  }

  async function run(task: () => Promise<void>) {
    setBusy(true)
    try {
      await task()
    } catch (error) {
      setStatus(error instanceof ConvexError ? String(error.data) : 'Something went wrong. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const submitLink = () =>
    run(async () => {
      const url = toPageUrl(query)
      if (!url) return setStatus('Paste a link to a product page.')
      setStatus('Reading the shop page…')
      const { url: pageUrl, reading } = await readPage({ url })
      if (reading.kind === 'full') {
        done(await addOffer({ productId, url: pageUrl, price: reading.price, priceSource: 'page', inStock: reading.inStock }), shopFromUrl(pageUrl))
        return
      }
      setManualFor({ url: pageUrl, blocked: reading.kind === 'blocked' })
      setCurrency(countryFromUrl(pageUrl) === 'PL' ? 'PLN' : 'EUR')
      setStatus('')
    })

  const submitPrice = () =>
    run(async () => {
      if (!manualFor) return
      const money = parseMoneyInput(price, currency)
      if (!money) return setStatus('Enter the price as a number, for example 5999 or 5 999,00.')
      done(await addOffer({ productId, url: manualFor.url, price: money, priceSource: 'manual' }), shopFromUrl(manualFor.url))
    })

  return (
    <div className="mt-4 max-w-2xl">
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void (manualFor ? submitPrice() : submitLink())
        }}
        className="grid gap-3"
      >
        <label htmlFor={id} className="text-sm font-medium">
          Add another shop
        </label>
        <div className="flex gap-2">
          <Input
            id={id}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setManualFor(undefined)
            }}
            placeholder="Paste a link to the same product in another shop"
            autoComplete="off"
            className="h-11"
          />
          {!manualFor && (
            <Button type="submit" variant="outline" disabled={busy}>
              {busy ? 'Adding…' : 'Add shop'}
            </Button>
          )}
        </div>
        {manualFor && (
          <div className="grid gap-3 rounded-2xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">
              {manualFor.blocked
                ? `${shopFromUrl(manualFor.url)} blocked our request, so enter its price yourself.`
                : `We couldn't find a price on ${shopFromUrl(manualFor.url)}, so enter it yourself.`}
            </p>
            <PriceFields price={price} currency={currency} onPriceChange={setPrice} onCurrencyChange={setCurrency} />
            <div className="flex gap-2">
              <Button type="submit" disabled={busy}>
                Add shop
              </Button>
              <Button type="button" variant="ghost" onClick={() => setManualFor(undefined)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </form>
      <p role="status" className="mt-2 text-sm empty:hidden">
        {status}
      </p>
    </div>
  )
}
