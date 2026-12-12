import { describe, expect, it } from 'vitest'
import { formatMoney, formatPriceInput, normalizePriceInput, parseMoneyInput } from './money'

// pl-PL groups thousands with a no-break space.
const nbsp = ' '

describe('formatMoney', () => {
  it.each([
    [{ amount: 599900, currency: 'PLN' }, '5999 PLN'],
    [{ amount: 1299950, currency: 'PLN' }, `12${nbsp}999,50 PLN`],
    [{ amount: 19890, currency: 'EUR' }, '198,90 EUR'],
    [{ amount: 4999, currency: 'USD' }, '49,99 USD'],
  ])('%o → %s', (money, text) => expect(formatMoney(money)).toBe(text))
})

describe('formatPriceInput', () => {
  it('writes minor units with a decimal comma', () => expect(formatPriceInput(599950)).toBe('5999,50'))
})

describe('normalizePriceInput', () => {
  it.each([
    ['5,999.00', '5999,00'],
    ['199.9', '199,90'],
    ['1.299,99 zł', '1299,99'],
  ])('%s → %s', (input, text) => expect(normalizePriceInput(input)).toBe(text))

  it('leaves text that is not a price alone', () => expect(normalizePriceInput('soon')).toBe('soon'))
})

describe('parseMoneyInput', () => {
  it('reads a Polish-formatted price into grosze', () => {
    expect(parseMoneyInput('5 999,99', 'PLN')).toEqual({ amount: 599999, currency: 'PLN' })
  })

  it('rejects text that is not a price', () => {
    expect(parseMoneyInput('soon', 'PLN')).toBeUndefined()
  })
})
