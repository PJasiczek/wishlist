// How a product's lowest price moved since it was added. Shared by cards, filters and sort.
import type { Money } from './money'

type PriceSummary = { firstPln?: number; lowestPln?: number; lowestEverPln?: number }

export type PriceChange = { direction: 'down' | 'up' | 'flat'; percent: number; difference: number }

export function priceChange({ firstPln, lowestPln }: PriceSummary): PriceChange | undefined {
  if (firstPln === undefined || lowestPln === undefined || firstPln === 0) return undefined
  const difference = lowestPln - firstPln
  const percent = Math.round((Math.abs(difference) / firstPln) * 100)
  const direction = difference < 0 ? 'down' : difference > 0 ? 'up' : 'flat'
  return { direction, percent, difference }
}

/** True when today's price is the lowest seen and below the price when it was added. */
export function isAtLowest({ firstPln, lowestPln, lowestEverPln }: PriceSummary): boolean {
  return (
    lowestPln !== undefined &&
    firstPln !== undefined &&
    lowestPln <= (lowestEverPln ?? lowestPln) &&
    lowestPln < firstPln
  )
}

/** "▲ 1,6%" pieces for a new price next to the saved one; undefined when they can't be compared. */
export function compareToSaved(saved: Money | undefined, now: Money): { direction: 'down' | 'up' | 'flat'; percent: string } | undefined {
  if (!saved || saved.currency !== now.currency || saved.amount === 0) return undefined
  const difference = now.amount - saved.amount
  const percent = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 1 }).format((Math.abs(difference) / saved.amount) * 100)
  return { direction: difference < 0 ? 'down' : difference > 0 ? 'up' : 'flat', percent }
}
