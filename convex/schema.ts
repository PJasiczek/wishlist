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
})
