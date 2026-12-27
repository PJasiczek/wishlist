import { describe, expect, it } from 'vitest'
import { bookmarkHref, readSentPage } from './browser-button'

const hash = (value: unknown) => `#${encodeURIComponent(JSON.stringify(value))}`

describe('readSentPage', () => {
  it('reads the product and cleans the link', () => {
    const html = '<html lang="pl"><script type="application/ld+json">{"@type":"Product","name":"Płyn 100%","offers":{"price":"40.99","priceCurrency":"PLN"}}</script>'
    expect(readSentPage(hash({ url: 'https://shop.pl/p/1?utm_source=x#top', html }))).toEqual({
      url: 'https://shop.pl/p/1',
      reading: { kind: 'full', product: { name: 'Płyn 100%', descriptionLang: 'pl' }, price: { amount: 4099, currency: 'PLN' } },
    })
  })
  it.each(['', '#top', '#%', hash(null), hash({ url: 'https://shop.pl' }), hash({ url: 'javascript:alert(1)', html: '<title>x</title>' })])(
    'ignores %s', (value) => expect(readSentPage(value)).toBeUndefined(),
  )
})

it('builds a bookmark that is valid JavaScript', () => {
  const href = bookmarkHref('http://localhost:3000')
  const code = decodeURIComponent(href.replace(/^javascript:/, ''))
  expect(() => new Function(code)).not.toThrow()
  expect(code).toContain('("http://localhost:3000")')
})
