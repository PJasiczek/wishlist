import { describe, expect, it, vi } from 'vitest'
import { addSavings } from './buying'
import type { MutationCtx } from '../_generated/server'
import type { Id } from '../_generated/dataModel'

const productId = 'product1' as Id<'products'>

function database(savedPln?: number) {
  const patch = vi.fn()
  return { patch, ctx: { db: { get: async () => ({ _id: productId, savedPln }), patch } } as unknown as MutationCtx }
}

describe('adding savings', () => {
  it.each([
    { saved: undefined, amount: 20000, total: 20000 },
    { saved: 25000, amount: 20050, total: 45050 },
    { saved: 25000, amount: -25000, total: 0 },
  ])('adds $amount to $saved', async ({ saved, amount, total }) => {
    const { ctx, patch } = database(saved)
    await addSavings(ctx, { productId, amountPln: amount })
    expect(patch).toHaveBeenCalledExactlyOnceWith(productId, { savedPln: total })
  })
  it.each([0, 10.5, NaN, Infinity, -25001])('rejects %j without writing', async (amountPln) => {
    const { ctx, patch } = database(25000)
    await expect(addSavings(ctx, { productId, amountPln })).rejects.toThrow()
    expect(patch).not.toHaveBeenCalled()
  })
})
