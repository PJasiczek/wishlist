import { isAtLowest, priceChange } from './price-change'

// Filter and sort options for the home list. They live in the URL (?filter=…&sort=…),
// so a view can be bookmarked; unknown values fall back to the defaults.
export const FILTERS = ['all', 'dropped', 'lowest'] as const
export const SORTS = ['added', 'drop', 'price'] as const
export type Filter = (typeof FILTERS)[number]
export type Sort = (typeof SORTS)[number]

export type ListSearch = { filter?: Filter; sort?: Sort; view?: 'perfumes' }

export function parseListSearch(search: Record<string, unknown>): ListSearch {
  return {
    ...(search.view === 'perfumes' ? { view: 'perfumes' as const } : {}),
    filter: FILTERS.find((f) => f !== 'all' && f === search.filter),
    sort: SORTS.find((s) => s !== 'added' && s === search.sort),
  }
}

type Listed = { _creationTime: number; firstPln?: number; lowestPln?: number; lowestEverPln?: number }

const matches: Record<Filter, (p: Listed) => boolean> = {
  all: () => true,
  dropped: (p) => priceChange(p)?.direction === 'down',
  lowest: isAtLowest,
}

export function countByFilter(products: Listed[]): Record<Filter, number> {
  return {
    all: products.length,
    dropped: products.filter(matches.dropped).length,
    lowest: products.filter(matches.lowest).length,
  }
}

/** Filters, then sorts. "drop" puts the biggest relative drop first; "price" is cheapest first. */
export function applyListView<T extends Listed>(products: T[], { filter = 'all', sort = 'added' }: ListSearch): T[] {
  const dropOf = (p: Listed) => {
    const change = priceChange(p)
    return change ? change.difference / (p.firstPln ?? 1) : 0
  }
  const compare: Record<Sort, (a: T, b: T) => number> = {
    added: (a, b) => b._creationTime - a._creationTime,
    drop: (a, b) => dropOf(a) - dropOf(b),
    price: (a, b) => (a.lowestPln ?? Infinity) - (b.lowestPln ?? Infinity),
  }
  return products.filter(matches[filter]).sort(compare[sort])
}
