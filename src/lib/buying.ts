import { parseMoneyInput } from '@/lib/money'

type Saveable = { buyRank?: number; savedPln?: number; lowestPln?: number }

// Products on "Buying next", in buying order, with what is saved and still missing (grosze).
// Without a price nobody knows how much is missing, so leftPln stays undefined.
export function buyingList<T extends Saveable>(products: readonly T[]) {
  return products
    .filter((product) => product.buyRank !== undefined)
    .sort((a, b) => (a.buyRank ?? 0) - (b.buyRank ?? 0))
    .map((product, index) => {
      const { savedPln = 0, lowestPln } = product
      return {
        product,
        number: index + 1,
        savedPln,
        leftPln: lowestPln === undefined ? undefined : Math.max(0, lowestPln - savedPln),
        // Rounded down, so 100% always means the whole price.
        percent: lowestPln ? Math.min(100, Math.floor((savedPln / lowestPln) * 100)) : 0,
      }
    })
}

export type BuyingItem<T extends Saveable> = ReturnType<typeof buyingList<T>>[number]

// Like a price field, but a leading minus is allowed: "200,50" → 20050, "-200" → -20000.
export function parseSavingsInput(input: string): number | undefined {
  const [, minus, value] = /^\s*([-−–]?)(.*)$/s.exec(input) ?? []
  const amount = value && parseMoneyInput(value, 'PLN')?.amount
  return amount ? (minus ? -amount : amount) : undefined
}

// Ignores case and Polish diacritics, so "zolte" finds "Żółte".
const searchable = (text: string) => text.toLowerCase().replaceAll('ł', 'l').normalize('NFD').replace(/\p{M}/gu, '')

// Products whose name or cheapest shop contains every typed word, in any order.
export function searchProducts<T extends { name: string; lowestOffer?: { shop: string } }>(products: readonly T[], query: string): T[] {
  const words = searchable(query).split(/\s+/).filter(Boolean)
  return products.filter(({ name, lowestOffer }) => {
    const text = searchable(`${name} ${lowestOffer?.shop ?? ''}`)
    return words.every((word) => text.includes(word))
  })
}
