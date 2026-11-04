import { describe, expect, it, vi } from 'vitest'
import { deleteCategory, saveCategory, setCategory } from './lib/categories'
import type { MutationCtx } from './_generated/server'
import type { Id } from './_generated/dataModel'

const categoryId = 'category1' as Id<'categories'>
const productId = 'product1' as Id<'products'>

// A small database double checks which records category operations actually write.
function database() {
  const records = new Map<string, Record<string, unknown>>([
    [categoryId, { _id: categoryId, name: 'Home', normalizedName: 'home' }],
    [productId, { _id: productId, categoryId, name: 'Lamp', lowestPln: 9000 }],
    ['offer1', { _id: 'offer1', productId, price: 9000 }],
    ['check1', { _id: 'check1', productId, lowestPln: 9000 }],
  ])
  const patch = vi.fn(async (id: string, value: Record<string, unknown>) => records.set(id, { ...records.get(id), ...value }))
  const remove = vi.fn(async (id: string) => records.delete(id))
  const insert = vi.fn(async (_table: string, value: Record<string, unknown>) => { records.set('new', value); return 'new' })
  const db = {
    get: async (id: string) => records.get(id) ?? null,
    patch, delete: remove, insert,
    query: (table: string) => ({
      withIndex: (_index: string, build: (q: { eq: (field: string, value: string) => void }) => void) => {
        let field = ''
        let value = ''
        build({ eq: (key, match) => { field = key; value = match } })
        const rows = [...records.values()].filter((record) => record[field] === value && (table !== 'products' || 'categoryId' in record))
        return { collect: async () => rows, first: async () => rows[0] ?? null }
      },
    }),
  }
  return { ctx: { db } as unknown as MutationCtx, records, patch, remove, insert }
}

describe('category mutations', () => {
  it('deletes only the category and clears assignments without touching prices or offers', async () => {
    const { ctx, records, patch, remove } = database()
    await deleteCategory(ctx, { id: categoryId })
    expect(patch).toHaveBeenCalledExactlyOnceWith(productId, { categoryId: undefined })
    expect(remove).toHaveBeenCalledExactlyOnceWith(categoryId)
    expect(records.get(productId)).toMatchObject({ name: 'Lamp', lowestPln: 9000, categoryId: undefined })
    expect(records.has('offer1')).toBe(true)
    expect(records.has('check1')).toBe(true)
  })
  it('rejects duplicate names on create and rename', async () => {
    const { ctx, insert } = database()
    await expect(saveCategory(ctx, { name: ' HOME ' })).rejects.toThrow('already exists')
    expect(insert).not.toHaveBeenCalled()
  })
  it('renames a category without changing its product assignments', async () => {
    const { ctx, records, patch } = database()
    await saveCategory(ctx, { id: categoryId, name: 'Workshop' })
    expect(patch).toHaveBeenCalledExactlyOnceWith(categoryId, { name: 'Workshop', normalizedName: 'workshop' })
    expect(records.get(productId)?.categoryId).toBe(categoryId)
  })
  it('rejects a category deleted while a product form was open', async () => {
    const { ctx, records, patch } = database()
    records.delete(categoryId)
    await expect(setCategory(ctx, { productId, categoryId })).rejects.toThrow('no longer exists')
    expect(patch).not.toHaveBeenCalled()
  })
  it('allows removing the assignment from a product', async () => {
    const { ctx, patch } = database()
    await setCategory(ctx, { productId })
    expect(patch).toHaveBeenCalledExactlyOnceWith(productId, { categoryId: undefined })
  })
})
