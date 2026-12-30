import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

async function getProduct(ctx: MutationCtx, productId: Id<'products'>) {
  const product = await ctx.db.get(productId)
  if (!product) throw new ConvexError('Product no longer exists.')
  return product
}

// Adds a product at the end of "Buying next" or takes it off. Its savings stay either way.
export async function setBuying(ctx: MutationCtx, { productId, buying }: { productId: Id<'products'>; buying: boolean }) {
  const product = await getProduct(ctx, productId)
  if (buying === (product.buyRank !== undefined)) return
  const last = buying ? await ctx.db.query('products').withIndex('by_buy_rank').order('desc').first() : null
  await ctx.db.patch(productId, { buyRank: buying ? (last?.buyRank ?? 0) + 1 : undefined })
}

// Swaps a product with the one before it. The first one stays where it is.
export async function moveBuyingUp(ctx: MutationCtx, { productId }: { productId: Id<'products'> }) {
  const { buyRank } = await getProduct(ctx, productId)
  if (buyRank === undefined) throw new ConvexError('This product is no longer on the list.')
  const previous = await ctx.db.query('products')
    .withIndex('by_buy_rank', (q) => q.gt('buyRank', undefined).lt('buyRank', buyRank))
    .order('desc').first()
  if (!previous) return
  await ctx.db.patch(productId, { buyRank: previous.buyRank })
  await ctx.db.patch(previous._id, { buyRank })
}

// Adds to the savings for one product. A negative amount takes money back.
export async function addSavings(ctx: MutationCtx, { productId, amountPln }: { productId: Id<'products'>; amountPln: number }) {
  const { savedPln = 0 } = await getProduct(ctx, productId)
  const total = savedPln + amountPln
  if (!Number.isSafeInteger(amountPln) || amountPln === 0 || !Number.isSafeInteger(total)) throw new ConvexError('Enter a valid amount in PLN.')
  if (total < 0) throw new ConvexError('You can\'t take back more than you saved for this product.')
  await ctx.db.patch(productId, { savedPln: total })
}
