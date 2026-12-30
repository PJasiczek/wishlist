import { ConvexError, v } from 'convex/values'
import { perfumeUrl, sameMembers } from './lib/perfumes'
import { action, internalMutation, mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import { recordCheck } from './prices'
import { loadRates } from './rates'
import { toPln } from './lib/currency'
import { pickLowest } from './lib/lowest'
import { isSurelyInStock, offerProblem } from './lib/offerUpdates'
import { normalizeUrl } from './lib/pageReader'
import { insertOffer } from './offers'
import { manualReason, money, priceSource, productInfo } from './validators'
import { productSize, validateSize } from './lib/sizes'
import { saveCategory as saveCategoryHandler, deleteCategory as deleteCategoryHandler, setCategory as setCategoryHandler } from './lib/categories'
import { renameProduct } from './lib/productName'
import { addSavings as addSavingsHandler, moveBuyingUp as moveBuyingUpHandler, setBuying as setBuyingHandler } from './lib/buying'
import { cleanPhotoUpload as cleanPhotoUploadHandler, effectivePhoto, photoUrl, replacePhoto, uploadPhoto as uploadPhotoHandler } from './lib/productImages'

const SPARKLINE_POINTS = 30

export const setPhotoUrl = mutation({
  args: { productId: v.id('products'), url: v.string() },
  handler: (ctx, { productId, url }) => replacePhoto(ctx, productId, { kind: 'url', url: photoUrl(url) }),
})

export const resetPhoto = mutation({
  args: { productId: v.id('products') },
  handler: (ctx, { productId }) => replacePhoto(ctx, productId, undefined),
})

export const finishPhotoUpload = internalMutation({
  args: { productId: v.id('products'), storageId: v.id('_storage') },
  handler: (ctx, { productId, storageId }) => replacePhoto(ctx, productId, { kind: 'file', storageId }),
})

export const cleanPhotoUpload = internalMutation({
  args: { productId: v.id('products'), storageId: v.id('_storage') },
  handler: cleanPhotoUploadHandler,
})

export const uploadPhoto = action({
  args: { productId: v.id('products'), bytes: v.bytes() },
  handler: uploadPhotoHandler,
})

export const rename = mutation({
  args: { productId: v.id('products'), name: v.string() },
  handler: renameProduct,
})

export const listCategories = query({
  args: {},
  handler: (ctx) => ctx.db.query('categories').withIndex('by_name').collect(),
})

export const saveCategory = mutation({
  args: { id: v.optional(v.id('categories')), name: v.string() },
  handler: saveCategoryHandler,
})

export const deleteCategory = mutation({
  args: { id: v.id('categories') },
  handler: deleteCategoryHandler,
})

export const setCategory = mutation({
  args: { productId: v.id('products'), categoryId: v.optional(v.id('categories')), size: v.optional(productSize), position: v.optional(v.number()) },
  handler: setCategoryHandler,
})

// Perfumes are a separate purchase queue, deliberately excluded from daily price jobs.
export const listPerfumes = query({
  args: {},
  handler: (ctx) => ctx.db.query('perfumes').withIndex('by_removed_rank', (q) => q.eq('removed', false)).collect(),
})

export const savePerfume = mutation({
  args: {
    url: v.string(), name: v.string(), volume: v.string(), brand: v.optional(v.string()),
    imageUrl: v.optional(v.string()), pricePln: v.optional(v.number()),
    priceSource: v.union(v.literal('page'), v.literal('manual')),
  },
  handler: async (ctx, args) => {
    let url: string
    try { url = perfumeUrl(args.url) } catch { throw new ConvexError('Invalid PerfumeHub link.') }
    if (!args.name.trim() || !args.volume.trim() || args.name.length > 500 || args.volume.length > 50) throw new ConvexError('Enter a name and size.')
    if (args.pricePln !== undefined && (!Number.isSafeInteger(args.pricePln) || args.pricePln <= 0)) throw new ConvexError('Enter a valid price in PLN.')
    if (args.imageUrl && !/^https:\/\//i.test(args.imageUrl)) throw new ConvexError('The image must use an HTTPS URL.')
    const existing = await ctx.db.query('perfumes').withIndex('by_url', (q) => q.eq('url', url)).first()
    if (existing && !existing.removed) return { status: 'duplicate' as const }
    const items = await ctx.db.query('perfumes').withIndex('by_removed_rank', (q) => q.eq('removed', false)).collect()
    const value = { ...args, url, name: args.name.trim(), volume: args.volume.trim(), checkedAt: Date.now(), rank: (items.at(-1)?.rank ?? 0) + 1, removed: false }
    if (existing) await ctx.db.patch(existing._id, value)
    else await ctx.db.insert('perfumes', value)
    return { status: 'added' as const }
  },
})

export const reorderPerfumes = mutation({
  args: { ids: v.array(v.id('perfumes')), previous: v.array(v.id('perfumes')) },
  handler: async (ctx, { ids, previous }) => {
    const items = await ctx.db.query('perfumes').withIndex('by_removed_rank', (q) => q.eq('removed', false)).collect()
    const current = items.map((item) => item._id)
    if (!sameMembers(current, ids) || current.some((id, i) => id !== previous[i]) || current.length !== previous.length) throw new ConvexError('The list has changed. Try again.')
    await Promise.all(ids.map((id, rank) => ctx.db.patch(id, { rank: rank + 1 })))
  },
})

export const updatePerfumePrice = mutation({
  args: { id: v.id('perfumes'), pricePln: v.number() },
  handler: async (ctx, { id, pricePln }) => {
    if (!Number.isSafeInteger(pricePln) || pricePln <= 0) throw new ConvexError('Invalid price.')
    const item = await ctx.db.get(id)
    if (!item || item.removed) throw new ConvexError('Fragrance not found.')
    await ctx.db.patch(id, { pricePln, priceSource: 'page', checkedAt: Date.now() })
  },
})

// Soft removal allows undo without losing the product's price/source metadata.
export const setPerfumeRemoved = mutation({
  args: { id: v.id('perfumes'), removed: v.boolean() },
  handler: async (ctx, { id, removed }) => {
    const item = await ctx.db.get(id)
    if (!item) throw new ConvexError('Fragrance not found.')
    if (item.removed === removed) return
    const items = await ctx.db.query('perfumes').withIndex('by_removed_rank', (q) => q.eq('removed', false)).collect()
    const remaining = items.filter((row) => row._id !== id)
    if (!removed) remaining.splice(Math.min(Math.max(item.rank - 1, 0), remaining.length), 0, item)
    await ctx.db.patch(id, { removed })
    await Promise.all(remaining.map((row, rank) => ctx.db.patch(row._id, { rank: rank + 1 })))
  },
})

// Every product, newest first, with the offer that currently has the lowest price (in
// PLN), the number of shops tracked and the last few price checks for a sparkline. When that
// offer can't be bought, inStockOffer is the cheapest one that surely can.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query('products').order('desc').collect()
    const rates = await loadRates(ctx)
    return Promise.all(
      products.map(async (product) => {
        const offers = await ctx.db
          .query('offers')
          .withIndex('by_product', (q) => q.eq('productId', product._id))
          .collect()
        const recent = await ctx.db
          .query('priceChecks')
          .withIndex('by_product_time', (q) => q.eq('productId', product._id))
          .order('desc')
          .take(SPARKLINE_POINTS)
        const lowestOffer = offers.find((o) => o._id === product.lowestOfferId) ?? offers[0]
        const inStock = lowestOffer && offerProblem(lowestOffer) && pickLowest(offers.filter(isSurelyInStock), rates)
        const inStockShop = inStock && offers.find((o) => o._id === inStock.offerId)?.shop
        return {
          ...product,
          imageUrl: await effectivePhoto(ctx, product),
          shopCount: offers.length,
          lowestOffer,
          inStockOffer: inStock && inStockShop ? { shop: inStockShop, pln: inStock.pln } : undefined,
          history: recent.map((check) => check.lowestPln).reverse(),
        }
      }),
    )
  },
})

// One product for its page: offers priced in PLN (cheapest first, unpriced last) and the
// full price history, oldest first, with the shop that had the lowest price each time.
export const get = query({
  args: { productId: v.id('products') },
  handler: async (ctx, { productId }) => {
    const product = await ctx.db.get(productId)
    if (!product) return null
    const rates = await loadRates(ctx)
    const offers = (
      await ctx.db
        .query('offers')
        .withIndex('by_product', (q) => q.eq('productId', productId))
        .collect()
    )
      .map((offer) => ({ ...offer, pln: offer.price && toPln(offer.price, rates) }))
      .sort((a, b) => (a.pln ?? Infinity) - (b.pln ?? Infinity))
    const checks = await ctx.db
      .query('priceChecks')
      .withIndex('by_product_time', (q) => q.eq('productId', productId))
      .collect()
    const shopOf = new Map(offers.map((offer) => [offer._id, offer.shop]))
    return {
      ...product,
      shopImageUrl: product.imageUrl,
      imageUrl: await effectivePhoto(ctx, product),
      offers,
      history: checks.map((check) => ({
        checkedAt: check.checkedAt,
        pln: check.lowestPln,
        shop: shopOf.get(check.offerId),
      })),
    }
  },
})

// Saves a product read from (or described for) one shop page. A page already on the
// list is not added twice; the caller gets the existing product back instead.
export const add = mutation({
  args: {
    categoryId: v.optional(v.id('categories')),
    size: v.optional(productSize),
    url: v.string(),
    product: productInfo,
    price: v.optional(money),
    priceSource,
    manualReason: v.optional(manualReason),
    inStock: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query('offers')
      .withIndex('by_url', (q) => q.eq('url', normalizeUrl(args.url)))
      .first()
    if (existing) return { status: 'duplicate' as const, productId: existing.productId }

    const category = args.categoryId ? await ctx.db.get(args.categoryId) : null
    if (args.categoryId && !category) throw new ConvexError('Category no longer exists. Choose another category.')
    validateSize(args.size, category?.normalizedName)
    const productId = await ctx.db.insert('products', { ...args.product, categoryId: args.categoryId, size: args.size })
    const { url, price, priceSource, manualReason, inStock } = args
    await insertOffer(ctx, { productId, url, price, priceSource, manualReason, inStock })
    // The first point of the price history. Without a rate for the currency yet, fetch
    // rates first and record right after.
    if (!(await recordCheck(ctx, productId))) {
      await ctx.scheduler.runAfter(0, internal.prices.refreshRatesAndRecord, { productId })
    }
    return { status: 'added' as const, productId }
  },
})

// The price in PLN (grosze) worth an alert; leave it out to remove the target.
export const setTarget = mutation({
  args: { productId: v.id('products'), targetPln: v.optional(v.number()) },
  handler: async (ctx, { productId, targetPln }) => {
    if (targetPln !== undefined && (!Number.isSafeInteger(targetPln) || targetPln <= 0)) throw new ConvexError('Enter a valid price in PLN.')
    if (!(await ctx.db.get(productId))) throw new ConvexError('Product not found.')
    await ctx.db.patch(productId, { targetPln })
  },
})

// "Buying next" on the home page: products picked from the collection, in buying order.
export const setBuying = mutation({
  args: { productId: v.id('products'), buying: v.boolean() },
  handler: setBuyingHandler,
})

export const moveBuyingUp = mutation({
  args: { productId: v.id('products') },
  handler: moveBuyingUpHandler,
})

export const addSavings = mutation({
  args: { productId: v.id('products'), amountPln: v.number() },
  handler: addSavingsHandler,
})

// Deletes a product together with its offers, price history and alerts.
export const remove = mutation({
  args: { productId: v.id('products') },
  handler: async (ctx, { productId }) => {
    const product = await ctx.db.get(productId)
    if (product?.photo?.kind === 'file') await ctx.storage.delete(product.photo.storageId)
    const offers = await ctx.db
      .query('offers')
      .withIndex('by_product', (q) => q.eq('productId', productId))
      .collect()
    const checks = await ctx.db
      .query('priceChecks')
      .withIndex('by_product_time', (q) => q.eq('productId', productId))
      .collect()
    const alerts = await ctx.db.query('alerts').withIndex('by_product', (q) => q.eq('productId', productId)).collect()
    await Promise.all([...offers, ...checks, ...alerts].map((row) => ctx.db.delete(row._id)))
    await ctx.db.delete(productId)
  },
})
