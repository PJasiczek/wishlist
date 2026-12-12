import { ConvexError } from 'convex/values'
import { categoryName } from './categories'
import { countryFromUrl, shopFromUrl } from './pageReader'
import { assertPublicHttpUrl } from './shopPage'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

const MAX_NAME = 100
const MAX_NOTE = 500

/** A pasted shop link as saved: "bike24.com" gets https://, other schemes and private hosts are refused. */
export function shopUrl(value: string): string {
  const trimmed = value.trim()
  const url = assertPublicHttpUrl(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`)
  if (!url.startsWith('https:')) throw new ConvexError('Use an https:// link.')
  return url
}

export type ShopInput = {
  id?: Id<'shops'>
  url: string
  name: string
  note?: string
  categoryId?: Id<'shopCategories'>
}

// Creates or updates a shop. One entry per host, so "www.bike24.com/de" and
// "bike24.com" are the same shop.
export async function saveShop(ctx: MutationCtx, input: ShopInput): Promise<Id<'shops'>> {
  const url = shopUrl(input.url)
  const host = shopFromUrl(url)
  const name = input.name.trim().replace(/\s+/gu, ' ')
  const note = input.note?.trim() || undefined
  if (!name || [...name].length > MAX_NAME) throw new ConvexError(`Enter a shop name with 1 to ${MAX_NAME} characters.`)
  if (note && [...note].length > MAX_NOTE) throw new ConvexError(`Keep the note under ${MAX_NOTE} characters.`)
  if (input.id && !(await ctx.db.get(input.id))) throw new ConvexError('This shop no longer exists.')
  if (input.categoryId && !(await ctx.db.get(input.categoryId))) throw new ConvexError('Category no longer exists. Choose another.')
  const duplicate = await ctx.db.query('shops').withIndex('by_host', (q) => q.eq('host', host)).first()
  if (duplicate && duplicate._id !== input.id) throw new ConvexError(`You already saved ${duplicate.name} (${host}).`)
  const value = { url, host, country: countryFromUrl(url), name, note, categoryId: input.categoryId }
  if (input.id) {
    await ctx.db.patch(input.id, value)
    return input.id
  }
  return ctx.db.insert('shops', value)
}

// Same name rules as product categories, checked against shop categories only.
export async function saveShopCategory(ctx: MutationCtx, { id, name }: { id?: Id<'shopCategories'>; name: string }) {
  const value = categoryName(name)
  if (id && !(await ctx.db.get(id))) throw new ConvexError('Category no longer exists.')
  const duplicate = await ctx.db.query('shopCategories').withIndex('by_name', (q) => q.eq('normalizedName', value.normalizedName)).first()
  if (duplicate && duplicate._id !== id) throw new ConvexError('A category with this name already exists.')
  if (id) {
    await ctx.db.patch(id, value)
    return id
  }
  return ctx.db.insert('shopCategories', value)
}

// The category's shops move to Uncategorized in the same transaction; none are deleted.
export async function deleteShopCategory(ctx: MutationCtx, { id }: { id: Id<'shopCategories'> }) {
  if (!(await ctx.db.get(id))) throw new ConvexError('Category no longer exists.')
  const shops = await ctx.db.query('shops').withIndex('by_category', (q) => q.eq('categoryId', id)).collect()
  await Promise.all(shops.map((shop) => ctx.db.patch(shop._id, { categoryId: undefined })))
  await ctx.db.delete(id)
}
