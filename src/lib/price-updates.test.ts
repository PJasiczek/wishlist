import { describe, expect, it } from 'vitest'
import { daysAgo, describeUpdates, lastPriceLabel } from './price-updates'

const now = new Date(2026, 11, 27, 9).getTime()
const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime()

it('counts calendar days', () => {
  expect(daysAgo(at(27, 1), now)).toBe('today')
  expect(daysAgo(at(26, 23), now)).toBe('yesterday')
  expect(daysAgo(at(6), now)).toBe('21 days ago')
})

it('dates the last price only when the date is known', () => {
  expect(lastPriceLabel({ priceSource: 'page', state: 'gone', readAt: at(12), checkedAt: now })).toBe('Last price from 12 Dec 2026')
  expect(lastPriceLabel({ priceSource: 'page', state: 'gone', checkedAt: now })).toBe('Last known price')
})

describe('describeUpdates', () => {
  it('says when an automatic price was checked', () => {
    expect(describeUpdates({ priceSource: 'page', state: 'ok', checkedAt: at(27, 6) }, now)).toEqual({ mode: 'auto', label: 'Automatic', detail: 'Checked today' })
  })
  it('says how a failing one fails', () => {
    expect(describeUpdates({ priceSource: 'page', state: 'unreadable', failures: 2, checkedAt: now }, now).detail).toBe('Failed 2 times in a row')
    expect(describeUpdates({ priceSource: 'page', state: 'gone', failures: 2, checkedAt: now }, now).detail).toBe('Link no longer works')
  })
  it('dates a manual price by when it was last confirmed, not by a failed check', () => {
    expect(describeUpdates({ priceSource: 'manual', manualReason: 'blocked', readAt: at(6), checkedAt: now }, now))
      .toEqual({ mode: 'manual', label: 'Manual · 21 days ago', detail: 'Shop blocks automatic checks' })
  })
})
