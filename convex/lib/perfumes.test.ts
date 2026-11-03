import { describe, expect, it } from 'vitest'
import { moveItem, perfumeUrl, sameMembers, volumeFromUrl } from './perfumes'

const product = 'https://perfumehub.pl/armani-stronger-with-you-absolutely-50-ml'

describe('PerfumeHub links', () => {
  it('canonicalizes tracking, fragments, www and trailing slashes', () => {
    expect(perfumeUrl(`${product}/?utm_source=wishlist#offers`)).toBe(product)
    expect(perfumeUrl(product.replace('perfumehub', 'www.perfumehub'))).toBe(product)
    expect(volumeFromUrl(product)).toBe('50 ml')
  })
  it.each(['https://perfumehub.pl.evil.test/item-50-ml', 'http://perfumehub.pl/item-50-ml', 'https://perfumehub.pl:8080/item-50-ml', 'https://user:pass@perfumehub.pl/item-50-ml', 'https://perfumehub.pl/', 'https://perfumehub.pl/robots.txt', 'https://localhost/item-50-ml', 'javascript:alert(1)'])('rejects unsupported URL %s', (url) => {
    expect(() => perfumeUrl(url)).toThrow()
  })
})

describe('purchase order', () => {
  it('moves in both directions without modifying the saved order', () => {
    const items = ['a', 'b', 'c', 'd']
    expect(moveItem(items, 0, 3)).toEqual(['b', 'c', 'd', 'a'])
    expect(moveItem(items, 3, 1)).toEqual(['a', 'd', 'b', 'c'])
    expect(items).toEqual(['a', 'b', 'c', 'd'])
    expect(moveItem(items, -1, 2)).toEqual(items)
  })
  it('rejects duplicate, missing and concurrently added IDs', () => {
    expect(sameMembers(['a', 'b'], ['b', 'a'])).toBe(true)
    expect(sameMembers(['a', 'b'], ['a', 'a'])).toBe(false)
    expect(sameMembers(['a', 'b'], ['a'])).toBe(false)
    expect(sameMembers(['a', 'b'], ['a', 'c'])).toBe(false)
  })
})
