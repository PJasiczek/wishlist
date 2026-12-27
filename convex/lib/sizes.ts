import { ConvexError, v } from 'convex/values'
import type { Infer } from 'convex/values'

export const CLOTHING_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'One Size'] as const

export const productSize = v.union(
  v.object({ kind: v.literal('clothing'), value: v.union(...CLOTHING_SIZES.map((size) => v.literal(size))) }),
  v.object({ kind: v.literal('shoes'), system: v.literal('EU'), value: v.number() }),
)
export type ProductSize = Infer<typeof productSize>

export function sizeKind(categoryName?: string) {
  const name = categoryName?.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase()
  if (name === 'clothing' || name === 'clothing & accessories') return 'clothing'
  if (name === 'shoes') return 'shoes'
  return undefined
}

// Use the same rules for form drafts and server writes; absence is always allowed.
export function validateSize(size: ProductSize | undefined, categoryName?: string) {
  if (!size) return
  if (size.kind !== sizeKind(categoryName)) throw new ConvexError('The category has changed. Choose a size for the current category.')
  if (size.kind === 'shoes' && (!Number.isFinite(size.value) || size.value < 20 || size.value > 50 || !Number.isInteger(size.value * 2))) {
    throw new ConvexError('Enter an EU shoe size from 20 to 50, in half sizes.')
  }
}

/** The size to keep when a product moves to a category: the same one if it fits, else none. */
export function sizeForCategory(size: ProductSize | undefined, categoryName?: string) {
  return size?.kind === sizeKind(categoryName) ? size : undefined
}

export function sizeFromInput(value: string, categoryName?: string): ProductSize | undefined {
  if (!value.trim()) return undefined
  const kind = sizeKind(categoryName)
  if (kind === 'clothing') {
    const clothing = CLOTHING_SIZES.find((size) => size === value)
    if (!clothing) throw new ConvexError('Choose a clothing size from the list.')
    return { kind, value: clothing }
  }
  if (kind === 'shoes') {
    const size: ProductSize = { kind, system: 'EU', value: Number(value.replace(',', '.')) }
    validateSize(size, categoryName)
    return size
  }
  return undefined
}

export function formatSize(size: ProductSize) {
  return size.kind === 'shoes' ? `EU ${size.value}` : `Size ${size.value}`
}
