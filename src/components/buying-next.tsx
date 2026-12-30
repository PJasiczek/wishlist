import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useMutation } from 'convex/react'
import { ArrowUp, Check, ChevronDown, Plus, Search } from 'lucide-react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { errorMessage, FormDialog } from '@/components/form-dialog'
import type { ListedProduct } from '@/components/product-card'
import { ProductImage } from '@/components/product-image'
import { Button } from '@/components/ui/button'
import { Disclosure } from '@/components/ui/disclosure'
import { Input } from '@/components/ui/input'
import { buyingList, parseSavingsInput, searchProducts, type BuyingItem } from '@/lib/buying'
import { formatMoney } from '@/lib/money'
import { cn } from '@/lib/utils'

type Item = BuyingItem<ListedProduct>
type Saving = { productId: Id<'products'>; amountPln: number }

const pln = (amount: number) => formatMoney({ amount, currency: 'PLN' })

// Variant C (docs/design/2026-12-30-buying-next), except that every product has its own
// savings: one form adds money to any product, one bar shows them all in buying order.
// The first product that still needs money is on show, the others are folded.
export function BuyingNext({ products }: { products: ListedProduct[] }) {
  const items = buyingList(products)
  const current = items.find(({ leftPln }) => leftPln) ?? items[0]
  const others = items.filter((item) => item !== current)
  const setBuying = useMutation(api.products.setBuying)
  const moveUp = useMutation(api.products.moveBuyingUp)
  const [status, setStatus] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  async function run(change: Promise<unknown>, message: string) {
    try {
      await change
      setStatus(message)
      return true
    } catch (error) {
      setStatus(errorMessage(error))
      return false
    }
  }

  const row = (item: Item) => {
    const { product, savedPln } = item
    return {
      item,
      onMoveUp: () => void run(moveUp({ productId: product._id }), `${product.name} moved up.`),
      onTakeOff: async () => {
        const kept = savedPln ? ` The ${pln(savedPln)} you saved comes back if you add it again.` : ''
        if (await run(setBuying({ productId: product._id, buying: false }), `${product.name} is off the list.${kept}`)) heading.current?.focus()
      },
    }
  }

  return <section aria-labelledby="buying-title" className="mt-12">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 ref={heading} id="buying-title" tabIndex={-1} className="text-xl font-semibold">Buying next</h2>
      <ProductPicker title="Add from collection" empty="Every product in your collection is on the list."
        products={products.filter(({ buyRank }) => buyRank === undefined)}
        onPick={({ _id, name }) => run(setBuying({ productId: _id, buying: true }), `${name} is on the list.`)}
        trigger={<Button type="button" variant="outline"><Plus aria-hidden="true" />Add from collection</Button>} />
    </div>
    {current ? <>
      <div className="mt-4 grid grid-cols-1 gap-x-12 gap-y-6 lg:grid-cols-2">
        <SavingsForm items={items} suggested={current} />
        <SavingsBar items={items} />
      </div>
      <div className="mt-6 border-t pt-6"><BuyingRow {...row(current)} featured /></div>
      {others.length > 0 && <Disclosure label="Rest of the list" count={others.length} className="mt-4">
        <ul>{others.map((item) => <li key={item.product._id} className="border-t py-4"><BuyingRow {...row(item)} /></li>)}</ul>
      </Disclosure>}
    </> : <div className="mt-4 rounded-2xl border border-dashed px-6 py-8 text-center">
      <p className="font-medium">Nothing on your list yet</p>
      <p className="mt-1 text-sm text-muted-foreground">Add a product you plan to buy, then add money as you save for it.</p>
    </div>}
    <p role="status" className="mt-3 text-sm empty:hidden">{status}</p>
  </section>
}

// Adds any amount to any product on the list. Undo adds the opposite amount.
function SavingsForm({ items, suggested }: { items: Item[]; suggested: Item }) {
  const id = useId()
  const addSavings = useMutation(api.products.addSavings)
  const input = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState('')
  const [chosen, setChosen] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [undo, setUndo] = useState<Saving>()
  const target = items.find(({ product }) => product._id === chosen) ?? suggested

  async function save(saving: Saving, message: string, next?: Saving) {
    setBusy(true)
    setError('')
    setStatus('')
    try {
      await addSavings(saving)
      setStatus(message)
      setUndo(next)
      return true
    } catch (error) {
      setError(errorMessage(error))
      return false
    } finally { setBusy(false) }
  }

  async function submit() {
    if (busy) return
    const amountPln = parseSavingsInput(value)
    if (amountPln === undefined) {
      setStatus('')
      setError('Enter the amount as a number, for example 200 or 49,99.')
      input.current?.focus()
      return
    }
    const { _id: productId, name } = target.product
    const message = amountPln > 0 ? `Added ${pln(amountPln)} for ${name}.` : `Took ${pln(-amountPln)} back from ${name}.`
    // Stay on the product just saved for, even when the suggestion moves on.
    setChosen(productId)
    if (await save({ productId, amountPln }, message, { productId, amountPln: -amountPln })) setValue('')
  }

  return <form onSubmit={(event) => { event.preventDefault(); void submit() }}>
    <div className="flex flex-wrap items-end gap-3">
      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm font-medium">Add money, in PLN</label>
        <Input ref={input} id={id} autoComplete="off" value={value} onChange={(event) => setValue(event.target.value)}
          aria-invalid={error ? true : undefined} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ''}`} className="h-11 w-36 tabular-nums" />
      </div>
      <div className="min-w-0 flex-[1_1_12rem]">
        <p id={`${id}-for`} className="mb-1.5 text-sm font-medium">For</p>
        <ProductPicker title="Add money for" products={items.map(({ product }) => product)} onPick={({ _id }) => setChosen(_id)} trigger={
          <Button type="button" variant="outline" id={`${id}-product`} aria-labelledby={`${id}-for ${id}-product`} className="w-full min-w-0 justify-between rounded-md px-3">
            <span className="truncate">{target.number}. {target.product.name}</span><ChevronDown aria-hidden="true" className="text-muted-foreground" />
          </Button>} />
      </div>
      <Button type="submit" aria-disabled={busy}>Add money</Button>
    </div>
    <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">Start with a minus to take money back, for example -200.</p>
    {error && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-destructive">{error}</p>}
    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
      <p role="status" className="text-sm empty:hidden">{status}</p>
      {undo && <Button type="button" variant="outline" aria-disabled={busy} onClick={async () => {
        if (!busy && await save(undo, 'Undone.')) input.current?.focus()
      }}>Undo</Button>}
    </div>
  </form>
}

// Variant D (docs/design/2026-12-30-buying-next/progress-bar.html): one line per product, as long
// as its share of the total price, leading to its photo. Wraps when the lines get too short.
function SavingsBar({ items }: { items: Item[] }) {
  const total = items.reduce((sum, { product }) => sum + (product.lowestPln ?? 0), 0)
  const left = items.reduce((sum, { leftPln = 0 }) => sum + leftPln, 0)
  const label = items.map(({ product, number, leftPln, percent }) => `${number}. ${product.name}: ${leftPln === undefined ? 'no price yet' : `${percent}% saved`}`).join('. ')
  return <div className="min-w-0 lg:pt-6.5">
    <div role="img" aria-label={label} className="flex flex-wrap gap-x-2.5 gap-y-3">
      {items.map((item) => {
        const { product, number, leftPln, percent } = item
        return <div key={product._id} className="min-w-0 basis-18" style={{ flexGrow: total ? product.lowestPln ?? 0 : 1 }}>
          <div className="flex items-center gap-1.5">
            <SavingsLine item={item} className="min-w-0 flex-1" />
            <div className="relative shrink-0">
              <div className={cn('wishlist-photo relative size-9 overflow-hidden rounded-[10px] bg-muted', leftPln === 0 && 'outline-2 outline-offset-2 outline-price-down')}>
                {product.imageUrl && <ProductImage src={product.imageUrl} className="wishlist-product-image absolute inset-0 size-full object-contain" />}
              </div>
              {leftPln === 0 && <span className="absolute -top-1.5 -right-1.5 grid size-4.5 place-items-center rounded-full bg-price-down text-background"><Check className="size-3" strokeWidth={3.5} /></span>}
            </div>
          </div>
          <p className="mt-1.5 text-sm whitespace-nowrap text-muted-foreground"><span className="font-semibold text-foreground">{number}</span> {leftPln === undefined ? 'No price' : `${percent}%`}</p>
        </div>
      })}
    </div>
    <p className="mt-2 text-sm text-muted-foreground">{pln(left)} to go for everything · {pln(total)} in total</p>
  </div>
}

// Decorative on its own: always next to the same progress in words.
function SavingsLine({ item: { savedPln, leftPln, percent }, className }: { item: Item; className?: string }) {
  return <div aria-hidden="true" className={cn('wishlist-savings', className)}>
    {savedPln > 0 && leftPln !== undefined && <div data-full={leftPln === 0 ? '' : undefined} style={{ width: `${percent}%` }} />}
  </div>
}

function BuyingRow({ item, featured = false, onMoveUp, onTakeOff }: {
  item: Item; featured?: boolean; onMoveUp: () => void; onTakeOff: () => void
}) {
  const { product, number, savedPln, leftPln, percent } = item
  const offer = product.lowestOffer
  const details = [
    product.lowestPln !== undefined && pln(product.lowestPln),
    product.shopCount > 1 && `Lowest of ${product.shopCount} shops`,
    offer?.shop,
  ].filter(Boolean).join(' · ')
  return <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
    <div className={cn('wishlist-photo relative shrink-0 overflow-hidden rounded-xl bg-muted', featured ? 'size-22' : 'size-14')}>
      {product.imageUrl && <ProductImage src={product.imageUrl} className="wishlist-product-image absolute inset-0 size-full object-contain" />}
    </div>
    <div className="min-w-0 flex-[1_1_8rem]">
      <h3 className={cn('leading-snug tracking-tight', featured ? 'text-xl font-semibold' : 'font-medium')}>
        <Link to="/products/$productId" params={{ productId: product._id }} className="inline-flex min-h-11 items-center hover:underline">{number}. {product.name}</Link>
      </h3>
      <p className="text-sm text-muted-foreground">{details}</p>
    </div>
    <div className={cn('basis-full', featured ? 'sm:basis-72' : 'sm:basis-52')}>
      {leftPln === undefined ? <p className="font-medium">No price yet</p>
        : leftPln === 0 ? <p className={cn('flex items-center gap-1.5 font-medium text-price-down', featured && 'text-2xl')}><Check aria-hidden="true" className="size-5" />You have enough</p>
          : <p><span className={cn('font-medium', featured && 'text-4xl tracking-tight')}>{pln(leftPln)}</span> to go</p>}
      {leftPln !== undefined && <SavingsLine item={item} className="my-1.5" />}
      <p className="text-sm text-muted-foreground">{pln(savedPln)} saved{leftPln !== undefined && ` · ${percent}%`}</p>
    </div>
    <div className="flex flex-wrap gap-2">
      {/* aria-disabled rather than disabled: the button must not lose focus on reaching the top. */}
      <Button type="button" variant="outline" size="icon" aria-label={`Move ${product.name} up`} aria-disabled={number === 1} className="aria-disabled:border-dashed aria-disabled:opacity-50" onClick={() => { if (number > 1) onMoveUp() }}><ArrowUp aria-hidden="true" /></Button>
      {offer && <Button asChild variant={leftPln === 0 ? 'default' : 'outline'}><a href={offer.url} target="_blank" rel="noopener noreferrer">
        Open offer <span aria-hidden="true">↗</span><span className="sr-only">for {product.name} at {offer.shop} (opens in a new tab)</span>
      </a></Button>}
      <Button type="button" variant="ghost" onClick={onTakeOff}>Take off list<span className="sr-only">: {product.name}</span></Button>
    </div>
  </div>
}

// A modal with a search field for choosing one product. Picking it closes the modal.
function ProductPicker({ title, trigger, products, empty, onPick }: {
  title: string; trigger: ReactNode; products: ListedProduct[]; empty?: string; onPick: (product: ListedProduct) => unknown
}) {
  const [open, setOpen] = useState(false)
  return <FormDialog title={title} trigger={trigger} open={open} onOpenChange={setOpen}>
    {products.length ? <ProductSearch products={products} onPick={async (product) => { await onPick(product); setOpen(false) }} /> : <p>{empty}</p>}
  </FormDialog>
}

function ProductSearch({ products, onPick }: { products: ListedProduct[]; onPick: (product: ListedProduct) => void }) {
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const found = searchProducts(products, query)
  // Runs before the dialog picks its own first focus, which would be Close.
  useEffect(() => input.current?.focus(), [])

  return <>
    <label htmlFor={id} className="mb-1.5 block text-sm font-medium">Search by name or shop</label>
    <div className="relative">
      <Search aria-hidden="true" className="absolute top-3 left-3 size-5 text-muted-foreground" />
      <Input ref={input} id={id} type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} className="h-11 pl-10" />
    </div>
    <p role="status" className="my-3 text-sm text-muted-foreground">{found.length ? `${found.length} ${found.length === 1 ? 'product' : 'products'}` : 'No products match your search.'}</p>
    {/* A fixed height, so the modal doesn't jump while typing. */}
    <ul className="h-[min(24rem,45dvh)] overflow-y-auto">{found.map((product) => <li key={product._id} className="border-t">
      <button type="button" className="flex min-h-14 w-full items-center gap-3 py-2 pr-2 text-left hover:bg-accent focus-visible:-outline-offset-2" onClick={() => onPick(product)}>
        <span className="wishlist-photo relative size-12 shrink-0 overflow-hidden rounded-xl bg-muted">
          {product.imageUrl && <ProductImage src={product.imageUrl} loading="lazy" className="wishlist-product-image absolute inset-0 size-full object-contain" />}
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere"><span className="font-medium">{product.name}</span>
          {product.lowestOffer && <span className="block text-sm text-muted-foreground">{product.lowestOffer.shop}</span>}</span>
        <span className="text-sm text-muted-foreground">{product.lowestPln === undefined ? 'No price yet' : pln(product.lowestPln)}</span>
      </button>
    </li>)}</ul>
  </>
}
