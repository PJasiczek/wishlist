import { useEffect, useId, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { countryFromUrl, shopFromUrl } from '../../convex/lib/pageReader'
import { sizeFromInput } from '../../convex/lib/sizes'
import { categoriesQuery, CategoryPicker } from '@/components/categories'
import { errorMessage } from '@/components/form-dialog'
import { PriceFields } from '@/components/price-fields'
import { SizeFields, useSizeDraft } from '@/components/size-fields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { SentPage } from '@/lib/browser-button'
import { formatMoney, formatPriceInput, parseMoneyInput, type Money } from '@/lib/money'
import { compareToSaved } from '@/lib/price-change'

type SavedOffer = NonNullable<FunctionReturnType<typeof api.offers.byUrl>>
type Done = { message: string; productId: Id<'products'>; name: string; imageUrl?: string; price?: Money }

// Confirms what the bookmark read: a new product, or a new price for one already saved.
export function AddFromBrowser({ page }: { page: SentPage }) {
  const saved = useQuery(convexQuery(api.offers.byUrl, { url: page.url }))
  const [done, setDone] = useState<Done>()
  // Checked first: once saved, the live query above starts to find the offer.
  if (done) return <Finished done={done} shopUrl={page.url} />
  if (saved.isError) return <div role="alert">
    <p>Could not check your wishlist.</p>
    <Button className="mt-3" onClick={() => void saved.refetch()}>Try again</Button>
  </div>
  if (saved.isPending) return <p role="status">Checking your wishlist…</p>
  return <ConfirmForm page={page} saved={saved.data ?? undefined} onDone={setDone} />
}

function ConfirmForm({ page: { url, reading }, saved, onDone }: { page: SentPage; saved?: SavedOffer; onDone: (done: Done) => void }) {
  const id = useId()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const priceRef = useRef<HTMLInputElement>(null)
  const addProduct = useMutation(api.products.add)
  const savePrice = useMutation(api.offers.saveSeenPrice)
  const categories = useQuery(categoriesQuery).data
  const product = reading.kind === 'blocked' ? undefined : reading.product
  const readPrice = reading.kind === 'full' ? reading.price : undefined
  const inStock = reading.kind === 'full' ? reading.inStock : undefined

  const [editing, setEditing] = useState(!readPrice)
  const [name, setName] = useState(reading.kind === 'blocked' ? reading.suggestedName : reading.product.name)
  const [price, setPrice] = useState(readPrice ? formatPriceInput(readPrice.amount) : '')
  const [currency, setCurrency] = useState(readPrice?.currency ?? saved?.price?.currency ?? (countryFromUrl(url) === 'PL' ? 'PLN' : 'EUR'))
  const [categoryId, setCategoryId] = useState<Id<'categories'>>()
  const category = categories?.find(({ _id }) => _id === categoryId)
  const size = useSizeDraft(category?.name)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // The window opens on its next step: the empty price field, or the heading to read on from.
  useEffect(() => {
    (priceRef.current ?? headingRef.current)?.focus()
  }, [])

  async function submit() {
    if (saving) return
    const money = parseMoneyInput(price, currency)
    const problem = !saved && !name.trim()
      ? 'Enter the product name.'
      : !money
        ? 'Enter the price as a number, for example 5999 or 5 999,00.'
        : ''
    setError(problem)
    if (problem || !money) return
    // A corrected price is the user's own, not the page's.
    const priceSource = readPrice?.amount === money.amount && readPrice.currency === money.currency ? 'page' : 'manual'
    setSaving(true)
    try {
      if (saved) {
        await savePrice({ offerId: saved.offerId, price: money, priceSource, inStock })
        onDone({ message: 'Price saved', productId: saved.productId, name: saved.name, imageUrl: saved.imageUrl, price: money })
        return
      }
      const result = await addProduct({
        url, categoryId, priceSource, inStock, price: money,
        manualReason: reading.kind === 'no-price' ? reading.kind : undefined,
        size: sizeFromInput(size.value, category?.name),
        product: { ...product, name: name.trim() },
      })
      onDone({
        message: result.status === 'added' ? `Added to ${category?.name ?? 'Uncategorized'}` : 'This page is already on your list',
        productId: result.productId, name: name.trim(), imageUrl: product?.imageUrl, price: money,
      })
    } catch (error) {
      setError(errorMessage(error))
      setSaving(false)
    }
  }

  const stock = inStock === undefined ? '' : inStock ? ' · In stock' : ' · Out of stock'
  const errorId = error ? `${id}-error` : undefined
  return (
    <form onSubmit={(event) => { event.preventDefault(); void submit() }}>
      <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight">
        {saved ? 'Already on your list' : readPrice ? 'Add this product' : 'Enter the price yourself'}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">From {shopFromUrl(url)}{stock}</p>
      {!readPrice && <p className="mt-1 text-sm text-muted-foreground">We couldn't find a price on this page.</p>}

      {/* While a new product is edited, its name is in the field below. */}
      <Summary name={saved ? saved.name : editing ? undefined : name} imageUrl={saved ? saved.imageUrl : product?.imageUrl}>
        {saved?.price && <p className="text-sm text-muted-foreground">Saved: {formatMoney(saved.price)}</p>}
        {readPrice && !editing && <p className="text-2xl font-semibold tabular-nums">{formatMoney(readPrice)}</p>}
        {readPrice && !editing && <PriceComparison saved={saved?.price} now={readPrice} />}
        {!editing && <button type="button" className="inline-flex min-h-11 items-center text-sm underline" onClick={() => setEditing(true)}>
          {saved ? 'Edit price' : 'Edit name or price'}
        </button>}
      </Summary>

      <div className="grid gap-4">
        {editing && <>
          {!saved && <div>
            <label htmlFor={`${id}-name`} className="mb-1.5 block text-sm font-medium">Product name</label>
            <Input id={`${id}-name`} value={name} onChange={(event) => setName(event.target.value)} className="h-11" />
          </div>}
          <PriceFields price={price} currency={currency} onPriceChange={setPrice} onCurrencyChange={setCurrency} errorId={errorId} priceRef={priceRef} />
        </>}
        {!saved && <>
          <CategoryPicker value={categoryId} onChange={setCategoryId} disabled={saving} />
          <SizeFields categoryName={category?.name} {...size} disabled={saving} errorId={errorId} />
        </>}
        {error && <p id={errorId} role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : saved ? 'Save new price' : 'Add product'}</Button>
          {saved
            ? <ViewProduct productId={saved.productId} />
            : <Button type="button" variant="ghost" onClick={() => closeWindow(url)}>Cancel</Button>}
        </div>
      </div>
    </form>
  )
}

function Finished({ done, shopUrl }: { done: Done; shopUrl: string }) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { headingRef.current?.focus() }, [])
  return <>
    <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight"><span aria-hidden="true">✓ </span>{done.message}</h1>
    <Summary name={done.name} imageUrl={done.imageUrl}>
      {done.price && <p className="text-2xl font-semibold tabular-nums">{formatMoney(done.price)}</p>}
    </Summary>
    <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={() => closeWindow(shopUrl)}>Close</Button>
      <ViewProduct productId={done.productId} />
    </div>
  </>
}

function Summary({ name, imageUrl, children }: { name?: string; imageUrl?: string; children: React.ReactNode }) {
  return <div className="my-4 flex gap-4">
    {imageUrl && <img src={imageUrl} alt="" referrerPolicy="no-referrer" className="size-24 shrink-0 rounded-xl bg-white object-contain p-1" />}
    <div className="min-w-0">{name && <p className="font-medium break-words">{name}</p>}{children}</div>
  </div>
}

function PriceComparison({ saved, now }: { saved?: Money; now: Money }) {
  const change = compareToSaved(saved, now)
  if (!change) return null
  if (change.direction === 'flat') return <p className="text-sm text-muted-foreground">Same as the saved price</p>
  const down = change.direction === 'down'
  return <p className={down ? 'text-sm text-price-down' : 'text-sm text-price-up'}>
    <span aria-hidden="true">{down ? '▼' : '▲'} </span>{change.percent}% {down ? 'lower' : 'higher'}
  </p>
}

function ViewProduct({ productId }: { productId: Id<'products'> }) {
  return <Button asChild variant="outline">
    <Link to="/products/$productId" params={{ productId }} target="_blank">View product<span className="sr-only"> (opens in a new tab)</span></Link>
  </Button>
}

// Browsers only let a page close a window that a script opened. When the bookmark had to
// use the shop's own tab, go back to the shop instead.
function closeWindow(shopUrl: string) {
  window.close()
  setTimeout(() => window.location.assign(shopUrl), 200)
}
