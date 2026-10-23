import { ConvexError, v } from 'convex/values'
import { mutation } from './_generated/server'
import { recordCheck } from './prices'
import { money } from './validators'

// Sets a new price on an offer whose price is typed in by hand (the shop blocks reading
// or shows no price). Page-read offers are updated by the daily check instead.
export const updatePrice = mutation({
  args: { offerId: v.id('offers'), price: money },
  handler: async (ctx, { offerId, price }) => {
    const offer = await ctx.db.get(offerId)
    if (!offer) throw new ConvexError('This shop is no longer on the list.')
    if (offer.priceSource !== 'manual') throw new ConvexError('This price is read from the shop page.')
    await ctx.db.patch(offerId, { price, checkedAt: Date.now() })
    await recordCheck(ctx, offer.productId)
  },
})

// Stops tracking one shop. The last shop can't be removed; remove the product instead.
// Past price checks that pointed at it stay in the history.
export const remove = mutation({
  args: { offerId: v.id('offers') },
  handler: async (ctx, { offerId }) => {
    const offer = await ctx.db.get(offerId)
    if (!offer) return
    const siblings = await ctx.db
      .query('offers')
      .withIndex('by_product', (q) => q.eq('productId', offer.productId))
      .collect()
    if (siblings.length <= 1) throw new ConvexError("This is the product's only shop. Remove the product instead.")
    await ctx.db.delete(offerId)
    await recordCheck(ctx, offer.productId)
  },
})
