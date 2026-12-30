import { describe, expect, it } from 'vitest'
import { buyingList, parseSavingsInput, searchProducts } from './buying'

describe('buyingList', () => {
  it('keeps only listed products, in buying order', () => {
    const list = buyingList([{ id: 'b', buyRank: 5 }, { id: 'off', savedPln: 100 }, { id: 'a', buyRank: 2 }])
    expect(list.map(({ product, number }) => [product.id, number])).toEqual([['a', 1], ['b', 2]])
  })
  it.each([
    { savedPln: undefined, lowestPln: 10000, leftPln: 10000, percent: 0 },
    { savedPln: 9999, lowestPln: 10000, leftPln: 1, percent: 99 },
    { savedPln: 12000, lowestPln: 10000, leftPln: 0, percent: 100 },
    { savedPln: 5000, lowestPln: undefined, leftPln: undefined, percent: 0 },
  ])('saved $savedPln of $lowestPln', ({ leftPln, percent, ...product }) => {
    expect(buyingList([{ ...product, buyRank: 1 }])[0]).toMatchObject({ leftPln, percent })
  })
})

describe('parseSavingsInput', () => {
  it.each([['200', 20000], ['1 200,50', 120050], ['-200', -20000], [' −50 ', -5000], ['0', undefined], ['', undefined], ['-', undefined], ['abc', undefined]])('%j → %j', (input, amount) => {
    expect(parseSavingsInput(input)).toBe(amount)
  })
})

describe('searchProducts', () => {
  const products = [{ name: 'Żółte buty Salomon', lowestOffer: { shop: 'footshop.pl' } }, { name: 'Lampa' }]
  it.each([['', 2], ['  ', 2], ['zolte', 1], ['SALOMON żół', 1], ['footshop', 1], ['lampa buty', 0]])('%j finds %i', (query, count) => {
    expect(searchProducts(products, query)).toHaveLength(count)
  })
})
