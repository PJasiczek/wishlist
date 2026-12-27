import { describe, expect, it } from 'vitest'
import { CLOTHING_SIZES, sizeForCategory, sizeFromInput, sizeKind, validateSize } from './sizes'

describe('category sizes', () => {
  it('recognizes exact normalized category names, including the existing suggestion', () => {
    expect(sizeKind('  CLOTHING  ')).toBe('clothing')
    expect(sizeKind('Clothing & accessories')).toBe('clothing')
    expect(sizeKind('Shoes')).toBe('shoes')
    expect(sizeKind('Running shoes')).toBeUndefined()
    expect(sizeKind()).toBeUndefined()
  })
  it.each(CLOTHING_SIZES)('accepts clothing size %s', (value) => {
    expect(sizeFromInput(value, 'Clothing')).toEqual({ kind: 'clothing', value })
  })
  it.each(['20', '42', '42.5', '42,5', '50'])('accepts EU size %s', (value) => {
    expect(sizeFromInput(value, 'Shoes')).toMatchObject({ kind: 'shoes', system: 'EU' })
  })
  it.each(['19.5', '50.5', '42.3', 'no size', 'Infinity'])('rejects invalid shoe size %s', (value) => {
    expect(() => sizeFromInput(value, 'Shoes')).toThrow('EU shoe size')
  })
  it('distinguishes no selection from One Size and rejects wrong-category writes', () => {
    expect(sizeFromInput('', 'Clothing')).toBeUndefined()
    expect(sizeFromInput('', 'Shoes')).toBeUndefined()
    expect(sizeFromInput('M', 'Home')).toBeUndefined()
    expect(() => sizeFromInput('42', 'Clothing')).toThrow('clothing size')
    expect(() => validateSize({ kind: 'clothing', value: 'M' }, 'Shoes')).toThrow('category has changed')
    expect(() => validateSize({ kind: 'shoes', system: 'EU', value: Number.NaN }, 'Shoes')).toThrow('EU shoe size')
    expect(() => validateSize(undefined, 'Shoes')).not.toThrow()
  })
  it('keeps a size only when the product moves to a category of the same kind', () => {
    const size = { kind: 'clothing', value: 'M' } as const
    expect(sizeForCategory(size, 'Clothing & accessories')).toEqual(size)
    expect(sizeForCategory(size, 'Shoes')).toBeUndefined()
    expect(sizeForCategory(size, 'Uncategorized')).toBeUndefined()
    expect(sizeForCategory(undefined, 'Clothing')).toBeUndefined()
  })
})
