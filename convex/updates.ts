import { v } from 'convex/values'
import { mutation, query } from './_generated/server'
import { updateMode } from './lib/offerUpdates'
import { effectivePhoto } from './lib/productImages'

const SHOWN_ALERTS = 50

// Number on the bell in the sidebar.
export const unseenCount = query({
  args: {},
  handler: async (ctx) => (await ctx.db.query('alerts').withIndex('by_seen', (q) => q.eq('seen', false)).collect()).length,
})

// Newest price alerts first, seen ones included.
export const alerts = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query('alerts').order('desc').take(SHOWN_ALERTS)
    const joined = await Promise.all(rows.map(async (alert) => {
      const product = await ctx.db.get(alert.productId)
      return product && { ...alert, name: product.name, imageUrl: await effectivePhoto(ctx, product) }
    }))
    return joined.filter((alert) => alert !== null)
  },
})

// Offers that may need a check by hand. The page decides which ones do, because that
// depends on today's date and a query result is cached.
export const watchedOffers = query({
  args: {},
  handler: async (ctx) => {
    const offers = (await ctx.db.query('offers').collect()).filter((offer) => updateMode(offer) !== 'auto')
    const joined = await Promise.all(offers.map(async (offer) => {
      const product = await ctx.db.get(offer.productId)
      return product && { ...offer, name: product.name, imageUrl: await effectivePhoto(ctx, product) }
    }))
    return joined.filter((offer) => offer !== null)
  },
})

// Marks alerts up to the newest one on screen, so one arriving meanwhile stays new.
export const markSeen = mutation({
  args: { upTo: v.number() },
  handler: async (ctx, { upTo }) => {
    const unseen = await ctx.db.query('alerts').withIndex('by_seen', (q) => q.eq('seen', false).lte('_creationTime', upTo)).collect()
    await Promise.all(unseen.map((alert) => ctx.db.patch(alert._id, { seen: true })))
  },
})
