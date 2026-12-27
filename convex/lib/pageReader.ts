// Reads product data from a shop's product page HTML. Pure functions only, so the
// reader is tested against saved pages (see ./fixtures) and runs in any Convex runtime.
//
// Order of sources: schema.org Product JSON-LD (most shops add it for Google), then
// Open Graph tags, then <title>. Images prefer og:image, which shops size for sharing.
// Prices come only from JSON-LD, product:price tags or schema.org microdata; guessing a
// price from visible text is not worth the wrong answers.

export type Money = { amount: number; currency: string } // amount in minor units

export type ProductInfo = {
  name: string
  brand?: string
  description?: string
  descriptionLang?: string
  imageUrl?: string
  ean?: string
}

export type PageReading =
  | { kind: 'full'; product: ProductInfo; price: Money; inStock?: boolean }
  | { kind: 'no-price'; product: ProductInfo }
  | { kind: 'blocked'; suggestedName: string }

type Json = string | number | boolean | null | Json[] | { [key: string]: Json }
type JsonObject = { [key: string]: Json }

export function readProductPage(html: string, pageUrl: string): PageReading {
  const ld = findJsonLdProduct(html)
  const meta = (key: string) => readMeta(html, key)

  const name = text(ld?.name) ?? meta('og:title') ?? readTitle(html)
  if (!name) return { kind: 'blocked', suggestedName: suggestNameFromUrl(pageUrl) }

  const product = withoutUndefined({
    name,
    brand: text(ld?.brand) ?? text(asObject(ld?.brand)?.name),
    description: stripTags(text(ld?.description) ?? meta('og:description') ?? meta('description')),
    descriptionLang: html.match(/<html[^>]*\blang=["']([a-z]{2})/i)?.[1]?.toLowerCase(),
    imageUrl: absoluteUrl(meta('og:image') ?? firstImage(ld?.image), pageUrl),
    ean: readEan(ld),
  })

  const offer = firstOffer(ld?.offers)
  const specification = currentPriceSpecification(offer?.priceSpecification)
  const microdata = readMicrodataOffer(html)
  const amount =
    parseDecimal(offer?.price ?? offer?.lowPrice ?? specification?.price) ??
    parseDecimal(meta('product:price:amount') ?? meta('og:price:amount')) ??
    parseDecimal(microdata?.price)
  const currency =
    text(offer?.priceCurrency) ??
    text(specification?.priceCurrency) ??
    meta('product:price:currency') ??
    meta('og:price:currency') ??
    microdata?.currency

  if (amount === undefined || !currency) return { kind: 'no-price', product }

  const availability = text(offer?.availability) ?? microdata?.availability
  return withoutUndefined({
    kind: 'full' as const,
    product,
    price: { amount: Math.round(amount * 100), currency: currency.toUpperCase() },
    inStock: availability ? /InStock|LimitedAvailability|OnlineOnly/i.test(availability) : undefined,
  })
}

/** A shop's own name from its home page: og:site_name, else <title>. */
export function readSiteName(html: string): string | undefined {
  return readMeta(html, 'og:site_name') ?? readTitle(html)
}

/** The page's own icon as an absolute https URL: apple-touch-icon (larger), else rel="icon". */
export function readIconUrl(html: string, pageUrl: string): string | undefined {
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map((match) => match[0])
  const href = (rel: RegExp) => {
    const tag = links.find((link) => rel.test(link.match(/\brel=["']([^"']+)["']/i)?.[1] ?? ''))
    const value = tag?.match(/\bhref=["']([^"']+)["']/i)?.[1]
    return value && absoluteUrl(decodeEntities(value), pageUrl)
  }
  const icon = href(/(^|\s)apple-touch-icon(-precomposed)?(\s|$)/i) ?? href(/(^|\s)icon(\s|$)/i)
  return icon?.startsWith('https:') ? icon : undefined
}

/** "rower-gravel-orbea-terra-h45-1x-pd48587" → "Rower gravel orbea terra h45 1x" */
export function suggestNameFromUrl(pageUrl: string): string {
  const url = new URL(pageUrl)
  const segment = url.pathname.split('/').filter(Boolean).at(-1) ?? url.hostname
  const words = decodeURIComponent(segment)
    .replace(/\.(html?|php|aspx?)$/i, '')
    .split(/[-_+\s]+/)
    .filter((word) => word && !/^(p|pd|id|art|sku)?\d{4,}$/i.test(word))
  const name = words.join(' ')
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : url.hostname
}

// Added by ad networks, price comparison sites and Shopify search; never part of the product.
const TRACKING_PARAM =
  /^(utm_.*|gad_.*|btp_.*|gclid|gclsrc|kgclid|dclid|gbraid|wbraid|fbclid|msclkid|ttclid|srsltid|ceneo_cid|dd_referrer|_gl|_pos|_sid|_ss)$/i

// Marketplaces add their own tracking names, so there we list what to keep instead:
// the seller's offer or the variant.
const MARKETPLACE_PARAMS: [host: RegExp, keep: string[]][] = [
  [/(^|\.)allegro\.pl$/, ['offerId']],
  [/(^|\.)empik\.com$/, ['mpShopId']],
  [/(^|\.)amazon\.[a-z.]+$/, ['th', 'psc']],
]

/** Drops the fragment and tracking parameters so the same page is recognised twice. */
export function normalizeUrl(pageUrl: string): string {
  const url = new URL(pageUrl)
  url.hash = ''
  const keep = MARKETPLACE_PARAMS.find(([host]) => host.test(url.hostname))?.[1]
  for (const key of [...url.searchParams.keys()]) {
    if (keep ? !keep.includes(key) : TRACKING_PARAM.test(key)) url.searchParams.delete(key)
  }
  return url.toString()
}

export function shopFromUrl(pageUrl: string): string {
  return new URL(pageUrl).hostname.replace(/^www\./, '')
}

/** Two-letter country from the domain ("x-kom.pl" → "PL"); undefined for .com, .eu and the like. */
export function countryFromUrl(pageUrl: string): string | undefined {
  const tld = new URL(pageUrl).hostname.split('.').at(-1)?.toUpperCase()
  if (!tld || tld.length !== 2 || tld === 'EU') return undefined
  return tld === 'UK' ? 'GB' : tld
}

/**
 * Accepts prices the way people and shops write them: "5999", "5 999,00", "5,999.00", "1.299,99".
 * Returns the value in major units, or undefined if it isn't a positive number.
 */
export function parseDecimal(value: Json | undefined): number | undefined {
  if (typeof value === 'number') return value > 0 ? value : undefined
  if (typeof value !== 'string' || value.trim().startsWith('-')) return undefined
  let s = value.replace(/[^\d.,]/g, '')
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  const decimalAt = Math.max(lastComma, lastDot)
  // A separator followed by exactly 1–2 digits is decimal; anything else groups thousands.
  if (decimalAt !== -1 && s.length - decimalAt - 1 <= 2) {
    s = s.slice(0, decimalAt).replace(/[.,]/g, '') + '.' + s.slice(decimalAt + 1)
  } else {
    s = s.replace(/[.,]/g, '')
  }
  const n = Number(s)
  return s && Number.isFinite(n) && n > 0 ? n : undefined
}

function findJsonLdProduct(html: string): JsonObject | undefined {
  for (const match of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const found = findProduct(JSON.parse(match[1].trim()))
      if (found) return found
    } catch {
      // Some shops ship broken JSON-LD; skip that block and keep looking.
    }
  }
  return undefined
}

function findProduct(node: Json): JsonObject | undefined {
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findProduct(item)
      if (found) return found
    }
    return undefined
  }
  if (!node || typeof node !== 'object') return undefined
  const type = node['@type']
  if (type === 'Product' || (Array.isArray(type) && type.includes('Product'))) return node
  for (const value of Object.values(node)) {
    const found = findProduct(value)
    if (found) return found
  }
  return undefined
}

function firstOffer(offers: Json | undefined): JsonObject | undefined {
  const offer = Array.isArray(offers) ? offers[0] : offers
  const object = asObject(offer)
  // AggregateOffer nests the real offers one level down but usually carries lowPrice itself.
  return object && object.lowPrice === undefined && object.offers ? firstOffer(object.offers) : object
}

// Some shops list the regular and the sale price side by side; the sale price is the one you pay.
function currentPriceSpecification(value: Json | undefined): JsonObject | undefined {
  if (!Array.isArray(value)) return asObject(value)
  const entries = value.map(asObject).filter((entry) => entry !== undefined)
  const isType = (entry: JsonObject, type: string) => text(entry.priceType)?.endsWith(type) ?? false
  return entries.find((entry) => isType(entry, 'SalePrice')) ?? entries.find((entry) => !isType(entry, 'ListPrice')) ?? entries[0]
}

// The first Offer inside the page's first microdata Product (Shoper shops use this instead
// of JSON-LD). Stops at the next Product, so related products can't lend their price.
function readMicrodataOffer(html: string) {
  const [, product] = html.split(/itemtype=["']https?:\/\/schema\.org\/Product["']/i)
  const [, offer] = product?.split(/itemtype=["']https?:\/\/schema\.org\/Offer["']/i) ?? []
  if (!offer) return undefined
  const prop = (name: string) => {
    const match = offer.match(new RegExp(`<[^>]*\\bitemprop=["']${name}["'][^>]*>([^<]*)`, 'i'))
    return match?.[0].match(/\b(?:content|href)=["']([^"']+)["']/i)?.[1] ?? match?.[1].trim()
  }
  return { price: prop('price'), currency: prop('priceCurrency'), availability: prop('availability') }
}

function firstImage(image: Json | undefined): string | undefined {
  if (Array.isArray(image)) return firstImage(image[0])
  return text(image) ?? text(asObject(image)?.url)
}

function readEan(ld: JsonObject | undefined): string | undefined {
  for (const key of ['gtin13', 'gtin', 'gtin14', 'gtin12', 'gtin8', 'ean']) {
    const digits = (text(ld?.[key]) ?? '').replace(/\D/g, '')
    if (digits.length >= 8) return digits
  }
  return undefined
}

function readMeta(html: string, key: string): string | undefined {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0]
    const name = tag.match(/\b(?:property|name|itemprop)=["']([^"']+)["']/i)?.[1]
    if (name?.toLowerCase() !== key) continue
    const content = tag.match(/\bcontent=["']([^"']*)["']/i)?.[1]
    if (content) return decodeEntities(content).trim()
  }
  return undefined
}

function readTitle(html: string): string | undefined {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]
  return title ? decodeEntities(title).trim() || undefined : undefined
}

function absoluteUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined
  try {
    return new URL(value, base).toString()
  } catch {
    return undefined
  }
}

function stripTags(value: string | undefined): string | undefined {
  const plain = value
    ? decodeEntities(value.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
    : undefined
  return plain || undefined
}

function decodeEntities(value: string): string {
  return value
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
}

function text(value: Json | undefined): string | undefined {
  if (typeof value === 'number') return String(value)
  return typeof value === 'string' && value.trim() ? decodeEntities(value.trim()) : undefined
}

function asObject(value: Json | undefined): JsonObject | undefined {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : undefined
}

// Convex values can't hold undefined, so optional fields are dropped instead.
function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as T
}
