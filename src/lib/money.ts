import { parseDecimal, type Money } from '../../convex/lib/pageReader'

export type { Money }

// Currencies offered when a price is typed in by hand.
export const CURRENCIES = ['PLN', 'EUR'] as const

// "PLN 5,999" for whole amounts, "PLN 5,999.50" otherwise.
export function formatMoney({ amount, currency }: Money): string {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2,
  })
    .format(amount / 100)
    .replace(/^([A-Z]{3})\s*/, '$1 ')
}

// Parses what someone types into a price field ("5 999,00", "5999.5") into minor units.
export function parseMoneyInput(input: string, currency: string): Money | undefined {
  const value = parseDecimal(input)
  return value === undefined ? undefined : { amount: Math.round(value * 100), currency }
}
