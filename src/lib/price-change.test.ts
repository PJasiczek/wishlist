import { describe, expect, it } from 'vitest'
import { isAtLowest, priceChange } from './price-change'

describe('priceChange', () => {
  it('reports a drop as a rounded percentage', () => {
    expect(priceChange({ firstPln: 144900, lowestPln: 119900 })).toEqual({
      direction: 'down',
      percent: 17,
      difference: -25000,
    })
  })

  it('needs both prices', () => {
    expect(priceChange({ lowestPln: 100 })).toBeUndefined()
  })
})

describe('isAtLowest', () => {
  it('is true only below the starting price and at the lowest seen', () => {
    expect(isAtLowest({ firstPln: 1000, lowestPln: 900, lowestEverPln: 900 })).toBe(true)
    expect(isAtLowest({ firstPln: 1000, lowestPln: 1000, lowestEverPln: 1000 })).toBe(false)
    expect(isAtLowest({ firstPln: 1000, lowestPln: 950, lowestEverPln: 900 })).toBe(false)
  })
})
