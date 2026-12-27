import { describe, expect, it } from 'vitest'
import { applyListView, countByFilter, parseListSearch, positionAt, totalPlnByCategory } from './list-view'

const bike = { name: 'bike', _creationTime: 1, firstPln: 600000, lowestPln: 540000, lowestEverPln: 540000 } // −10%, lowest
const shoes = { name: 'shoes', _creationTime: 2, firstPln: 60000, lowestPln: 66000, lowestEverPln: 60000 } // +10%
const kettle = { name: 'kettle', _creationTime: 3, firstPln: 85000, lowestPln: 68000, lowestEverPln: 60000 } // −20%, not lowest
const names = (list: { name: string }[]) => list.map((p) => p.name)

describe('applyListView', () => {
  const all = [bike, shoes, kettle]

  it('shows newest first by default', () => {
    expect(names(applyListView(all, {}))).toEqual(['kettle', 'shoes', 'bike'])
  })

  it('filters to dropped and to lowest-since-added', () => {
    expect(names(applyListView(all, { filter: 'dropped' }))).toEqual(['kettle', 'bike'])
    expect(names(applyListView(all, { filter: 'lowest' }))).toEqual(['bike'])
  })

  it('sorts by biggest relative drop and by price', () => {
    expect(names(applyListView(all, { sort: 'drop' }))).toEqual(['kettle', 'bike', 'shoes'])
    expect(names(applyListView(all, { sort: 'price' }))).toEqual(['shoes', 'kettle', 'bike'])
  })

  it('narrows the list and its counts by how prices are updated', () => {
    const manual = { ...bike, lowestOffer: { priceSource: 'manual' as const } }
    const auto = { ...kettle, lowestOffer: { priceSource: 'page' as const, state: 'ok' as const } }
    expect(names(applyListView([manual, auto], { updates: 'manual' }))).toEqual(['bike'])
    expect(countByFilter([manual, auto], { updates: 'auto' })).toEqual({ all: 1, dropped: 1, lowest: 0 })
    expect(parseListSearch({ updates: 'nonsense' }).updates).toBeUndefined()
  })

  it('counts each filter', () => {
    expect(countByFilter(all)).toEqual({ all: 3, dropped: 2, lowest: 1 })
  })
})

describe('positionAt', () => {
  const shelf = [kettle, shoes, bike].map((product) => ({ ...product, _creationTime: product._creationTime * 1e12 }))
  const moved = { ...bike, name: 'moved', _creationTime: 9e12 }

  it.each([0, 1, 2, 3])('places a product at index %i in My order', (index) => {
    const result = applyListView([...shelf, { ...moved, position: positionAt(shelf, index) }], {})
    expect(names(result).indexOf('moved')).toBe(index)
  })

  it('leaves Recently added alone, and needs no position on an empty shelf', () => {
    expect(names(applyListView([...shelf, { ...moved, position: 0 }], { sort: 'added' }))[0]).toBe('moved')
    expect(positionAt([], 0)).toBeUndefined()
  })
})

describe('parseListSearch', () => {
  it('keeps known values and drops defaults and junk', () => {
    expect(parseListSearch({ filter: 'lowest', sort: 'price' })).toEqual({ filter: 'lowest', sort: 'price' })
    expect(parseListSearch({ filter: 'all', sort: 'nope' })).toEqual({ filter: undefined, sort: undefined })
  })
  it('keeps category IDs and rejects malformed URL values', () => {
    expect(parseListSearch({ category: 'category_123' }).category).toBe('category_123')
    expect(parseListSearch({ category: 'uncategorized' }).category).toBe('uncategorized')
    for (const category of [[], {}, 42, '', 'a b', 'a'.repeat(101)]) {
      expect(parseListSearch({ category }).category).toBeUndefined()
    }
  })
})

describe('category and price filters', () => {
  const all = [{ ...bike, categoryId: 'sport' }, { ...shoes, categoryId: 'sport' }, { ...kettle, categoryId: 'home' }]
  it('combines filters before sorting without mutating the collection', () => {
    expect(names(applyListView(all, { category: 'sport', filter: 'dropped', sort: 'price' }))).toEqual(['bike'])
    expect(names(applyListView(all, { category: 'sport', sort: 'price' }))).toEqual(['shoes', 'bike'])
    expect(names(all)).toEqual(['bike', 'shoes', 'kettle'])
  })
  it('counts price filters only inside the category, independent of the active price filter', () => {
    expect(countByFilter(all, { category: 'sport' })).toEqual({ all: 2, dropped: 1, lowest: 1 })
    expect(countByFilter(all, { category: 'missing' })).toEqual({ all: 0, dropped: 0, lowest: 0 })
  })
  it('keeps existing products available under Uncategorized', () => {
    expect(names(applyListView([...all, kettle], { category: 'uncategorized' }))).toEqual(['kettle'])
  })
})

describe('totalPlnByCategory', () => {
  it('sums current lowest prices per category and for the whole list, skipping unpriced', () => {
    const totals = totalPlnByCategory([
      { ...bike, categoryId: 'bikes' },
      { ...kettle, categoryId: 'bikes' },
      shoes,
      { _creationTime: 4, categoryId: 'bikes' },
    ])
    expect(Object.fromEntries(totals)).toEqual({ all: 674000, bikes: 608000, uncategorized: 66000 })
  })
})
