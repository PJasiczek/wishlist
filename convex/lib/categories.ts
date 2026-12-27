import { ConvexError } from 'convex/values'
import { sizeKind, validateSize } from './sizes'
import type { ProductSize } from './sizes'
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
  const previous = id ? await ctx.db.get(id) : null
  if (id && !previous) throw new ConvexError('Category no longer exists.')
  const duplicate = await ctx.db.query('categories').withIndex('by_name', (q) => q.eq('normalizedName', value.normalizedName)).first()
  if (duplicate && duplicate._id !== id) throw new ConvexError('A category with this name already exists.')
  if (id) {
    if (sizeKind(previous?.normalizedName) !== sizeKind(value.normalizedName)) {
      const products = await ctx.db.query('products').withIndex('by_category', (q) => q.eq('categoryId', id)).collect()
      await Promise.all(products.filter((product) => product.size).map((product) => ctx.db.patch(product._id, { size: undefined })))
    }
    await ctx.db.patch(id, value)
    return id
  }
  return ctx.db.insert('categories', value)
}

// Clearing assignments and deleting the category commit atomically in Convex.
export async function deleteCategory(ctx: MutationCtx, { id }: { id: Id<'categories'> }) {
  if (!(await ctx.db.get(id))) throw new ConvexError('Category no longer exists.')
  const products = await ctx.db.query('products').withIndex('by_category', (q) => q.eq('categoryId', id)).collect()
  await Promise.all(products.map((product) => ctx.db.patch(product._id, { categoryId: undefined, size: undefined })))
  await ctx.db.delete(id)
}

// Without a position the product keeps the one it has.
export async function setCategory(ctx: MutationCtx, { productId, categoryId, size, position }: { size?: ProductSize; position?: number; productId: Id<'products'>; categoryId?: Id<'categories'> }) {
  if (!(await ctx.db.get(productId))) throw new ConvexError('Product no longer exists.')
  const category = categoryId ? await ctx.db.get(categoryId) : null
  if (categoryId && !category) throw new ConvexError('Category no longer exists. Choose another category.')
  validateSize(size, category?.normalizedName)
  if (position !== undefined && !Number.isFinite(position)) throw new ConvexError('Invalid position.')
  await ctx.db.patch(productId, { categoryId, size, ...(position !== undefined && { position }) })
}
