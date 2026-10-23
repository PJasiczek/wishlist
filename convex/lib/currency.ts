import type { Money } from './pageReader'

// PLN per one unit of each currency; PLN itself is implied.
export type Rates = ReadonlyMap<string, number>

/** Converts to PLN grosze, or undefined when we have no rate for the currency yet. */
export function toPln({ amount, currency }: Money, rates: Rates): number | undefined {
  if (currency === 'PLN') return amount
  const rate = rates.get(currency)
  return rate === undefined ? undefined : Math.round(amount * rate)
}

type NbpTable = { effectiveDate: string; rates: { code: string; mid: number }[] }

/** Reads the NBP table A response (https://api.nbp.pl/api/exchangerates/tables/A/). */
export function parseNbpTable(json: unknown): { date: string; rates: { currency: string; plnPerUnit: number }[] } {
  const [table] = json as NbpTable[]
  if (!table?.effectiveDate || !Array.isArray(table.rates)) throw new Error('Unexpected NBP response')
  return {
    date: table.effectiveDate,
    rates: table.rates
      .filter((rate) => typeof rate.code === 'string' && rate.mid > 0)
      .map((rate) => ({ currency: rate.code, plnPerUnit: rate.mid })),
  }
}
