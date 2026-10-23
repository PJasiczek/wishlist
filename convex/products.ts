import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import { recordCheck } from './prices'
import { countryFromUrl, normalizeUrl, shopFromUrl } from './lib/pageReader'
import { money, priceSource, productInfo } from './validators'

// Every product with its offers, newest first. The list shows the first offer's price
// until daily checks add more shops and a PLN comparison.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query('products').order('desc').collect()
    return Promise.all(
      products.map(async (product) => ({
        ...product,
        offers: await ctx.db
          .query('offers')
          .withIndex('by_product', (q) => q.eq('productId', product._id))
          .collect(),
      })),
    )
  },
})

// Saves a product read from (or described for) one shop page. A page already on the
// list is not added twice; the caller gets the existing product back instead.
export const add = mutation({
  args: {
    url: v.string(),
    product: productInfo,
    price: v.optional(money),
    priceSource,
    inStock: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const url = normalizeUrl(args.url)
    const existing = await ctx.db
      .query('offers')
      .withIndex('by_url', (q) => q.eq('url', url))
      .first()
    if (existing) return { status: 'duplicate' as const, productId: existing.productId }

    const productId = await ctx.db.insert('products', args.product)
    await ctx.db.insert('offers', {
      productId,
      url,
      shop: shopFromUrl(url),
      country: countryFromUrl(url),
      price: args.price,
      priceSource: args.priceSource,
      inStock: args.inStock,
      checkedAt: Date.now(),
    })
    // The first point of the price history. Without a rate for the currency yet, fetch
    // rates first and record right after.
    if (!(await recordCheck(ctx, productId))) {
      await ctx.scheduler.runAfter(0, internal.prices.refreshRatesAndRecord, { productId })
    }
    return { status: 'added' as const, productId }
  },
})

// Deletes a product together with its offers and price history.
export const remove = mutation({
  args: { productId: v.id('products') },
  handler: async (ctx, { productId }) => {
    const offers = await ctx.db
      .query('offers')
      .withIndex('by_product', (q) => q.eq('productId', productId))
      .collect()
    const checks = await ctx.db
      .query('priceChecks')
      .withIndex('by_product_time', (q) => q.eq('productId', productId))
      .collect()
    await Promise.all([...offers, ...checks].map((row) => ctx.db.delete(row._id)))
    await ctx.db.delete(productId)
  },
})
