import { ConvexError } from 'convex/values'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

export const SUGGESTED_CATEGORIES = [
  'Electronics', 'Home & living', 'Clothing & accessories',
  'Sport & outdoors', 'Books & games', 'Beauty & care',
] as const

// Share validation between category creation and renaming, including server writes.
export function categoryName(value: string) {
  const name = value.normalize('NFKC').trim().replace(/\s+/gu, ' ')
  const normalizedName = name.toLowerCase()
  if (!name || [...name].length > 40 || /\p{C}/u.test(name)) {
    throw new ConvexError('Enter a category name with 1 to 40 characters.')
  }
  if (['all categories', 'uncategorized'].includes(normalizedName)) {
    throw new ConvexError('This category name is reserved.')
  }
  return { name, normalizedName }
}

export async function saveCategory(ctx: MutationCtx, { id, name }: { id?: Id<'categories'>; name: string }) {
  const value = categoryName(name)
  if (id && !(await ctx.db.get(id))) throw new ConvexError('Category no longer exists.')
  const duplicate = await ctx.db.query('categories').withIndex('by_name', (q) => q.eq('normalizedName', value.normalizedName)).first()
  if (duplicate && duplicate._id !== id) throw new ConvexError('A category with this name already exists.')
  if (id) {
    await ctx.db.patch(id, value)
    return id
  }
  return ctx.db.insert('categories', value)
}

// Clearing assignments and deleting the category commit atomically in Convex.
export async function deleteCategory(ctx: MutationCtx, { id }: { id: Id<'categories'> }) {
  if (!(await ctx.db.get(id))) throw new ConvexError('Category no longer exists.')
  const products = await ctx.db.query('products').withIndex('by_category', (q) => q.eq('categoryId', id)).collect()
  await Promise.all(products.map((product) => ctx.db.patch(product._id, { categoryId: undefined })))
  await ctx.db.delete(id)
}

export async function setCategory(ctx: MutationCtx, { productId, categoryId }: { productId: Id<'products'>; categoryId?: Id<'categories'> }) {
  if (!(await ctx.db.get(productId))) throw new ConvexError('Product no longer exists.')
  if (categoryId && !(await ctx.db.get(categoryId))) throw new ConvexError('Category no longer exists. Choose another category.')
  await ctx.db.patch(productId, { categoryId })
}
