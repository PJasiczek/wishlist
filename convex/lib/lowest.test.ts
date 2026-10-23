import { describe, expect, it } from 'vitest'
import { pickLowest } from './lowest'

describe('pickLowest', () => {
  const rates = new Map([['EUR', 4.27]])

  it('compares offers in PLN across currencies', () => {
    const offers = [
      { _id: 'x-kom', price: { amount: 94900, currency: 'PLN' } },
      { _id: 'amazon.de', price: { amount: 19890, currency: 'EUR' } }, // PLN 849.30
    ]
    expect(pickLowest(offers, rates)).toEqual({ offerId: 'amazon.de', pln: 84930 })
  })

  it('skips offers without a price or without a rate', () => {
    const offers = [{ _id: 'a' }, { _id: 'b', price: { amount: 100, currency: 'CHF' } }]
    expect(pickLowest(offers, rates)).toBeUndefined()
  })
})
