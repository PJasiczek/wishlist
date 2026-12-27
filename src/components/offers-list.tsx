import { useEffect, useId, useRef, useState } from 'react'
import { useAction, useMutation } from 'convex/react'
import { useQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { Link } from '@tanstack/react-router'
import { ExternalLink } from 'lucide-react'
import { ConvexError } from 'convex/values'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { AddOfferForm } from '@/components/add-offer-form'
import { PriceFields } from '@/components/price-fields'
import { PriceUpdateLabel } from '@/components/price-update-label'
import { ReplaceLinkForm } from '@/components/replace-link-form'
import { Button } from '@/components/ui/button'
import { formatMoney, parseMoneyInput } from '@/lib/money'
import { MANUAL_REASONS } from '@/lib/price-updates'

type Offer = NonNullable<FunctionReturnType<typeof api.products.get>>['offers'][number]
type SavedShop = FunctionReturnType<typeof api.shopLinks.saved>[number]

const savedShopsQuery = convexQuery(api.shopLinks.saved, {})

// "Offers" on the product page: every tracked shop, cheapest first, with where its price
// comes from. States are written out, never shown by colour or greying alone.
export function OffersList({ productId, offers }: { productId: Id<'products'>; offers: Offer[] }) {
  const titleId = useId()
  // Saved shops (Shops tab) match offers by host. Until they load, rows show no shop state.
  const saved = useQuery(savedShopsQuery).data
  const savedByHost = new Map(saved?.map((shop) => [shop.host, shop]))
  const others = saved?.filter((shop) => !offers.some((offer) => offer.shop === shop.host)) ?? []
  return (
    <section aria-labelledby={titleId} className="mt-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold tracking-tight">
          Offers <span className="ml-1 tabular-nums text-sm font-medium text-muted-foreground">{offers.length}</span>
        </h2>
      </div>
      <ul className="overflow-hidden rounded-2xl border bg-card">
        {offers.map((offer) => (
          <OfferRow key={offer._id} offer={offer} canRemove={offers.length > 1} savedShop={saved && (savedByHost.get(offer.shop) ?? null)} />
        ))}
      </ul>
      <AddOfferForm productId={productId} />
      {others.length > 0 && <OtherShops shops={others} />}
    </section>
  )
}

// Saved shops that don't track this product yet, grouped by shop category, collapsed
// so a long list doesn't push the page down.
function OtherShops({ shops }: { shops: SavedShop[] }) {
  const groups = new Map<string, SavedShop[]>()
  for (const shop of shops) {
    const name = shop.categoryName ?? 'Uncategorized'
    groups.set(name, [...(groups.get(name) ?? []), shop])
  }
  const names = [...groups.keys()].sort((a, b) => a === 'Uncategorized' ? 1 : b === 'Uncategorized' ? -1 : a.localeCompare(b))
  return (
    <details className="mt-8">
      <summary className="inline-flex min-h-11 items-center text-lg font-semibold">
        Check your other shops <span className="ml-2 tabular-nums text-sm font-medium text-muted-foreground">{shops.length}</span>
      </summary>
      <p className="mt-1 text-sm text-muted-foreground">Saved shops that don't track this product yet. Found it there? Paste the link in "Add another shop".</p>
      {names.map((name) => (
        <div key={name} className="mt-4">
          <h3 className="text-sm font-semibold tracking-[0.12em] text-muted-foreground uppercase">{name}</h3>
          <ul className="mt-1 flex flex-wrap gap-x-5">
            {groups.get(name)?.map((shop) => (
              <li key={shop._id}>
                <a href={shop.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-medium hover:underline">
                  {shop.name}<ExternalLink aria-hidden="true" className="size-3.5 text-muted-foreground" /><span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  )
}

// "In Shops · Bikes" when the offer's shop is saved, otherwise a one-click save to
// Uncategorized. After saving, focus moves to the tag that replaces the button.
function ShopState({ offer, savedShop }: { offer: Offer; savedShop: SavedShop | null }) {
  const save = useMutation(api.shopLinks.saveFromOffer)
  const tagRef = useRef<HTMLAnchorElement>(null)
  const [justSaved, setJustSaved] = useState(false)
  const [status, setStatus] = useState('')

  useEffect(() => {
    if (justSaved && savedShop) tagRef.current?.focus()
  }, [justSaved, savedShop])

  return (
    <>
      {savedShop ? (
        <Link ref={tagRef} to="/shops" search={{ q: savedShop.host }}
          className="inline-flex min-h-11 items-center">
          <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">In Shops · {savedShop.categoryName ?? 'Uncategorized'}</span>
          <span className="sr-only">, show {savedShop.host} in Shops</span>
        </Link>
      ) : (
        <Button variant="outline" onClick={async () => {
          try {
            await save({ offerId: offer._id })
            setJustSaved(true)
            setStatus(`Saved ${offer.shop} to Shops.`)
          } catch (e) {
            setStatus(e instanceof ConvexError ? String(e.data) : 'Saving failed. Try again.')
          }
        }}>
          Save to Shops<span className="sr-only"> {offer.shop}</span>
        </Button>
      )}
      <span role="status" className="sr-only">{status}</span>
    </>
  )
}

// savedShop: the matching saved shop, null when there is none, undefined while loading.
function OfferRow({ offer, canRemove, savedShop }: { offer: Offer; canRemove: boolean; savedShop?: SavedShop | null }) {
  const [editing, setEditing] = useState(false)
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const [error, setError] = useState('')
  const removeOffer = useMutation(api.offers.remove)
  const tryAutomatic = useAction(api.prices.tryAutomatic)
  const [replacing, setReplacing] = useState(false)
  const [trying, setTrying] = useState(false)
  const [status, setStatus] = useState('')
  const shopRef = useRef<HTMLSpanElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const dead = offer.state === 'gone' || offer.manualReason === 'gone'

  // Keep keyboard focus on the confirm button that replaces Remove.
  useEffect(() => {
    if (confirmingRemove) confirmRef.current?.focus()
  }, [confirmingRemove])

  return (
    <li className="border-t px-5 py-3 first:border-t-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span ref={shopRef} tabIndex={-1} className="min-w-40 font-medium">
          {offer.shop}
          {offer.country && (
            <span className="ml-1.5 rounded border px-1 py-px align-[1px] font-semibold tracking-wide text-[0.625rem]">{offer.country}</span>
          )}
        </span>
        <div className="min-w-48 flex-1">
          <PriceUpdateLabel offer={offer} />
          {!dead && offer.inStock !== undefined && (
            <p className="mt-1 text-sm text-muted-foreground">{offer.inStock ? 'In stock' : 'Out of stock'}</p>
          )}
        </div>
        {savedShop !== undefined && <ShopState offer={offer} savedShop={savedShop} />}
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
          {(offer.priceSource === 'manual' || offer.state === 'forbidden') && !editing && (
            <Button variant="ghost" onClick={() => setEditing(true)} aria-label={`Update price at ${offer.shop}`}>
              Update price
            </Button>
          )}
          {offer.priceSource === 'manual' && !dead && (
            <Button variant="ghost" disabled={trying} aria-label={`Try automatic checks at ${offer.shop}`} onClick={async () => {
              setTrying(true)
              setError('')
              setStatus('Reading the shop page…')
              try {
                const kind = await tryAutomatic({ offerId: offer._id })
                setStatus(kind === 'full' ? 'It worked. We check this price daily now.' : `${MANUAL_REASONS[kind]}. The price stays manual.`)
                if (kind === 'full') shopRef.current?.focus() // the button is gone now
              } catch (e) {
                setStatus('')
                setError(e instanceof ConvexError ? String(e.data) : 'Something went wrong. Try again.')
              } finally {
                setTrying(false)
              }
            }}>
              Try automatic checks
            </Button>
          )}
          {dead && !replacing && (
            <Button variant="ghost" onClick={() => setReplacing(true)} aria-label={`Replace link to ${offer.shop}`}>
              Replace link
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
      {replacing && <ReplaceLinkForm offerId={offer._id} name={offer.shop} onDone={(message) => {
        setReplacing(false)
        setStatus(message)
        shopRef.current?.focus()
      }} onCancel={() => {
        setReplacing(false)
        shopRef.current?.focus()
      }} />}
      <p role="status" className="mt-1 text-sm empty:hidden">{status}</p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </li>
  )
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
