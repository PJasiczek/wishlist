import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

export const MAX_PRODUCT_NAME = 200

// Cleans a user-typed product name; shared by the rename form hint and the server.
export function productName(value: string) {
  const name = value.normalize('NFKC').trim().replace(/\s+/gu, ' ')
  if (!name || [...name].length > MAX_PRODUCT_NAME || /\p{C}/u.test(name)) {
    throw new ConvexError(`Enter a product name with 1 to ${MAX_PRODUCT_NAME} characters.`)
  }
  return name
}

// Only the name changes; offers, prices and history stay attached to the product.
export async function renameProduct(ctx: MutationCtx, { productId, name }: { productId: Id<'products'>; name: string }) {
  const value = productName(name)
  if (!(await ctx.db.get(productId))) throw new ConvexError('Product no longer exists.')
  await ctx.db.patch(productId, { name: value })
}
