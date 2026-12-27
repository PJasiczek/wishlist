import { afterEach, describe, expect, it, vi } from 'vitest'
import { readShopPage } from './shopPage'

const URL_ = 'https://shop.example.pl/products/lampa'
const PRODUCT = '<script type="application/ld+json">{"@type":"Product","name":"Lampa","offers":{"price":"99","priceCurrency":"PLN"}}</script>'

// Answers robots.txt with `robots` and the page with `page`, as if served from `finalUrl`.
function stubShop({ robots = '', page = '', status = 200, finalUrl = URL_ }) {
  const fetcher = vi.fn(async (url: string) => {
    const isRobots = url.endsWith('/robots.txt')
    const response = new Response(isRobots ? robots : page, { status: isRobots ? 200 : status })
    Object.defineProperty(response, 'url', { value: isRobots ? url : finalUrl })
    return response
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}

afterEach(() => vi.unstubAllGlobals())

describe('readShopPage', () => {
  it('never requests a shop whose terms forbid bots', async () => {
    const fetcher = stubShop({ page: PRODUCT })
    expect(await readShopPage('https://www.outdoorzy.pl/materac')).toEqual({ kind: 'forbidden', suggestedName: 'Materac' })
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('does not request a page robots.txt disallows', async () => {
    const fetcher = stubShop({ robots: 'User-agent: *\nDisallow: /products/', page: PRODUCT })
    expect((await readShopPage(URL_)).kind).toBe('forbidden')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['a 404', { status: 404 }, 'gone'],
    ['a refusal', { status: 403 }, 'blocked'],
    ['a redirect to a category', { page: '<title>Lampy</title>', finalUrl: 'https://shop.example.pl/lampy' }, 'gone'],
    ['a language redirect without a price', { page: '<title>Lampa</title>', finalUrl: 'https://shop.example.pl/pl/products/lampa' }, 'no-price'],
    ['a renamed product with a price', { page: PRODUCT, finalUrl: 'https://shop.example.pl/products/lampa-2' }, 'full'],
  ])('reads %s', async (_name, shop, kind) => {
    stubShop(shop)
    expect((await readShopPage(URL_)).kind).toBe(kind)
  })
})
