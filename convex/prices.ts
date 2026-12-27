import { ConvexError, v } from 'convex/values'
import { action, internalAction, internalMutation, internalQuery, type MutationCtx } from './_generated/server'
import { internal } from './_generated/api'
import type { Doc, Id } from './_generated/dataModel'
import { toPln } from './lib/currency'
import { pickLowest } from './lib/lowest'
import { failedCheckPatch } from './lib/offerUpdates'
import { priceAlert } from './lib/priceAlert'
import type { Money } from './lib/pageReader'
import { readShopPage, type ShopReading } from './lib/shopPage'
import { manualReason, money } from './validators'
import { loadRates } from './rates'

const MANUAL_CHECK_COOLDOWN_MS = 15 * 60 * 1000
const SPACING_MS = 5_000 // between products in the daily run, to go easy on shops

/**
 * Records the product's current lowest offer as a price check and updates its summary
 * fields. Returns false when no offer can be priced in PLN yet (missing exchange rate).
 * Only our own checks raise alerts; the user already knows about changes they make.
 */
export async function recordCheck(ctx: MutationCtx, productId: Id<'products'>, { alerts = false } = {}): Promise<boolean> {
  const product = await ctx.db.get(productId)
  if (!product) return false
  const offers = await ctx.db
    .query('offers')
    .withIndex('by_product', (q) => q.eq('productId', productId))
    .collect()
  const lowest = pickLowest(offers, await loadRates(ctx))
  if (!lowest) return false

  const alert = alerts && priceAlert(product.lowestPln, lowest.pln, product.targetPln)
  const shop = offers.find((offer) => offer._id === lowest.offerId)?.shop
  if (alert && shop) {
    await ctx.db.insert('alerts', { productId, shop, kind: alert, pln: lowest.pln, previousPln: product.lowestPln, seen: false })
  }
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
  handler: (ctx, { productId }) => recordCheck(ctx, productId, { alerts: true }),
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
    reading: v.union(
      v.object({ kind: v.literal('full'), price: money, inStock: v.optional(v.boolean()) }),
      v.object({ kind: manualReason }),
    ),
    countFailure: v.boolean(),
  },
  handler: async (ctx, { offerId, reading, countFailure }) => {
    const offer = await ctx.db.get(offerId)
    // Removed, or priced by hand while its page was being read.
    if (!offer || offer.priceSource === 'manual') return
    const now = Date.now()
    if (reading.kind !== 'full') {
      await ctx.db.patch(offerId, failedCheckPatch(offer, reading.kind, countFailure, now))
      return
    }
    const { price, inStock } = reading
    await ctx.db.patch(offerId, { price, inStock, state: 'ok', checkedAt: now, readAt: now, failures: undefined })
    if (offer.inStock === false && inStock) {
      await ctx.db.insert('alerts', { productId: offer.productId, shop: offer.shop, kind: 'stock', pln: toPln(price, await loadRates(ctx)), seen: false })
    }
  },
})

// Re-reads every offer whose price comes from its page, then records the lowest price.
// Offers with a price entered by hand are left alone: the shop blocks us or shows none.
// Only the daily run counts failures towards making an offer manual.
export const checkProduct = internalAction({
  args: { productId: v.id('products'), countFailures: v.optional(v.boolean()) },
  handler: async (ctx, { productId, countFailures = false }) => {
    const offers = await ctx.runQuery(internal.prices.offersOf, { productId })
    for (const offer of offers.filter((o) => o.priceSource === 'page')) {
      const reading = await readShopPage(offer.url)
      await ctx.runMutation(internal.prices.saveReading, {
        offerId: offer._id,
        reading: reading.kind === 'full' ? { kind: reading.kind, price: reading.price, inStock: reading.inStock } : { kind: reading.kind },
        countFailure: countFailures,
      })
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
    await ctx.db.patch(offerId, {
      price, inStock, priceSource: 'page', state: 'ok', checkedAt: Date.now(), readAt: Date.now(), failures: undefined, manualReason: undefined,
    })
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

export const offerById = internalQuery({
  args: { offerId: v.id('offers') },
  handler: (ctx, { offerId }) => ctx.db.get(offerId),
})

export const keepManual = internalMutation({
  args: { offerId: v.id('offers'), reason: manualReason },
  handler: async (ctx, { offerId, reason }) => {
    if (await ctx.db.get(offerId)) await ctx.db.patch(offerId, { priceSource: 'manual', manualReason: reason })
  },
})

// "Try automatic checks" on an offer: reads its page once. A price puts the offer in the
// daily check; anything else leaves it manual, with the reason. Returns what we found.
export const tryAutomatic = action({
  args: { offerId: v.id('offers') },
  handler: async (ctx, { offerId }): Promise<ShopReading['kind']> => {
    const offer: Doc<'offers'> | null = await ctx.runQuery(internal.prices.offerById, { offerId })
    if (!offer) throw new ConvexError('This shop is no longer on the list.')
    const reading = await readShopPage(offer.url)
    if (reading.kind === 'full') await ctx.runMutation(internal.prices.switchToPage, { offerId, price: reading.price, inStock: reading.inStock })
    else await ctx.runMutation(internal.prices.keepManual, { offerId, reason: reading.kind })
    return reading.kind
  },
})

// One-off: says why offers priced by hand before manualReason existed are manual. Fills in
// missing reasons only, and only reports unless called with { apply: true }.
export const setManualReasons = internalMutation({
  args: { reasons: v.array(v.object({ shop: v.string(), reason: manualReason })), apply: v.optional(v.boolean()) },
  handler: async (ctx, { reasons, apply = false }) => {
    const reasonOf = new Map(reasons.map(({ shop, reason }) => [shop, reason]))
    const missing = (await ctx.db.query('offers').collect()).filter((offer) => offer.priceSource === 'manual' && !offer.manualReason)
    const known = missing.filter((offer) => reasonOf.has(offer.shop))
    if (apply) await Promise.all(known.map((offer) => ctx.db.patch(offer._id, { manualReason: reasonOf.get(offer.shop) })))
    return { applied: apply, filled: known.length, unknown: missing.filter((offer) => !reasonOf.has(offer.shop)).map((offer) => offer.shop) }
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
    // When NBP can't be reached, this computer is probably offline. Failed readings then say
    // nothing about the shops, so they don't count.
    let countFailures = true
    try {
      await ctx.runAction(internal.rates.refresh, {})
    } catch (error) {
      countFailures = false
      console.warn('NBP rates not refreshed, using the last stored ones', error)
    }
    const ids = await ctx.runQuery(internal.prices.productIds, {})
    for (const [i, productId] of ids.entries()) {
      await ctx.scheduler.runAfter(i * SPACING_MS, internal.prices.checkProduct, { productId, countFailures })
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
