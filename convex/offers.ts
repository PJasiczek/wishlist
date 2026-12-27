import { ConvexError, v } from 'convex/values'
import { mutation, type MutationCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'
import { countryFromUrl, normalizeUrl, shopFromUrl, type Money } from './lib/pageReader'
import { recordCheck } from './prices'
import { money, priceSource } from './validators'

type NewOffer = {
  productId: Id<'products'>
  url: string
  price?: Money
  priceSource: 'page' | 'manual'
  inStock?: boolean
}

/** Inserts an offer unless its page is already tracked; returns the existing one's product then. */
export async function insertOffer(ctx: MutationCtx, offer: NewOffer) {
  const url = normalizeUrl(offer.url)
  const existing = await ctx.db
    .query('offers')
    .withIndex('by_url', (q) => q.eq('url', url))
    .first()
  if (existing) return { status: 'duplicate' as const, productId: existing.productId }
  await ctx.db.insert('offers', {
    ...offer,
    url,
    shop: shopFromUrl(url),
    country: countryFromUrl(url),
    checkedAt: Date.now(),
  })
  return { status: 'added' as const, productId: offer.productId }
}

// Adds another shop page to an existing product, then re-records the lowest price.
export const add = mutation({
  args: {
    productId: v.id('products'),
    url: v.string(),
    price: v.optional(money),
    priceSource,
    inStock: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const result = await insertOffer(ctx, args)
    if (result.status === 'added') await recordCheck(ctx, args.productId)
    return result
  },
})

// Sets a new price on an offer whose price is typed in by hand (the shop blocks reading or
// shows no price), or whose shop forbids automated reading; the latter becomes a manual
// offer. Other page-read offers are updated by the daily check instead.
export const updatePrice = mutation({
  args: { offerId: v.id('offers'), price: money },
  handler: async (ctx, { offerId, price }) => {
    const offer = await ctx.db.get(offerId)
    if (!offer) throw new ConvexError('This shop is no longer on the list.')
    if (offer.priceSource !== 'manual' && offer.state !== 'forbidden') throw new ConvexError('This price is read from the shop page.')
    await ctx.db.patch(offerId, { price, priceSource: 'manual', state: undefined, checkedAt: Date.now() })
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
