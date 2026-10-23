import { describe, expect, it } from 'vitest'
import { niceTicks, scale, stepPath } from './chart'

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
