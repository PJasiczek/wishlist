import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { manualReason, money, offerState, priceSource, productInfo } from './validators'
import { productSize } from './lib/sizes'

export default defineSchema({
  categories: defineTable({
    name: v.string(),
    normalizedName: v.string(),
  }).index('by_name', ['normalizedName']),
  perfumes: defineTable({
    url: v.string(),
    name: v.string(),
    brand: v.optional(v.string()),
    volume: v.string(),
    imageUrl: v.optional(v.string()),
    pricePln: v.optional(v.number()),
    priceSource: v.union(v.literal('page'), v.literal('manual')),
    checkedAt: v.number(),
    rank: v.number(),
    removed: v.boolean(),
  }).index('by_url', ['url']).index('by_removed_rank', ['removed', 'rank']),

  products: defineTable({
    ...productInfo.fields,
    size: v.optional(productSize),
    categoryId: v.optional(v.id('categories')),
    // Place in "My order", highest first. Until a product is moved, _creationTime stands in.
    position: v.optional(v.number()),
    // Manual choice takes precedence; imageUrl remains the original shop image.
    photo: v.optional(v.union(
      v.object({ kind: v.literal('file'), storageId: v.id('_storage') }),
      v.object({ kind: v.literal('url'), url: v.string() }),
    )),
    // Denormalised from price checks (PLN grosze) so the list needs no history scan.
    lowestPln: v.optional(v.number()),
    lowestOfferId: v.optional(v.id('offers')),
    lowestEverPln: v.optional(v.number()),
    firstPln: v.optional(v.number()),
    targetPln: v.optional(v.number()), // alert when the lowest price reaches it
    // "Buying next": place on the list, lowest first. Unset when the product is not on it.
    buyRank: v.optional(v.number()),
    savedPln: v.optional(v.number()), // money set aside (grosze); kept when it leaves the list
  }).index('by_category', ['categoryId']).index('by_buy_rank', ['buyRank']),

  // One row per shop page tracked for a product.
  offers: defineTable({
    productId: v.id('products'),
    shop: v.string(), // hostname without "www.", e.g. "centrumrowerowe.pl"
    country: v.optional(v.string()), // from the domain, e.g. "PL", "DE"
    url: v.string(),
    price: v.optional(money), // last known price, in the shop's currency
    priceSource,
    inStock: v.optional(v.boolean()),
    state: v.optional(offerState),
    checkedAt: v.number(), // last check, failed ones included
    readAt: v.optional(v.number()), // last time the price was read or entered
    failures: v.optional(v.number()), // failed daily checks in a row
    manualReason: v.optional(manualReason), // unknown for offers saved before this field
  })
    .index('by_product', ['productId'])
    .index('by_url', ['url'])
    .index('by_shop', ['shop']),

  // Shops saved in the Shops tab. `host` matches offers.shop, which links them to tracked products.
  shopCategories: defineTable({
    name: v.string(),
    normalizedName: v.string(),
  }).index('by_name', ['normalizedName']),
  shops: defineTable({
    url: v.string(),
    host: v.string(), // shopFromUrl(url): one entry per shop
    country: v.optional(v.string()),
    name: v.string(),
    note: v.optional(v.string()),
    iconUrl: v.optional(v.string()), // declared by the shop's page; read after each save
    categoryId: v.optional(v.id('shopCategories')),
  })
    .index('by_host', ['host'])
    .index('by_category', ['categoryId']),

  // One row per product per check: a point on the price history chart.
  priceChecks: defineTable({
    productId: v.id('products'),
    checkedAt: v.number(),
    lowestPln: v.number(),
    offerId: v.id('offers'),
  }).index('by_product_time', ['productId', 'checkedAt']),

  // Good news found by a price check, shown on the Updates page.
  alerts: defineTable({
    productId: v.id('products'),
    shop: v.string(),
    kind: v.union(v.literal('drop'), v.literal('target'), v.literal('stock')),
    pln: v.optional(v.number()),
    previousPln: v.optional(v.number()),
    seen: v.boolean(),
  })
    .index('by_seen', ['seen'])
    .index('by_product', ['productId']),

  // Average NBP rates (table A), refreshed before each daily price check.
  rates: defineTable({
    currency: v.string(), // ISO 4217, e.g. "EUR"
    plnPerUnit: v.number(),
    date: v.string(), // NBP table date, e.g. "2026-10-23"
  }).index('by_currency', ['currency']),
})
