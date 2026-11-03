import { afterEach, describe, expect, it, vi } from 'vitest'
import { readPerfumePage } from './perfumeReader'

const url = 'https://perfumehub.pl/armani-absolutely-50-ml'
// Minimal structure of the AggregateOffer supplied by PerfumeHub, not a live price assertion.
const html = `<script type="application/ld+json">[{"@type":"Product","name":"Armani Absolutely 50 ml","brand":{"name":"Armani"},"offers":{"@type":"AggregateOffer","priceCurrency":"PLN","lowPrice":"263.00","highPrice":"529.00","offerCount":18}}]</script>`

afterEach(() => vi.unstubAllGlobals())

describe('PerfumeHub import', () => {
  it('reads the aggregate minimum in PLN for the selected product', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('User-agent: *\nDisallow: /click')).mockResolvedValueOnce(new Response(html))
    vi.stubGlobal('fetch', fetcher)
    expect(await readPerfumePage(url)).toMatchObject({ kind: 'full', product: { name: 'Armani Absolutely 50 ml', brand: 'Armani' }, price: { amount: 26300, currency: 'PLN' } })
    expect(fetcher).toHaveBeenLastCalledWith(url, expect.objectContaining({ redirect: 'manual' }))
  })
  it('does not fetch a product disallowed by robots', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('User-agent: *\nDisallow: /'))
    vi.stubGlobal('fetch', fetcher)
    expect(await readPerfumePage(url)).toMatchObject({ kind: 'blocked' })
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
  it('uses manual entry when a page redirects or requests fail', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(new Response('', { status: 302, headers: { location: 'http://localhost' } }))
    vi.stubGlobal('fetch', fetcher)
    expect(await readPerfumePage(url)).toMatchObject({ kind: 'blocked' })
    expect(fetcher).toHaveBeenCalledTimes(2)
    fetcher.mockRejectedValue(new Error('Timeout'))
    expect(await readPerfumePage(url)).toMatchObject({ kind: 'blocked' })
  })
  it('preserves metadata when no price is available', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('')).mockResolvedValueOnce(new Response('<title>Armani 50 ml</title>')))
    expect(await readPerfumePage(url)).toEqual({ kind: 'no-price', product: { name: 'Armani 50 ml' } })
  })
})
