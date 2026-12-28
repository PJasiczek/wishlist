import { describe, expect, it } from 'vitest'
import { monthStarts, niceTicks, priceTicks, scale, stepPath } from './chart'

describe('niceTicks', () => {
  it('covers the range with round steps', () => {
    expect(niceTicks(1150, 1460)).toEqual([1100, 1200, 1300, 1400, 1500])
  })

  it('always ends at or above the maximum', () => {
    expect(niceTicks(119900, 144900).at(-1)).toBe(150000)
  })

  it('pads a flat range so a single price still gets an axis', () => {
    const ticks = niceTicks(5999, 5999)
    expect(ticks[0]).toBeLessThan(5999)
    expect(ticks.at(-1)).toBeGreaterThan(5999)
  })
})

describe('priceTicks', () => {
  it('keeps a target outside the price range on the axis', () => {
    expect(priceTicks([949, 1069], 700)[0]).toBeLessThanOrEqual(700)
    expect(priceTicks([949, 1069], 1200).at(-1)).toBeGreaterThanOrEqual(1200)
  })
})

describe('stepPath', () => {
  it('holds each value until the next point and runs to the end', () => {
    expect(stepPath([{ x: 0, y: 10 }, { x: 50, y: 20 }], 100)).toBe('M0 10H50V20H100')
  })
})

describe('scale', () => {
  it('maps linearly, including inverted ranges for y', () => {
    expect(scale(0, 10, 200, 0)(5)).toBe(100)
  })
})

describe('monthStarts', () => {
  const day = 24 * 60 * 60 * 1000
  const at = (month: number, date: number) => new Date(2026, month - 1, date).getTime()

  it('is empty when the range stays inside one month', () => {
    expect(monthStarts(at(12, 16), at(12, 28), day)).toEqual([])
  })

  it('leaves room for the dates at both ends', () => {
    expect(monthStarts(at(1, 28), at(4, 3), 7 * day)).toEqual([at(3, 1)])
  })

  it('skips months that would sit too close together', () => {
    expect(monthStarts(at(1, 1), at(7, 1), 45 * day)).toEqual([at(3, 1), at(5, 1)])
  })
})
