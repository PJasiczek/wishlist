import { describe, expect, it, vi } from 'vitest'
import { deleteShopCategory, saveShop, shopUrl } from './lib/shops'
import type { MutationCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'

const categoryId = 'category1' as Id<'shopCategories'>
const shopId = 'shop1' as Id<'shops'>

// A small database double that records which rows shop operations write.
function database() {
  const records = new Map<string, Record<string, unknown>>([
    [categoryId, { _id: categoryId, name: 'Bikes', normalizedName: 'bikes' }],
    [shopId, { _id: shopId, name: 'Bike24', host: 'bike24.com', url: 'https://www.bike24.com/', categoryId }],
  ])
  const patch = vi.fn(async (id: string, value: Record<string, unknown>) => records.set(id, { ...records.get(id), ...value }))
  const insert = vi.fn(async (_table: string, value: Record<string, unknown>) => { records.set('new', value); return 'new' })
  const remove = vi.fn(async (id: string) => records.delete(id))
  const db = {
    get: async (id: string) => records.get(id) ?? null,
    patch, insert, delete: remove,
    query: () => ({
      withIndex: (_index: string, build: (q: { eq: (field: string, value: string) => void }) => void) => {
        let field = ''
        let value = ''
        build({ eq: (key, match) => { field = key; value = match } })
        const rows = [...records.values()].filter((record) => record[field] === value)
        return { collect: async () => rows, first: async () => rows[0] ?? null }
      },
    }),
  }
  return { ctx: { db } as unknown as MutationCtx, records, patch, insert, remove }
}

describe('saveShop', () => {
  it('treats www., paths and a missing scheme as the same shop', async () => {
    const { ctx, insert } = database()
    await expect(saveShop(ctx, { url: 'bike24.com/de/rowery', name: 'Bike 24' })).rejects.toThrow('already saved Bike24')
    await expect(saveShop(ctx, { url: 'https://www.BIKE24.com', name: 'Bike 24' })).rejects.toThrow('already saved')
    expect(insert).not.toHaveBeenCalled()
  })

  it('lets a shop keep its own host when edited', async () => {
    const { ctx, records } = database()
    await saveShop(ctx, { id: shopId, url: 'https://www.bike24.com/de', name: 'Bike24 DE', note: '  Free returns ' })
    expect(records.get(shopId)).toMatchObject({ name: 'Bike24 DE', host: 'bike24.com', country: undefined, note: 'Free returns' })
  })
})

describe('shopUrl', () => {
  it('refuses plain http and private hosts', () => {
    expect(() => shopUrl('http://bike24.com')).toThrow('https://')
    expect(() => shopUrl('https://localhost:3000')).toThrow()
  })
})

describe('deleteShopCategory', () => {
  it('moves its shops to Uncategorized and keeps them', async () => {
    const { ctx, records, remove } = database()
    await deleteShopCategory(ctx, { id: categoryId })
    expect(remove).toHaveBeenCalledExactlyOnceWith(categoryId)
    expect(records.get(shopId)).toMatchObject({ name: 'Bike24', categoryId: undefined })
  })
})
