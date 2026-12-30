import { ConvexError, v } from 'convex/values'
import { internalMutation, mutation, query, type MutationCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'
import { countryFromUrl, normalizeUrl, shopFromUrl, type Money } from './lib/pageReader'
import { confirmedAt, type ManualReason } from './lib/offerUpdates'
import { effectivePhoto } from './lib/productImages'
import { seenPricePatch } from './lib/seenPrice'
import { recordCheck } from './prices'
import { assertPublicHttpUrl } from './lib/shopPage'
import { manualReason, money, priceSource } from './validators'

type NewOffer = {
  productId: Id<'products'>
  url: string
  price?: Money
  priceSource: 'page' | 'manual'
  manualReason?: ManualReason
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
    readAt: Date.now(),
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
    manualReason: v.optional(manualReason),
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
    await ctx.db.patch(offerId, {
      // A typed price says nothing about stock, and nothing would clear an old "Out of stock".
      price, priceSource: 'manual', inStock: undefined, state: undefined, checkedAt: Date.now(), readAt: Date.now(), failures: undefined,
      manualReason: offer.state === 'forbidden' ? 'forbidden' : offer.manualReason,
    })
    await recordCheck(ctx, offer.productId)
  },
})

// Points an offer at a new page when its link died. The price stays until it's read or
// entered again; prices.tryAutomatic is called right after to find out which it will be.
export const replaceUrl = mutation({
  args: { offerId: v.id('offers'), url: v.string() },
  handler: async (ctx, args) => {
    const offer = await ctx.db.get(args.offerId)
    if (!offer) throw new ConvexError('This shop is no longer on the list.')
    const url = normalizeUrl(assertPublicHttpUrl(args.url))
    const existing = await ctx.db.query('offers').withIndex('by_url', (q) => q.eq('url', url)).first()
    if (existing) throw new ConvexError(existing._id === offer._id ? 'This is the link we already have.' : 'This page is already on your list.')
    await ctx.db.patch(offer._id, {
      url, shop: shopFromUrl(url), country: countryFromUrl(url), readAt: confirmedAt(offer), inStock: undefined, state: undefined, failures: undefined, manualReason: undefined,
    })
  },
})

// The saved offer behind a shop page, if any, with what the "Add to Wishlist" window shows.
export const byUrl = query({
  args: { url: v.string() },
  handler: async (ctx, { url }) => {
    const offer = await ctx.db
      .query('offers')
      .withIndex('by_url', (q) => q.eq('url', normalizeUrl(url)))
      .first()
    const product = offer && (await ctx.db.get(offer.productId))
    if (!product) return null
    return { offerId: offer._id, productId: product._id, price: offer.price, name: product.name, imageUrl: await effectivePhoto(ctx, product) }
  },
})

// Saves a price seen on the shop page in the user's own browser. Unlike updatePrice, it
// works for every offer, because the reading comes from a page the user has open.
export const saveSeenPrice = mutation({
  args: { offerId: v.id('offers'), price: money, priceSource, inStock: v.optional(v.boolean()) },
  handler: async (ctx, { offerId, ...seen }) => {
    const offer = await ctx.db.get(offerId)
    if (!offer) throw new ConvexError('This shop is no longer on the list.')
    await ctx.db.patch(offerId, seenPricePatch(offer, seen, Date.now()))
    await recordCheck(ctx, offer.productId)
  },
})

// One-off repair: rewrites links saved before normalizeUrl learned more tracking parameters,
// so duplicates are recognised and robots.txt is checked against the clean address. Only
// reports unless called with { apply: true }. Links that would collide are left alone.
export const cleanUrls = internalMutation({
  args: { apply: v.optional(v.boolean()) },
  handler: async (ctx, { apply = false }) => {
    const offers = await ctx.db.query('offers').collect()
    const taken = new Set(offers.map((offer) => offer.url))
    const changed: { from: string; to: string }[] = []
    const collisions: { from: string; to: string }[] = []
    for (const offer of offers) {
      const change = { from: offer.url, to: normalizeUrl(offer.url) }
      if (change.from === change.to) continue
      if (taken.has(change.to)) {
        collisions.push(change)
        continue
      }
      taken.add(change.to)
      changed.push(change)
      if (apply) await ctx.db.patch(offer._id, { url: change.to })
    }
    return { applied: apply, changed, collisions }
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
