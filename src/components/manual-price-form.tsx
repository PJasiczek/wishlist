import { useEffect, useId, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import { countryFromUrl, shopFromUrl, type PageReading } from '../../convex/lib/pageReader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CURRENCIES, parseMoneyInput } from '@/lib/money'

type Props = {
  url: string
  reading: Exclude<PageReading, { kind: 'full' }>
  onCancel: () => void
  onAdded: (message: string) => void
}

// Shown when a shop page can't give us a price. If the page loaded we keep its name and
// photo; if the shop blocked us we only have a name guessed from the link, so it's editable.
export function ManualPriceForm({ url, reading, onCancel, onAdded }: Props) {
  const id = useId()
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
        url,
        product: { ...product, name: name.trim() },
        price: money,
        priceSource: 'manual',
      })
      onAdded(result.status === 'added' ? `Added ${name.trim()}.` : 'This page is already on your list.')
    } catch {
      setError('Saving failed. Try again.')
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
          <div className="flex gap-2">
            <div className="flex-1">
              <label htmlFor={`${id}-price`} className="mb-1.5 block text-sm font-medium">
                Price
              </label>
              <Input
                id={`${id}-price`}
                inputMode="decimal"
                autoComplete="off"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${id}-error` : undefined}
                className="h-11 font-mono"
              />
            </div>
            <div>
              <label htmlFor={`${id}-currency`} className="mb-1.5 block text-sm font-medium">
                Currency
              </label>
              <select
                id={`${id}-currency`}
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="h-11 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code} className="bg-card">
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </div>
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
