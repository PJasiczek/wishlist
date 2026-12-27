import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  countryFromUrl,
  normalizeUrl,
  parseDecimal,
  readIconUrl,
  readProductPage,
  readSiteName,
  suggestNameFromUrl,
} from './pageReader'

const fixture = (name: string) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')

const BIKE_URL = 'https://www.centrumrowerowe.pl/rower-gravel-orbea-terra-h45-1x-pd48587/?v_Id=261903'

describe('readProductPage', () => {
  it('reads name, price, EAN and image from JSON-LD (centrumrowerowe.pl)', () => {
    const reading = readProductPage(fixture('centrumrowerowe.html'), BIKE_URL)
    expect(reading).toMatchObject({
      kind: 'full',
      price: { amount: 599900, currency: 'PLN' },
      inStock: true,
      product: { name: 'Rower gravel ORBEA Terra H45 1X', ean: '8434446820083', descriptionLang: 'pl' },
    })
    expect(reading.kind === 'full' && reading.product.imageUrl).toMatch(/^https:\/\/www\.centrumrowerowe\.pl\/photo\//)
  })

  it('reads a numeric price (x-kom.pl)', () => {
    const reading = readProductPage(fixture('x-kom.html'), 'https://www.x-kom.pl/p/747460-sony.html')
    expect(reading).toMatchObject({
      kind: 'full',
      price: { amount: 94900, currency: 'PLN' },
      product: { name: 'Sony WH-1000XM5 Czarne', brand: 'Sony' },
    })
  })

  it('keeps the product but asks for a price when the page has none', () => {
    const html = `<html lang="de"><head>
      <meta property="og:title" content="Fellow Stagg EKG &amp; Wasserkocher">
      <meta property="og:image" content="/img/stagg.jpg">
    </head></html>`
    expect(readProductPage(html, 'https://shop.example.de/p/stagg')).toEqual({
      kind: 'no-price',
      product: {
        name: 'Fellow Stagg EKG & Wasserkocher',
        descriptionLang: 'de',
        imageUrl: 'https://shop.example.de/img/stagg.jpg',
      },
    })
  })

  // Structure of a Shoper product page (kropky.com, pancernik.eu).
  const shoper = (price: string) => `<title>Miska</title>
    <div itemscope itemtype="https://schema.org/Product"><h1 itemprop="name">Miska</h1>
      <div itemprop="offers" itemscope itemtype="https://schema.org/Offer">
        <link itemprop="availability" href="https://schema.org/OutOfStock" />
        ${price}<meta itemprop="priceCurrency" content="PLN">
      </div></div>
    <div itemscope itemtype="https://schema.org/Product">
      <div itemprop="offers" itemscope itemtype="https://schema.org/Offer"><span itemprop="price">5.00</span></div></div>`

  it('reads the price and availability from microdata', () => {
    expect(readProductPage(shoper('<span class="none" itemprop="price">\n 120.00\n </span>'), 'https://kropky.com/miska')).toMatchObject({
      kind: 'full', price: { amount: 12000, currency: 'PLN' }, inStock: false,
    })
  })

  it('never takes the price of a related product', () => {
    expect(readProductPage(shoper(''), 'https://kropky.com/miska').kind).toBe('no-price')
  })

  it('takes the sale price when the regular one is listed next to it', () => {
    const spec = (type: string, price: string) => ({ priceType: `https://schema.org/${type}`, price, priceCurrency: 'PLN' })
    const ld = { '@type': 'Product', name: 'Wanna', offers: [{ priceSpecification: [spec('ListPrice', '166.99'), spec('SalePrice', '133.59')] }] }
    expect(readProductPage(`<script type="application/ld+json">${JSON.stringify(ld)}</script>`, 'https://4fizjo.pl/wanna')).toMatchObject({
      kind: 'full', price: { amount: 13359, currency: 'PLN' },
    })
  })

  it('falls back to a name from the link when the page says nothing', () => {
    expect(readProductPage('<html></html>', BIKE_URL)).toEqual({
      kind: 'blocked',
      suggestedName: 'Rower gravel orbea terra h45 1x',
    })
  })
})

describe('suggestNameFromUrl', () => {
  it.each([
    [BIKE_URL, 'Rower gravel orbea terra h45 1x'],
    ['https://www.x-kom.pl/p/747460-sluchawki-sony-wh-1000xm5.html', 'Sluchawki sony wh 1000xm5'],
    ['https://www.komputronik.pl/product/762007/sony-wh-1000xm5-czarny.html', 'Sony wh 1000xm5 czarny'],
  ])('%s', (url, name) => expect(suggestNameFromUrl(url)).toBe(name))
})

describe('parseDecimal', () => {
  it.each([
    ['5999', 5999],
    ['5999.00', 5999],
    ['5 999,00 zł', 5999],
    ['5,999.00', 5999],
    ['1.299,99', 1299.99],
    ['1.299', 1299],
    [949, 949],
  ])('%s → %s', (input, expected) => expect(parseDecimal(input)).toBe(expected))

  it.each(['', 'abc', '0', '-5'])('rejects %j', (input) => expect(parseDecimal(input)).toBeUndefined())
})

describe('urls', () => {
  it('drops tracking parameters and the fragment but keeps the variant', () => {
    expect(normalizeUrl(`${BIKE_URL}&utm_source=x&gclid=1&gad_source=1&gbraid=0A#opinie`)).toBe(BIKE_URL)
  })

  it.each([
    ['https://allegro.pl/produkt/lampa?offerId=18&reco_id=d5&sid=34', 'https://allegro.pl/produkt/lampa?offerId=18'],
    ['https://www.empik.com/lampa,p1,p?mpShopId=7&gclsrc=aw.ds', 'https://www.empik.com/lampa,p1,p?mpShopId=7'],
    ['https://www.amazon.pl/dp/B0?tag=x&hvadid=1&th=1&psc=1', 'https://www.amazon.pl/dp/B0?th=1&psc=1'],
    ['https://notallegro.pl/p?sid=34', 'https://notallegro.pl/p?sid=34'],
  ])('keeps only the offer or variant on marketplaces: %s', (url, clean) => expect(normalizeUrl(url)).toBe(clean))

  it.each([
    ['https://www.x-kom.pl/p/1', 'PL'],
    ['https://www.amazon.de/dp/1', 'DE'],
    ['https://www.amazon.co.uk/dp/1', 'GB'],
    ['https://www.galaxus.com/p/1', undefined],
  ])('country of %s is %s', (url, country) => expect(countryFromUrl(url)).toBe(country))
})

describe('readIconUrl', () => {
  it('prefers apple-touch-icon, resolves relative links and keeps only https', () => {
    const html = '<link rel="shortcut icon" href="/favicon.ico"><link rel="apple-touch-icon" sizes="180x180" href="/img/touch.png">'
    expect(readIconUrl(html, 'https://www.bike24.com/de')).toBe('https://www.bike24.com/img/touch.png')
    expect(readIconUrl('<link rel="icon" href="/f.svg">', 'https://x-kom.pl/')).toBe('https://x-kom.pl/f.svg')
    expect(readIconUrl('<link rel="icon" href="http://cdn.example.com/f.ico">', 'https://a.pl/')).toBeUndefined()
  })
})

describe('readSiteName', () => {
  it('prefers og:site_name over the page title', () => {
    expect(readSiteName('<title>Rowery i części | Bike24</title><meta property="og:site_name" content="Bike24">')).toBe('Bike24')
    expect(readSiteName('<title> Rose Bikes &amp; more </title>')).toBe('Rose Bikes & more')
    expect(readSiteName('<p>no title</p>')).toBeUndefined()
  })
})
