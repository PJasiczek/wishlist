import { describe, expect, it } from 'vitest'
import { compareToSaved, isAtLowest, priceChange } from './price-change'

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

describe('compareToSaved', () => {
  const pln = (amount: number) => ({ amount, currency: 'PLN' })
  it('gives the change to one decimal place', () => {
    expect(compareToSaved(pln(22245), pln(22600))).toEqual({ direction: 'up', percent: '1,6' })
    expect(compareToSaved(pln(10000), pln(10000))).toEqual({ direction: 'flat', percent: '0' })
  })
  it('does not compare different currencies', () => {
    expect(compareToSaved({ amount: 5000, currency: 'EUR' }, pln(22600))).toBeUndefined()
  })
})
