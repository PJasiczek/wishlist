import { describe, expect, it } from 'vitest'
import { filterShops, parseShopSearch } from './shop-view'

const shops = [
  { name: 'Bike24', host: 'bike24.com', categoryId: 'bikes' },
  { name: 'x-kom', host: 'x-kom.pl', note: 'Free shipping over 200 zł', categoryId: 'tech' },
  { name: 'Allegro', host: 'allegro.pl' },
]

describe('filterShops', () => {
  it('filters by category, Uncategorized and a query over name, host and note', () => {
    expect(filterShops(shops, { category: 'bikes' }).map((shop) => shop.name)).toEqual(['Bike24'])
    expect(filterShops(shops, { category: 'uncategorized' }).map((shop) => shop.name)).toEqual(['Allegro'])
    expect(filterShops(shops, { q: 'SHIPPING' }).map((shop) => shop.name)).toEqual(['x-kom'])
    expect(filterShops(shops, { q: '.pl', category: 'tech' }).map((shop) => shop.name)).toEqual(['x-kom'])
  })
})

describe('parseShopSearch', () => {
  it('drops malformed values', () => {
    expect(parseShopSearch({ category: '../x', q: '  ' })).toEqual({})
    expect(parseShopSearch({ category: 'abc_1', q: 'bike' })).toEqual({ category: 'abc_1', q: 'bike' })
  })
})
