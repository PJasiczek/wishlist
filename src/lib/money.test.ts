import { describe, expect, it } from 'vitest'
import { formatMoney, parseMoneyInput } from './money'

describe('formatMoney', () => {
  it.each([
    [{ amount: 599900, currency: 'PLN' }, 'PLN 5,999'],
    [{ amount: 19890, currency: 'EUR' }, 'EUR 198.90'],
  ])('%o → %s', (money, text) => expect(formatMoney(money)).toBe(text))
})

describe('parseMoneyInput', () => {
  it('reads a Polish-formatted price into grosze', () => {
    expect(parseMoneyInput('5 999,99', 'PLN')).toEqual({ amount: 599999, currency: 'PLN' })
  })

  it('rejects text that is not a price', () => {
    expect(parseMoneyInput('soon', 'PLN')).toBeUndefined()
  })
})
