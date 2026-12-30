import { describe, expect, it } from 'vitest'
import { confirmedAt, failedCheckPatch, isSurelyInStock, offerProblem, toCheckReason, updateMode } from './offerUpdates'

const DAY = 86_400_000
const now = 100 * DAY

describe('failedCheckPatch', () => {
  const failing = { state: 'unreadable' as const, checkedAt: 9, readAt: 5 }
  it('keeps the offer automatic until the third failure in a row', () => {
    expect(failedCheckPatch({ ...failing, failures: 1 }, 'blocked', true, now)).toEqual({ state: 'unreadable', checkedAt: now, readAt: 5, failures: 2 })
    expect(failedCheckPatch({ ...failing, failures: 2 }, 'blocked', true, now)).toMatchObject({ priceSource: 'manual', manualReason: 'blocked', failures: 3 })
  })
  it('does not count failures while we may be offline', () => {
    expect(failedCheckPatch({ ...failing, failures: 2 }, 'blocked', false, now)).toMatchObject({ failures: 2 })
  })
  it('remembers when the price was last read, if that is known', () => {
    expect(failedCheckPatch({ state: 'ok', checkedAt: 7 }, 'gone', true, now)).toMatchObject({ state: 'gone', readAt: 7 })
    expect(confirmedAt({ state: 'unreadable', checkedAt: 7 })).toBeUndefined()
  })
})

describe('toCheckReason', () => {
  const manual = { priceSource: 'manual' as const, checkedAt: now }
  it('lists manual prices from 14 days on', () => {
    expect(toCheckReason({ ...manual, checkedAt: now - 14 * DAY }, now)).toBe('old')
    expect(toCheckReason({ ...manual, checkedAt: now - 13 * DAY }, now)).toBeUndefined()
  })
  it('lists dead links and shops that kept failing, but not a single failure', () => {
    expect(toCheckReason({ priceSource: 'page', state: 'gone', checkedAt: now }, now)).toBe('gone')
    expect(toCheckReason({ ...manual, failures: 3 }, now)).toBe('failed')
    expect(toCheckReason({ priceSource: 'page', state: 'unreadable', failures: 1, checkedAt: now }, now)).toBeUndefined()
  })
})

describe('offerProblem', () => {
  it('puts a dead link before the last known stock', () => {
    expect(offerProblem({ state: 'gone', inStock: false })).toBe('gone')
    expect(offerProblem({ manualReason: 'gone', inStock: true })).toBe('gone')
    expect(offerProblem({ state: 'ok', inStock: false })).toBe('out-of-stock')
  })
  it('says nothing when the shop does not publish its stock', () => {
    expect(offerProblem({ state: 'ok' })).toBeUndefined()
  })
})

it('trusts stock only from a working automatic check', () => {
  expect(isSurelyInStock({ priceSource: 'page', state: 'ok', inStock: true })).toBe(true)
  expect(isSurelyInStock({ priceSource: 'page', state: 'ok' })).toBe(false)
  expect(isSurelyInStock({ priceSource: 'page', state: 'unreadable', inStock: true })).toBe(false)
  expect(isSurelyInStock({ priceSource: 'manual', inStock: true })).toBe(false)
})

it('tells automatic, failing and manual offers apart', () => {
  expect(updateMode({ priceSource: 'page' })).toBe('auto')
  expect(updateMode({ priceSource: 'page', state: 'unreadable' })).toBe('failing')
  expect(updateMode({ priceSource: 'manual', state: 'unreadable' })).toBe('manual')
})
