import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { CURRENCIES } from '@/lib/money'

type Props = {
  price: string
  currency: string
  onPriceChange: (price: string) => void
  onCurrencyChange: (currency: string) => void
  /** id of the element describing a validation error, when there is one */
  errorId?: string
}

// Price and currency inputs for prices typed in by hand. The parent owns the values and
// parses them with parseMoneyInput when the form is submitted.
export function PriceFields({ price, currency, onPriceChange, onCurrencyChange, errorId }: Props) {
  const id = useId()
  return (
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
          onChange={(e) => onPriceChange(e.target.value)}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId}
          className="h-11 tabular-nums"
        />
      </div>
      <div>
        <label htmlFor={`${id}-currency`} className="mb-1.5 block text-sm font-medium">
          Currency
        </label>
        <select
          id={`${id}-currency`}
          value={currency}
          onChange={(e) => onCurrencyChange(e.target.value)}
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
  )
}
