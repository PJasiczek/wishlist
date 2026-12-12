import { isAtLowest, priceChange } from './price-change'

// Filter and sort options for the home list. They live in the URL (?filter=…&sort=…),
// so a view can be bookmarked; unknown values fall back to the defaults.
export const FILTERS = ['all', 'dropped', 'lowest'] as const
export const SORTS = ['added', 'drop', 'price'] as const
export type Filter = (typeof FILTERS)[number]
export type Sort = (typeof SORTS)[number]

export type ListSearch = { filter?: Filter; sort?: Sort; view?: 'perfumes'; category?: string }

export function parseListSearch(search: Record<string, unknown>): ListSearch {
  return {
    ...(typeof search.category === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(search.category) ? { category: search.category } : {}),
    ...(search.view === 'perfumes' ? { view: 'perfumes' as const } : {}),
    filter: FILTERS.find((f) => f !== 'all' && f === search.filter),
    sort: SORTS.find((s) => s !== 'added' && s === search.sort),
  }
}

type Listed = { _creationTime: number; firstPln?: number; lowestPln?: number; lowestEverPln?: number; categoryId?: string }

export function inCategory<T extends Listed>(products: T[], category?: string): T[] {
  return category ? products.filter((product) => category === 'uncategorized' ? !product.categoryId : product.categoryId === category) : products
}

const matches: Record<Filter, (p: Listed) => boolean> = {
  all: () => true,
  dropped: (p) => priceChange(p)?.direction === 'down',
  lowest: isAtLowest,
}

export function countByFilter(items: Listed[], category?: string): Record<Filter, number> {
  const products = inCategory(items, category)
  return {
    all: products.length,
    dropped: products.filter(matches.dropped).length,
    lowest: products.filter(matches.lowest).length,
  }
}

/** Filters, then sorts. "drop" puts the biggest relative drop first; "price" is cheapest first. */
export function applyListView<T extends Listed>(products: T[], { filter = 'all', sort = 'added', category }: ListSearch): T[] {
  const dropOf = (p: Listed) => {
    const change = priceChange(p)
    return change ? change.difference / (p.firstPln ?? 1) : 0
  }
  const compare: Record<Sort, (a: T, b: T) => number> = {
    added: (a, b) => b._creationTime - a._creationTime,
    drop: (a, b) => dropOf(a) - dropOf(b),
    price: (a, b) => (a.lowestPln ?? Infinity) - (b.lowestPln ?? Infinity),
  }
  return inCategory(products, category).filter(matches[filter]).sort(compare[sort])
}

/**
 * Sum of current lowest prices (PLN grosze) per category id, with 'uncategorized' for
 * products without one and 'all' for the whole wishlist. Products without a price are skipped.
 */
export function totalPlnByCategory(products: Listed[]): Map<string, number> {
  const totals = new Map<string, number>([['all', 0]])
  for (const { categoryId = 'uncategorized', lowestPln = 0 } of products) {
    totals.set(categoryId, (totals.get(categoryId) ?? 0) + lowestPln)
    totals.set('all', (totals.get('all') ?? 0) + lowestPln)
  }
  return totals
}
