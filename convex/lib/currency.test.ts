import { describe, expect, it } from 'vitest'
import { parseNbpTable, toPln } from './currency'

describe('toPln', () => {
  const rates = new Map([['EUR', 4.27]])

  it('converts euros to grosze at the NBP rate', () => {
    expect(toPln({ amount: 19890, currency: 'EUR' }, rates)).toBe(84930)
  })

  it('passes PLN through and gives up on unknown currencies', () => {
    expect(toPln({ amount: 599900, currency: 'PLN' }, rates)).toBe(599900)
    expect(toPln({ amount: 100, currency: 'CHF' }, rates)).toBeUndefined()
  })
})

describe('parseNbpTable', () => {
  it('reads the table date and mid rates', () => {
    const json = [{ table: 'A', effectiveDate: '2026-10-23', rates: [{ code: 'EUR', mid: 4.2711 }] }]
    expect(parseNbpTable(json)).toEqual({ date: '2026-10-23', rates: [{ currency: 'EUR', plnPerUnit: 4.2711 }] })
  })

  it('rejects anything else', () => {
    expect(() => parseNbpTable({ status: 404 })).toThrow()
  })
})
