// How a product's lowest price moved since it was added. Shared by cards, filters and sort.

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
