import { expect, it } from 'vitest'
import { isSuspicious, priceAlert } from './priceAlert'

it('alerts on drops of 5% or more', () => {
  expect(priceAlert(10000, 9500)).toBe('drop')
  expect(priceAlert(10000, 9501)).toBeUndefined()
  expect(priceAlert(10000, 12000)).toBeUndefined()
  expect(priceAlert(undefined, 9500)).toBeUndefined()
})

it('alerts once when the target price is crossed, however small the drop', () => {
  expect(priceAlert(10000, 9900, 9900)).toBe('target')
  expect(priceAlert(9900, 9800, 9900)).toBeUndefined()
})

it('flags a halved price as suspicious', () => {
  expect(isSuspicious(376358, 34400)).toBe(true)
  expect(isSuspicious(13200, 7600)).toBe(false)
})
