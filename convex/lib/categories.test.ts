import { describe, expect, it } from 'vitest'
import { categoryName } from './categories'

describe('category names', () => {
  it('normalizes Unicode, case and whitespace for duplicate detection', () => {
    expect(categoryName('  Ｈome   OFFICE ')).toEqual({ name: 'Home OFFICE', normalizedName: 'home office' })
    expect(categoryName('Cafe\u0301')).toEqual(categoryName('Café'))
    expect(categoryName('Do pracowni').name).toBe('Do pracowni')
  })
  it.each(['', '  ', 'a'.repeat(41), 'ALL   categories', ' Uncategorized ', 'hidden\u200bname'])('rejects invalid name %j', (name) => {
    expect(() => categoryName(name)).toThrow()
  })
  it('counts Unicode characters rather than UTF-16 units', () => {
    expect(categoryName('🧵'.repeat(40)).name).toBe('🧵'.repeat(40))
  })
})
