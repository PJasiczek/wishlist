import type { Id } from '../_generated/dataModel'

export type TrackedProduct = {
  productId: Id<'products'>
  name: string
  pln?: number // price at this shop, PLN grosze
  lowestHere: boolean // this shop has the product's lowest tracked price
}

// One entry per product, even when it has several offers from the same shop: the
// cheapest of them counts. Sorted by product name for the shop row's disclosure.
export function groupTracked(rows: TrackedProduct[]): TrackedProduct[] {
  const byProduct = new Map<Id<'products'>, TrackedProduct>()
  for (const row of rows) {
    const seen = byProduct.get(row.productId)
    if (!seen) {
      byProduct.set(row.productId, row)
      continue
    }
    const pln = Math.min(seen.pln ?? Infinity, row.pln ?? Infinity)
    byProduct.set(row.productId, { ...seen, pln: Number.isFinite(pln) ? pln : undefined, lowestHere: seen.lowestHere || row.lowestHere })
  }
  return [...byProduct.values()].sort((a, b) => a.name.localeCompare(b.name))
}
