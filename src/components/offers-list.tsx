import { useEffect, useId, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { AddOfferForm } from '@/components/add-offer-form'
import { PriceFields } from '@/components/price-fields'
import { Button } from '@/components/ui/button'
import { formatMoney, parseMoneyInput } from '@/lib/money'

type Offer = NonNullable<FunctionReturnType<typeof api.products.get>>['offers'][number]

// "Offers" on the product page: every tracked shop, cheapest first, with where its price
// comes from. States are written out, never shown by colour or greying alone.
export function OffersList({ productId, offers }: { productId: Id<'products'>; offers: Offer[] }) {
  const titleId = useId()
  return (
    <section aria-labelledby={titleId} className="mt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold tracking-tight">
          Offers <span className="ml-1 tabular-nums text-sm font-medium text-muted-foreground">{offers.length}</span>
        </h2>
      </div>
      <ul className="overflow-hidden rounded-2xl border bg-card">
        {offers.map((offer) => (
          <OfferRow key={offer._id} offer={offer} canRemove={offers.length > 1} />
        ))}
      </ul>
      <AddOfferForm productId={productId} />
    </section>
  )
}

function OfferRow({ offer, canRemove }: { offer: Offer; canRemove: boolean }) {
  const [editing, setEditing] = useState(false)
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const [error, setError] = useState('')
  const removeOffer = useMutation(api.offers.remove)
  const confirmRef = useRef<HTMLButtonElement>(null)

  // Keep keyboard focus on the confirm button that replaces Remove.
  useEffect(() => {
    if (confirmingRemove) confirmRef.current?.focus()
  }, [confirmingRemove])

  return (
    <li className="border-t px-5 py-3 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="min-w-40 font-medium">
          {offer.shop}
          {offer.country && (
            <span className="ml-1.5 rounded border px-1 py-px align-[1px] font-semibold tracking-wide text-[0.625rem]">{offer.country}</span>
          )}
        </span>
        <span className="flex-1 text-sm text-muted-foreground">{stateText(offer)}</span>
        <span className="tabular-nums font-medium">
          {offer.pln !== undefined ? formatMoney({ amount: offer.pln, currency: 'PLN' }) : '–'}
          {offer.price && offer.price.currency !== 'PLN' && (
            <span className="ml-1.5 text-xs text-muted-foreground">{formatMoney(offer.price)}</span>
          )}
        </span>
        <span className="flex flex-wrap gap-1">
          <Button asChild variant="ghost">
            <a href={offer.url} target="_blank" rel="noopener noreferrer">
              Open<span className="sr-only"> {offer.shop} (opens in a new tab)</span> <span aria-hidden="true">↗</span>
            </a>
          </Button>
          {offer.priceSource === 'manual' && !editing && (
            <Button variant="ghost" onClick={() => setEditing(true)} aria-label={`Update price at ${offer.shop}`}>
              Update price
            </Button>
          )}
          {canRemove && !confirmingRemove && (
            <Button variant="ghost" onClick={() => setConfirmingRemove(true)} aria-label={`Remove ${offer.shop}`}>
              Remove
            </Button>
          )}
          {confirmingRemove && (
            <span role="group" aria-label={`Remove ${offer.shop}?`} className="flex gap-1">
              <Button
                ref={confirmRef}
                variant="destructive"
                onClick={async () => {
                  try {
                    await removeOffer({ offerId: offer._id })
                  } catch (e) {
                    setError(e instanceof ConvexError ? String(e.data) : 'Removing failed. Try again.')
                    setConfirmingRemove(false)
                  }
                }}
              >
                Remove
              </Button>
              <Button variant="ghost" onClick={() => setConfirmingRemove(false)}>
                Keep
              </Button>
            </span>
          )}
        </span>
      </div>
      {editing && <UpdatePriceForm offer={offer} onDone={() => setEditing(false)} />}
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  )
}

function stateText(offer: Offer): string {
  if (offer.priceSource === 'manual') return 'Price entered by you'
  if (offer.state === 'unreadable') return "Can't read the price right now, showing the last known one"
  if (offer.inStock === false) return 'Out of stock'
  if (offer.inStock === true) return 'In stock'
  return ''
}

function UpdatePriceForm({ offer, onDone }: { offer: Offer; onDone: () => void }) {
  const errorId = useId()
  const updatePrice = useMutation(api.offers.updatePrice)
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState(offer.price?.currency ?? 'PLN')
  const [error, setError] = useState('')

  return (
    <form
      className="mt-3 grid max-w-md gap-3"
      onSubmit={async (event) => {
        event.preventDefault()
        const money = parseMoneyInput(price, currency)
        if (!money) {
          setError('Enter the price as a number, for example 5999 or 5 999,00.')
          return
        }
        try {
          await updatePrice({ offerId: offer._id, price: money })
          onDone()
        } catch (e) {
          setError(e instanceof ConvexError ? String(e.data) : 'Saving failed. Try again.')
        }
      }}
    >
      <PriceFields
        price={price}
        currency={currency}
        onPriceChange={setPrice}
        onCurrencyChange={setCurrency}
        errorId={error ? errorId : undefined}
      />
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit">Save price</Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
