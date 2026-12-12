// The Shops tab's view lives in the URL (/shops?category=…&q=…), so it can be bookmarked.
// category is a shop category id or "uncategorized"; no category means all shops.
export type ShopSearch = { category?: string; q?: string }

export function parseShopSearch(search: Record<string, unknown>): ShopSearch {
  return {
    ...(typeof search.category === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(search.category) ? { category: search.category } : {}),
    ...(typeof search.q === 'string' && search.q.trim() ? { q: search.q.slice(0, 100) } : {}),
  }
}

type Searchable = { name: string; host: string; note?: string; categoryId?: string }

// Shops in the selected category whose name, host or note contains the query (any case).
export function filterShops<T extends Searchable>(shops: T[], { category, q }: ShopSearch): T[] {
  const query = q?.trim().toLocaleLowerCase()
  return shops.filter((shop) =>
    (!category || (category === 'uncategorized' ? !shop.categoryId : shop.categoryId === category)) &&
    (!query || [shop.name, shop.host, shop.note ?? ''].some((text) => text.toLocaleLowerCase().includes(query))),
  )
}
