import { ConvexError, v } from 'convex/values'
import { action, internalAction, internalMutation, internalQuery, type MutationCtx } from './_generated/server'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import { pickLowest } from './lib/lowest'
import type { Money } from './lib/pageReader'
import { readShopPage } from './lib/shopPage'
import { money, offerState } from './validators'
import { loadRates } from './rates'

const MANUAL_CHECK_COOLDOWN_MS = 15 * 60 * 1000
const SPACING_MS = 5_000 // between products in the daily run, to go easy on shops

/**
 * Records the product's current lowest offer as a price check and updates its summary
 * fields. Returns false when no offer can be priced in PLN yet (missing exchange rate).
 */
export async function recordCheck(ctx: MutationCtx, productId: Id<'products'>): Promise<boolean> {
  const product = await ctx.db.get(productId)
  if (!product) return false
  const offers = await ctx.db
    .query('offers')
    .withIndex('by_product', (q) => q.eq('productId', productId))
    .collect()
  const lowest = pickLowest(offers, await loadRates(ctx))
  if (!lowest) return false

  await ctx.db.insert('priceChecks', {
    productId,
    checkedAt: Date.now(),
    lowestPln: lowest.pln,
    offerId: lowest.offerId,
  })
  await ctx.db.patch(productId, {
    lowestPln: lowest.pln,
    lowestOfferId: lowest.offerId,
    lowestEverPln: Math.min(product.lowestEverPln ?? lowest.pln, lowest.pln),
    firstPln: product.firstPln ?? lowest.pln,
  })
  return true
}

export const record = internalMutation({
  args: { productId: v.id('products') },
  handler: (ctx, { productId }) => recordCheck(ctx, productId),
})

// Used when a product was added in a currency we had no rate for yet.
export const refreshRatesAndRecord = internalAction({
  args: { productId: v.id('products') },
  handler: async (ctx, { productId }) => {
    await ctx.runAction(internal.rates.refresh, {})
    await ctx.runMutation(internal.prices.record, { productId })
  },
})

export const offersOf = internalQuery({
  args: { productId: v.id('products') },
  handler: (ctx, { productId }) =>
    ctx.db
      .query('offers')
      .withIndex('by_product', (q) => q.eq('productId', productId))
      .collect(),
})

export const saveReading = internalMutation({
  args: {
    offerId: v.id('offers'),
    price: v.optional(money),
    inStock: v.optional(v.boolean()),
    state: offerState,
  },
  handler: async (ctx, { offerId, price, inStock, state }) => {
    // A page we couldn't read keeps its last known price; only the offer's state changes.
    const checkedAt = Date.now()
    await ctx.db.patch(offerId, state === 'ok' ? { price, inStock, state, checkedAt } : { state, checkedAt })
  },
})

// Re-reads every offer whose price comes from its page, then records the lowest price.
// Offers with a price entered by hand are left alone: the shop blocks us or shows none.
export const checkProduct = internalAction({
  args: { productId: v.id('products') },
  handler: async (ctx, { productId }) => {
    const offers = await ctx.runQuery(internal.prices.offersOf, { productId })
    for (const offer of offers.filter((o) => o.priceSource === 'page')) {
      const reading = await readShopPage(offer.url)
      await ctx.runMutation(
        internal.prices.saveReading,
        reading.kind === 'full'
          ? { offerId: offer._id, price: reading.price, inStock: reading.inStock, state: 'ok' }
          : { offerId: offer._id, state: reading.kind === 'gone' || reading.kind === 'forbidden' ? reading.kind : 'unreadable' },
      )
    }
    await ctx.runMutation(internal.prices.record, { productId })
  },
})

export const manualOffersAt = internalQuery({
  args: { shop: v.string() },
  handler: async (ctx, { shop }) =>
    (await ctx.db.query('offers').withIndex('by_shop', (q) => q.eq('shop', shop)).collect()).filter((o) => o.priceSource === 'manual'),
})

export const switchToPage = internalMutation({
  args: { offerId: v.id('offers'), price: money, inStock: v.optional(v.boolean()) },
  handler: async (ctx, { offerId, price, inStock }) => {
    const offer = await ctx.db.get(offerId)
    if (!offer) return
    await ctx.db.patch(offerId, { price, inStock, priceSource: 'page', state: 'ok', checkedAt: Date.now() })
    await recordCheck(ctx, offer.productId)
  },
})

// Tries a shop's hand-priced offers again, for when the shop became readable. Offers whose
// page gives a price join the daily check. Only reports unless called with { apply: true }.
export const retryManual = internalAction({
  args: { shop: v.string(), apply: v.optional(v.boolean()) },
  handler: async (ctx, { shop, apply = false }) => {
    const report: { url: string; before?: Money; reading: string; after?: Money }[] = []
    const offers: Doc<'offers'>[] = await ctx.runQuery(internal.prices.manualOffersAt, { shop })
    for (const offer of offers) {
      const reading = await readShopPage(offer.url)
      const after = reading.kind === 'full' ? reading.price : undefined
      report.push({ url: offer.url, before: offer.price, reading: reading.kind, after })
      if (apply && reading.kind === 'full') {
        await ctx.runMutation(internal.prices.switchToPage, { offerId: offer._id, price: reading.price, inStock: reading.inStock })
      }
    }
    return report
  },
})

export const productIds = internalQuery({
  args: {},
  handler: async (ctx) => (await ctx.db.query('products').collect()).map((p) => p._id),
})

// The daily run (see crons.ts): fresh rates first, then one check per product.
export const checkAll = internalAction({
  args: {},
  handler: async (ctx) => {
    try {
      await ctx.runAction(internal.rates.refresh, {})
    } catch (error) {
      console.warn('NBP rates not refreshed, using the last stored ones', error)
    }
    const ids = await ctx.runQuery(internal.prices.productIds, {})
    for (const [i, productId] of ids.entries()) {
      await ctx.scheduler.runAfter(i * SPACING_MS, internal.prices.checkProduct, { productId })
    }
  },
})

// "Check prices now" on the product page. Limited to once per 15 minutes per product.
export const checkNow = action({
  args: { productId: v.id('products') },
  handler: async (ctx, { productId }) => {
    const offers = await ctx.runQuery(internal.prices.offersOf, { productId })
    const pageOffers = offers.filter((o) => o.priceSource === 'page')
    if (pageOffers.length === 0) throw new ConvexError('All prices here are entered by hand, so there is nothing to check.')
    const lastChecked = Math.max(...pageOffers.map((o) => o.checkedAt))
    if (Date.now() - lastChecked < MANUAL_CHECK_COOLDOWN_MS) {
      throw new ConvexError('Prices were checked less than 15 minutes ago. Try again later.')
    }
    await ctx.runAction(internal.prices.checkProduct, { productId })
  },
})
