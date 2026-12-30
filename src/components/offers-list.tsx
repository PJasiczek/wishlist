import { useEffect, useId, useRef, useState } from 'react'
import { useAction, useMutation } from 'convex/react'
import { useQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { Link } from '@tanstack/react-router'
import { DropdownMenu } from 'radix-ui'
import { ExternalLink, MoreHorizontal } from 'lucide-react'
import { ConvexError } from 'convex/values'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import { offerProblem } from '../../convex/lib/offerUpdates'
import type { Id } from '../../convex/_generated/dataModel'
import { AddOfferForm } from '@/components/add-offer-form'
import { OfferStatusBadge } from '@/components/offer-status-badge'
import { PriceFields } from '@/components/price-fields'
import { PriceUpdateLabel } from '@/components/price-update-label'
import { ReplaceLinkForm } from '@/components/replace-link-form'
import { Button } from '@/components/ui/button'
import { Disclosure } from '@/components/ui/disclosure'
import { formatMoney, parseMoneyInput } from '@/lib/money'
import { lastPriceLabel, MANUAL_REASONS } from '@/lib/price-updates'

type Offer = NonNullable<FunctionReturnType<typeof api.products.get>>['offers'][number]
type SavedShop = FunctionReturnType<typeof api.shopLinks.saved>[number]

const savedShopsQuery = convexQuery(api.shopLinks.saved, {})

// "Offers" on the product page: every tracked shop, cheapest first, with where its price
// comes from. States are written out, never shown by colour or greying alone.
export function OffersList({ productId, offers }: { productId: Id<'products'>; offers: Offer[] }) {
  const titleId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  // Saved shops (Shops tab) match offers by host. Until they load, rows show no shop state.
  const saved = useQuery(savedShopsQuery).data
  const savedByHost = new Map(saved?.map((shop) => [shop.host, shop]))
  const others = saved?.filter((shop) => !offers.some((offer) => offer.shop === shop.host)) ?? []
  return (
    <section aria-labelledby={titleId} className="mt-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 ref={titleRef} id={titleId} tabIndex={-1} className="text-xl font-semibold tracking-tight">
          Offers <span className="ml-1 tabular-nums text-sm font-medium text-muted-foreground">{offers.length}</span>
        </h2>
      </div>
      <ul className="@container border-t">
        {offers.map((offer) => (
          <OfferRow key={offer._id} offer={offer} canRemove={offers.length > 1} savedShop={saved && (savedByHost.get(offer.shop) ?? null)}
            onRemoved={() => titleRef.current?.focus()} />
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
    <Disclosure className="mt-8" label="Check your other shops" count={shops.length}>
      <p className="text-sm text-muted-foreground">Saved shops that don't track this product yet. Found it there? Paste the link in "Add another shop".</p>
      {names.map((name) => (
        <div key={name} className="mt-4">
          <h3 className="font-semibold">{name}</h3>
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
    </Disclosure>
  )
}

const MENU_ITEM = 'flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm outline-none focus:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-disabled:cursor-default data-disabled:opacity-50'

// savedShop: the matching saved shop, null when there is none, undefined while loading.
// The everyday actions stay in the row; saving the shop, retrying automatic checks and
// removing the offer are in the menu.
function OfferRow({ offer, canRemove, savedShop, onRemoved }: {
  offer: Offer; canRemove: boolean; savedShop?: SavedShop | null; onRemoved: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [confirmingRemove, setConfirmingRemove] = useState(false)
  const [error, setError] = useState('')
  const removeOffer = useMutation(api.offers.remove)
  const saveShop = useMutation(api.shopLinks.saveFromOffer)
  const tryAutomatic = useAction(api.prices.tryAutomatic)
  const [replacing, setReplacing] = useState(false)
  const [trying, setTrying] = useState(false)
  const [status, setStatus] = useState('')
  const shopRef = useRef<HTMLSpanElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLButtonElement>(null)
  const shopLinkRef = useRef<HTMLAnchorElement>(null)
  const [justSaved, setJustSaved] = useState(false)
  const problem = offerProblem(offer)
  const dead = problem === 'gone'
  const canSave = savedShop === null
  const isSaved = !!savedShop
  const canTryAutomatic = offer.priceSource === 'manual' && !dead

  // Saving can empty the menu and remove its button, so focus moves to the new "In Shops" link.
  useEffect(() => {
    if (justSaved && isSaved) shopLinkRef.current?.focus()
  }, [justSaved, isSaved])

  async function saveToShops() {
    setError('')
    try {
      await saveShop({ offerId: offer._id })
      setJustSaved(true)
      setStatus(`Saved ${offer.shop} to Shops.`)
    } catch (e) {
      setError(e instanceof ConvexError ? String(e.data) : 'Saving failed. Try again.')
    }
  }

  async function tryAutomaticChecks() {
    setTrying(true)
    setError('')
    setStatus('Reading the shop page…')
    try {
      const kind = await tryAutomatic({ offerId: offer._id })
      setStatus(kind === 'full' ? 'It worked. We check this price daily now.' : `${MANUAL_REASONS[kind]}. The price stays manual.`)
      if (kind === 'full') shopRef.current?.focus() // the menu may be gone now
    } catch (e) {
      setStatus('')
      setError(e instanceof ConvexError ? String(e.data) : 'Something went wrong. Try again.')
    } finally {
      setTrying(false)
    }
  }

  function keep() {
    setConfirmingRemove(false)
    menuRef.current?.focus()
  }

  return (
    <li className="border-b py-4">
      {/* Shop and price share the first line; actions drop below the label when it is narrow. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-2">
        <span ref={shopRef} tabIndex={-1} className="font-medium">
          {offer.shop}
          {offer.country && (
            <span className="ml-1.5 rounded border px-1 py-px align-[1px] font-semibold tracking-wide text-[0.625rem]">{offer.country}</span>
          )}
        </span>
        <div className="col-span-2 row-start-2 @lg:col-span-1">
          {problem && <OfferStatusBadge problem={problem} className="mb-2" />}
          {!dead && <PriceUpdateLabel offer={offer} />}
          {dead && offer.price && <p className="text-sm text-muted-foreground">{lastPriceLabel(offer)}</p>}
          {!problem && offer.inStock && <p className="mt-1 text-sm text-muted-foreground">In stock</p>}
          {savedShop && (
            <Link ref={shopLinkRef} to="/shops" search={{ q: savedShop.host }} className="inline-flex min-h-11 items-center">
              <span className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">In Shops · {savedShop.categoryName ?? 'Uncategorized'}</span>
              <span className="sr-only">, show {savedShop.host} in Shops</span>
            </Link>
          )}
        </div>
        <span className="col-start-2 row-start-1 text-right text-lg tabular-nums font-medium">
          {offer.pln !== undefined ? formatMoney({ amount: offer.pln, currency: 'PLN' }) : '–'}
          {offer.price && offer.price.currency !== 'PLN' && (
            <span className="ml-1.5 text-xs text-muted-foreground">{formatMoney(offer.price)}</span>
          )}
        </span>
        <span className="col-span-2 flex flex-wrap justify-end gap-1 @lg:col-span-1 @lg:col-start-2 @lg:row-start-2">
          {(offer.priceSource === 'manual' || offer.state === 'forbidden') && !editing && (
            <Button variant="outline" onClick={() => setEditing(true)} aria-label={`Update price at ${offer.shop}`}>
              Update price
            </Button>
          )}
          {dead && !replacing && (
            <Button variant="outline" onClick={() => setReplacing(true)} aria-label={`Replace link to ${offer.shop}`}>
              Replace link
            </Button>
          )}
          <Button asChild variant="ghost">
            <a href={offer.url} target="_blank" rel="noopener noreferrer">
              Open<span className="sr-only"> {offer.shop} (opens in a new tab)</span> <span aria-hidden="true">↗</span>
            </a>
          </Button>
          {(canSave || canTryAutomatic || canRemove) && (
            <DropdownMenu.Root>
              <DropdownMenu.Trigger asChild>
                <Button ref={menuRef} variant="ghost" size="icon" aria-label={`More actions for ${offer.shop}`}><MoreHorizontal aria-hidden="true" /></Button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content align="end" sideOffset={6} className="z-30 min-w-48 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
                  onCloseAutoFocus={(event) => {
                    if (!confirmingRemove) return
                    event.preventDefault()
                    confirmRef.current?.focus()
                  }}>
                  {canSave && <DropdownMenu.Item className={MENU_ITEM} onSelect={() => void saveToShops()}>Save to Shops</DropdownMenu.Item>}
                  {canTryAutomatic && <DropdownMenu.Item className={MENU_ITEM} disabled={trying} onSelect={() => void tryAutomaticChecks()}>Try automatic checks</DropdownMenu.Item>}
                  {canRemove && <DropdownMenu.Item className={MENU_ITEM} onSelect={() => setConfirmingRemove(true)}>Remove</DropdownMenu.Item>}
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
          )}
          {confirmingRemove && (
            <span role="group" aria-label={`Remove ${offer.shop}?`} className="flex gap-1">
              <Button
                ref={confirmRef}
                variant="destructive"
                onClick={async () => {
                  try {
                    await removeOffer({ offerId: offer._id })
                    onRemoved()
                  } catch (e) {
                    setError(e instanceof ConvexError ? String(e.data) : 'Removing failed. Try again.')
                    keep()
                  }
                }}
              >
                Remove
              </Button>
              <Button variant="ghost" onClick={keep}>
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
