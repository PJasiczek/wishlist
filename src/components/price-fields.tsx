import { useId, type Ref } from 'react'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CURRENCIES, normalizePriceInput } from '@/lib/money'

type Props = {
  price: string
  currency: string
  onPriceChange: (price: string) => void
  onCurrencyChange: (currency: string) => void
  /** id of the element describing a validation error, when there is one */
  errorId?: string
  priceRef?: Ref<HTMLInputElement>
}

// Price and currency inputs for prices typed in by hand. The parent owns the values and
// parses them with parseMoneyInput when the form is submitted. A pasted price, or one
// typed with a dot, is rewritten with a decimal comma ("5,999.00" → "5999,00").
export function PriceFields({ price, currency, onPriceChange, onCurrencyChange, errorId, priceRef }: Props) {
  const id = useId()
  return (
    <div className="flex gap-2">
      <div className="flex-1">
        <label htmlFor={`${id}-price`} className="mb-1.5 block text-sm font-medium">
          Price
        </label>
        <Input
          id={`${id}-price`}
          ref={priceRef}
          inputMode="decimal"
          autoComplete="off"
          value={price}
          onChange={(e) => onPriceChange(e.target.value)}
          onPaste={(e) => {
            e.preventDefault()
            onPriceChange(normalizePriceInput(e.clipboardData.getData('text')))
          }}
          onBlur={(e) => onPriceChange(normalizePriceInput(e.target.value))}
          aria-invalid={errorId ? true : undefined}
          aria-describedby={errorId}
          className="h-11 tabular-nums"
        />
      </div>
      <div>
        <label htmlFor={`${id}-currency`} className="mb-1.5 block text-sm font-medium">
          Currency
        </label>
        <Select value={currency} onValueChange={onCurrencyChange}>
          <SelectTrigger id={`${id}-currency`}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {[...new Set([...CURRENCIES, currency])].map((code) => (
              <SelectItem key={code} value={code}>
                {code}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
