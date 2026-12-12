import { parseDecimal, type Money } from '../../convex/lib/pageReader'

export type { Money }

// Currencies offered when a price is typed in by hand.
export const CURRENCIES = ['PLN', 'EUR', 'USD'] as const

// Polish number style, decimal comma: "5999 PLN", "12 999,50 PLN", "198,90 EUR".
export function formatMoney({ amount, currency }: Money): string {
  const value = new Intl.NumberFormat('pl-PL', {
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount / 100)
  return `${value} ${currency}`
}

// Minor units as a price field value: 599950 → "5999,50".
export function formatPriceInput(amount: number): string {
  return (amount / 100).toFixed(2).replace('.', ',')
}

// Rewrites a typed or pasted price with a decimal comma ("5,999.00" → "5999,00").
// Text that isn't a price comes back unchanged, so validation can still flag it.
export function normalizePriceInput(input: string): string {
  const value = parseDecimal(input)
  return value === undefined ? input : formatPriceInput(Math.round(value * 100))
}

// Parses what someone types into a price field ("5 999,00", "5999.5") into minor units.
export function parseMoneyInput(input: string, currency: string): Money | undefined {
  const value = parseDecimal(input)
  return value === undefined ? undefined : { amount: Math.round(value * 100), currency }
}
