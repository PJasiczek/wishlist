import { useEffect, useId, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { countryFromUrl, shopFromUrl, type PageReading } from '../../convex/lib/pageReader'
import { SizeFields, useSizeDraft } from '@/components/size-fields'
import { sizeFromInput } from '../../convex/lib/sizes'
import type { ProductSize } from '../../convex/lib/sizes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PriceFields } from '@/components/price-fields'
import { parseMoneyInput } from '@/lib/money'
import type { Id } from '../../convex/_generated/dataModel'
import { ConvexError } from 'convex/values'

type Props = {
  categoryId?: Id<'categories'>
  categoryName?: string
  size?: ProductSize
  url: string
  reading: Exclude<PageReading, { kind: 'full' }>
  onCancel: () => void
  onAdded: (message: string) => void
}

// Shown when a shop page can't give us a price. If the page loaded we keep its name and
// photo; if the shop blocked us we only have a name guessed from the link, so it's editable.
export function ManualPriceForm({ url, reading, onCancel, onAdded, categoryId, categoryName, size: initialSize }: Props) {
  const id = useId()
  const size = useSizeDraft(categoryName, initialSize)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const addProduct = useMutation(api.products.add)
  const product = reading.kind === 'no-price' ? reading.product : undefined
  const [name, setName] = useState(product?.name ?? (reading.kind === 'blocked' ? reading.suggestedName : ''))
  const [price, setPrice] = useState('')
  const [currency, setCurrency] = useState(countryFromUrl(url) === 'PL' ? 'PLN' : 'EUR')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  // Move focus here so keyboard and screen reader users land on the next step.
  useEffect(() => {
    headingRef.current?.focus()
  }, [])

  async function submit() {
    if (saving) return
    const money = parseMoneyInput(price, currency)
    const problem = !name.trim()
      ? 'Enter the product name.'
      : !money
        ? 'Enter the price as a number, for example 5999 or 5 999,00.'
        : ''
    setError(problem)
    if (problem || !money) return
    setSaving(true)
    try {
      const result = await addProduct({
        categoryId,
        size: sizeFromInput(size.value, categoryName),
        url,
        product: { ...product, name: name.trim() },
        price: money,
        priceSource: 'manual',
      })
      onAdded(result.status === 'added' ? `Added ${name.trim()}.` : 'This page is already on your list.')
    } catch (error) {
      setError(error instanceof ConvexError ? String(error.data) : 'Saving failed. Try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-labelledby={`${id}-title`} className="mt-4 rounded-2xl border bg-card p-5">
      <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="text-lg font-semibold tracking-tight">
        Enter the price yourself
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {reading.kind === 'blocked'
          ? `${shopFromUrl(url)} blocked our request, so we couldn't read the page.`
          : `We found the product on ${shopFromUrl(url)} but not its price.`}{' '}
        You can change the price later.
      </p>

      <form
        className="mt-4 grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)]"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        {product?.imageUrl && (
          <img
            src={product.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="size-24 rounded-xl bg-white object-contain p-1"
          />
        )}
        <div className="grid gap-4 sm:col-start-2">
          <div>
            <label htmlFor={`${id}-name`} className="mb-1.5 block text-sm font-medium">
              Product name
            </label>
            <Input id={`${id}-name`} value={name} onChange={(e) => setName(e.target.value)} className="h-11" />
          </div>
          <PriceFields
            price={price}
            currency={currency}
            onPriceChange={setPrice}
            onCurrencyChange={setCurrency}
            errorId={error ? `${id}-error` : undefined}
          />
          <SizeFields categoryName={categoryName} {...size} disabled={saving} errorId={error ? `${id}-error` : undefined} />
          {error && (
            <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Adding…' : 'Add product'}
            </Button>
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
          </div>
        </div>
      </form>
    </section>
  )
}
