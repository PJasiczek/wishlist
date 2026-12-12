import { v } from 'convex/values'
import { action, internalAction, internalMutation, internalQuery, mutation, query } from './_generated/server'
import { internal } from './_generated/api'
import { shopFromUrl } from './lib/pageReader'
import { readShopHome } from './lib/shopPage'
import { deleteShopCategory, saveShop, saveShopCategory, shopUrl } from './lib/shops'

// The Shops tab: shops alphabetically and categories alphabetically.
export const list = query({
  args: {},
  handler: async (ctx) => {
    const [shops, categories] = await Promise.all([
      ctx.db.query('shops').collect(),
      ctx.db.query('shopCategories').withIndex('by_name').collect(),
    ])
    return { shops: shops.sort((a, b) => a.name.localeCompare(b.name)), categories }
  },
})

// Reads the shop's name for the add form. Saves nothing; an empty name means "type one".
export const readName = action({
  args: { url: v.string() },
  handler: async (_ctx, args): Promise<{ url: string; host: string; name?: string }> => {
    const url = shopUrl(args.url)
    return { url, host: shopFromUrl(url), name: (await readShopHome(url)).name }
  },
})

export const save = mutation({
  args: {
    id: v.optional(v.id('shops')),
    url: v.string(),
    name: v.string(),
    note: v.optional(v.string()),
    categoryId: v.optional(v.id('shopCategories')),
  },
  handler: async (ctx, args) => {
    const id = await saveShop(ctx, args)
    await ctx.scheduler.runAfter(0, internal.shops.readIcon, { id })
    return id
  },
})

// Runs after every save: reads the icon the shop's page declares. The list falls back
// to /favicon.ico, then to a monogram, so a failed read changes nothing visible.
export const readIcon = internalAction({
  args: { id: v.id('shops') },
  handler: async (ctx, { id }) => {
    const url = await ctx.runQuery(internal.shops.urlOf, { id })
    if (!url) return
    const { iconUrl } = await readShopHome(url)
    await ctx.runMutation(internal.shops.setIcon, { id, url, iconUrl })
  },
})

export const urlOf = internalQuery({
  args: { id: v.id('shops') },
  handler: async (ctx, { id }) => (await ctx.db.get(id))?.url,
})

// Skips the write if the shop was deleted or its link changed while the page was read.
export const setIcon = internalMutation({
  args: { id: v.id('shops'), url: v.string(), iconUrl: v.optional(v.string()) },
  handler: async (ctx, { id, url, iconUrl }) => {
    const shop = await ctx.db.get(id)
    if (shop?.url === url) await ctx.db.patch(id, { iconUrl })
  },
})

export const remove = mutation({
  args: { id: v.id('shops') },
  handler: async (ctx, { id }) => {
    if (await ctx.db.get(id)) await ctx.db.delete(id)
  },
})

export const saveCategory = mutation({
  args: { id: v.optional(v.id('shopCategories')), name: v.string() },
  handler: saveShopCategory,
})

export const removeCategory = mutation({
  args: { id: v.id('shopCategories') },
  handler: deleteShopCategory,
})
