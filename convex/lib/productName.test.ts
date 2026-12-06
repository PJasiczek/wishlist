import { describe, expect, it, vi } from 'vitest'
import { productName, renameProduct } from './productName'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

const productId = 'product1' as Id<'products'>

function database(exists: boolean) {
  const patch = vi.fn()
  const db = { get: async () => (exists ? { _id: productId, name: 'Lamp' } : null), patch }
  return { ctx: { db } as unknown as MutationCtx, patch }
}

describe('productName', () => {
  it('trims and collapses whitespace', () => {
    expect(productName('  Desk   lamp\n ')).toBe('Desk lamp')
  })
  it('rejects empty, too long and control-character names', () => {
    expect(() => productName('   ')).toThrow('1 to 200')
    expect(() => productName('a'.repeat(201))).toThrow('1 to 200')
    expect(() => productName('Lamp\u0000')).toThrow('1 to 200')
  })
})

describe('renameProduct', () => {
  it('patches only the cleaned name', async () => {
    const { ctx, patch } = database(true)
    await renameProduct(ctx, { productId, name: ' Desk lamp ' })
    expect(patch).toHaveBeenCalledExactlyOnceWith(productId, { name: 'Desk lamp' })
  })
  it('rejects a product removed while the form was open', async () => {
    const { ctx, patch } = database(false)
    await expect(renameProduct(ctx, { productId, name: 'Desk lamp' })).rejects.toThrow('no longer exists')
    expect(patch).not.toHaveBeenCalled()
  })
})
