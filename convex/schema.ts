import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { money, priceSource, productInfo } from './validators'

export default defineSchema({
  products: defineTable(productInfo),

  // One row per shop page tracked for a product.
  offers: defineTable({
    productId: v.id('products'),
    shop: v.string(), // hostname without "www.", e.g. "centrumrowerowe.pl"
    country: v.optional(v.string()), // from the domain, e.g. "PL", "DE"
    url: v.string(),
    price: v.optional(money),
    priceSource,
    inStock: v.optional(v.boolean()),
    checkedAt: v.number(),
  })
    .index('by_product', ['productId'])
    .index('by_url', ['url']),

  // Average NBP rates (table A), refreshed before each daily price check.
  rates: defineTable({
    currency: v.string(), // ISO 4217, e.g. "EUR"
    plnPerUnit: v.number(),
    date: v.string(), // NBP table date, e.g. "2026-10-23"
  }).index('by_currency', ['currency']),
})
