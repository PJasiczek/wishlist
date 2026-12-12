import { ConvexError, v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import { toPln } from './lib/currency'
import { groupTracked, type TrackedProduct } from './lib/shopLinks'
import { saveShop } from './lib/shops'
import { loadRates } from './rates'

// Saved shops and tracked offers share the host (shops.host = offers.shop).

// For the Shops tab: the products tracked at each saved shop.
export const tracked = query({
  args: {},
  handler: async (ctx) => {
    const [shops, rates] = await Promise.all([ctx.db.query('shops').collect(), loadRates(ctx)])
    const entries = await Promise.all(shops.map(async (shop) => {
      const offers = await ctx.db.query('offers').withIndex('by_shop', (q) => q.eq('shop', shop.host)).collect()
      const rows = await Promise.all(offers.map(async (offer): Promise<TrackedProduct | null> => {
        const product = await ctx.db.get(offer.productId)
        if (!product) return null
        return {
          productId: product._id,
          name: product.name,
          pln: offer.price && toPln(offer.price, rates),
          lowestHere: product.lowestOfferId === offer._id,
        }
      }))
      return { shopId: shop._id, products: groupTracked(rows.filter((row) => row !== null)) }
    }))
    return entries
  },
})

// For the product page: every saved shop with its category name, to tag offers and
// list the shops that don't track the product yet.
export const saved = query({
  args: {},
  handler: async (ctx) => {
    const [shops, categories] = await Promise.all([ctx.db.query('shops').collect(), ctx.db.query('shopCategories').collect()])
    const categoryName = new Map(categories.map((category) => [category._id, category.name]))
    return shops
      .map((shop) => ({ _id: shop._id, name: shop.name, host: shop.host, url: shop.url, categoryName: shop.categoryId && categoryName.get(shop.categoryId) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  },
})

// "Save to Shops" on an offer: saves the offer's shop home page, named after its host,
// without a category. Saving a shop that is already saved does nothing.
export const saveFromOffer = mutation({
  args: { offerId: v.id('offers') },
  handler: async (ctx, { offerId }) => {
    const offer = await ctx.db.get(offerId)
    if (!offer) throw new ConvexError('This shop is no longer on the list.')
    const existing = await ctx.db.query('shops').withIndex('by_host', (q) => q.eq('host', offer.shop)).first()
    if (existing) return existing._id
    const id = await saveShop(ctx, { url: `${new URL(offer.url).origin}/`, name: offer.shop })
    await ctx.scheduler.runAfter(0, internal.shops.readIcon, { id })
    return id
  },
})
