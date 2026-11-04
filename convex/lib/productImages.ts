import { ConvexError } from 'convex/values'
import type { Doc, Id } from '../_generated/dataModel'
import type { ActionCtx, MutationCtx, QueryCtx } from '../_generated/server'
import { internal } from '../_generated/api'

export const MAX_PHOTO_BYTES = 5 * 1024 * 1024
export const MAX_PHOTO_DIMENSION = 8192
export const MAX_PHOTO_PIXELS = 24_000_000

export function photoUrl(value: string) {
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password || value.length > 4096) throw new Error()
    return url.href
  } catch {
    throw new ConvexError('Paste a direct HTTPS image link without login details.')
  }
}

export function checkPhotoDimensions(width: number, height: number) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width > MAX_PHOTO_DIMENSION || height > MAX_PHOTO_DIMENSION || width * height > MAX_PHOTO_PIXELS) {
    throw new ConvexError('Choose a photo up to 8192 pixels per side and 24 megapixels.')
  }
}

// Inspect the file itself rather than trusting its extension or browser MIME type.
export function inspectPhoto(buffer: ArrayBuffer) {
  if (!buffer.byteLength || buffer.byteLength > MAX_PHOTO_BYTES) throw new ConvexError('Choose a photo up to 5 MB.')
  const bytes = new Uint8Array(buffer)
  const view = new DataView(buffer)
  const text = (offset: number, count: number) => String.fromCharCode(...bytes.slice(offset, offset + count))
  let width = 0
  let height = 0
  let type = ''
  if (bytes.length >= 45 && bytes.slice(0, 8).every((byte, i) => byte === [137, 80, 78, 71, 13, 10, 26, 10][i]) && text(12, 4) === 'IHDR' && view.getUint32(8) === 13 && text(bytes.length - 8, 4) === 'IEND') {
    type = 'image/png'
    width = view.getUint32(16)
    height = view.getUint32(20)
  } else if (bytes.length >= 12 && bytes[0] === 255 && bytes[1] === 216 && bytes[bytes.length - 2] === 255 && bytes[bytes.length - 1] === 217) {
    type = 'image/jpeg'
    let offset = 2
    while (offset + 4 <= bytes.length) {
      if (bytes[offset] !== 255) break
      const marker = bytes[offset + 1]
      if (marker === 218 || marker === 217) break
      const length = view.getUint16(offset + 2)
      if (length < 2 || offset + 2 + length > bytes.length) break
      if ([192, 193, 194].includes(marker) && length >= 8) {
        height = view.getUint16(offset + 5)
        width = view.getUint16(offset + 7)
        break
      }
      offset += length + 2
    }
  } else if (bytes.length >= 30 && text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP' && view.getUint32(4, true) + 8 === bytes.length) {
    type = 'image/webp'
    if (text(12, 4) === 'VP8X') {
      width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16)
      height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16)
    } else if (text(12, 4) === 'VP8L' && bytes[20] === 47) {
      width = 1 + (view.getUint32(21, true) & 0x3fff)
      height = 1 + ((view.getUint32(21, true) >>> 14) & 0x3fff)
    } else if (text(12, 4) === 'VP8 ' && bytes[23] === 157 && bytes[24] === 1 && bytes[25] === 42) {
      width = view.getUint16(26, true) & 0x3fff
      height = view.getUint16(28, true) & 0x3fff
    }
  }
  if (!type || !width || !height) throw new ConvexError('Choose a valid JPG, PNG or WebP photo.')
  checkPhotoDimensions(width, height)
  return { type, width, height }
}

export async function effectivePhoto(ctx: Pick<QueryCtx, 'storage'>, product: Pick<Doc<'products'>, 'imageUrl' | 'photo'>) {
  if (product.photo?.kind === 'file') return (await ctx.storage.getUrl(product.photo.storageId)) ?? undefined
  return product.photo?.kind === 'url' ? product.photo.url : product.imageUrl
}

// Like other wishlist mutations, this uses the application's shared access model.
// File IDs can only be assigned by the internal upload completion mutation.
export async function replacePhoto(ctx: MutationCtx, productId: Id<'products'>, photo: Doc<'products'>['photo']) {
  const product = await ctx.db.get(productId)
  if (!product) throw new ConvexError('Product no longer exists.')
  await ctx.db.patch(productId, { photo })
  if (product.photo?.kind === 'file' && (photo?.kind !== 'file' || photo.storageId !== product.photo.storageId)) {
    await ctx.storage.delete(product.photo.storageId)
  }
}

export async function cleanPhotoUpload(ctx: MutationCtx, { productId, storageId }: { productId: Id<'products'>; storageId: Id<'_storage'> }) {
  const product = await ctx.db.get(productId)
  if (product?.photo?.kind !== 'file' || product.photo.storageId !== storageId) {
    if (await ctx.db.system.get(storageId)) await ctx.storage.delete(storageId)
  }
}

// Upload only when Save is pressed; canceled previews never create stored files.
export async function uploadPhoto(ctx: ActionCtx, { productId, bytes }: { productId: Id<'products'>; bytes: ArrayBuffer }): Promise<void> {
  const { type } = inspectPhoto(bytes)
  const storageId = await ctx.storage.store(new Blob([bytes], { type }))
  try {
    await ctx.scheduler.runAfter(24 * 60 * 60 * 1000, internal.products.cleanPhotoUpload, { productId, storageId })
    await ctx.runMutation(internal.products.finishPhotoUpload, { productId, storageId })
  } catch (error) {
    // Completion can succeed even if its response is lost. Check before deleting.
    await ctx.runMutation(internal.products.cleanPhotoUpload, { productId, storageId })
    throw error
  }
}
