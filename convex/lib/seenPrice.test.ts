import { describe, expect, it } from 'vitest'
import { seenPricePatch } from './seenPrice'

const price = { amount: 22600, currency: 'PLN' }

describe('seenPricePatch', () => {
  it('clears a failed daily check once the page was read in the browser', () => {
    expect(seenPricePatch({ priceSource: 'page', state: 'unreadable', failures: 2 }, { price, priceSource: 'page', inStock: true }, 5))
      .toEqual({ price, inStock: true, priceSource: 'page', state: 'ok', checkedAt: 5, readAt: 5, failures: 2 })
  })
  it('keeps manual offers out of the daily check', () => {
    expect(seenPricePatch({ priceSource: 'manual' }, { price, priceSource: 'page' }, 5)).toMatchObject({ priceSource: 'manual', state: undefined })
  })
  it('takes an offer off the "To check" list', () => {
    expect(seenPricePatch({ priceSource: 'manual', failures: 3, manualReason: 'gone' }, { price, priceSource: 'page' }, 5))
      .toMatchObject({ failures: undefined, manualReason: undefined, readAt: 5 })
  })
  it('never makes a shop that forbids bots checkable', () => {
    expect(seenPricePatch({ priceSource: 'page', state: 'forbidden' }, { price, priceSource: 'page' }, 5)).toMatchObject({ priceSource: 'page', state: 'forbidden' })
  })
  it('makes the offer manual when the price was typed', () => {
    expect(seenPricePatch({ priceSource: 'page', state: 'ok' }, { price, priceSource: 'manual' }, 5)).toMatchObject({ priceSource: 'manual', state: undefined })
  })
})
