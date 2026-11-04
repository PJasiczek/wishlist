import { describe, expect, it, vi } from 'vitest'
import { checkPhotoDimensions, cleanPhotoUpload, effectivePhoto, inspectPhoto, MAX_PHOTO_BYTES, photoUrl, replacePhoto, uploadPhoto } from './productImages'
import type { Doc, Id } from '../_generated/dataModel'
import type { MutationCtx } from '../_generated/server'
import type { ActionCtx } from '../_generated/server'

const productId = 'product1' as Id<'products'>
const storageId = 'stored1' as Id<'_storage'>
const png = () => Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1EAAAAASUVORK5CYII=', 'base64')).buffer

function context(photo?: Doc<'products'>['photo']) {
  const product = { _id: productId, name: 'Lamp', imageUrl: 'https://shop.example/lamp.jpg', photo, lowestPln: 9000 }
  const patch = vi.fn(async (_id: Id<'products'>, value: { photo?: Doc<'products'>['photo'] }) => Object.assign(product, value))
  const remove = vi.fn()
  const getUrl = vi.fn(async () => 'https://storage.example/photo')
  const ctx = { db: { get: vi.fn(async () => ({ ...product })), patch }, storage: { delete: remove, getUrl } } as unknown as MutationCtx
  return { ctx, product, patch, remove, getUrl }
}

describe('product photos', () => {
  it('validates HTTPS links without credentials', () => {
    expect(photoUrl(' https://shop.example/a.jpg ')).toBe('https://shop.example/a.jpg')
    for (const value of ['http://shop.example/a.jpg', 'javascript:alert(1)', 'https://user:pass@shop.example/a.jpg', 'file:///photo.png', 'broken']) {
      expect(() => photoUrl(value)).toThrow('HTTPS')
    }
  })

  it('reads actual file bytes and rejects oversized, SVG and corrupt headers', () => {
    expect(inspectPhoto(png())).toEqual({ type: 'image/png', width: 1, height: 1 })
    expect(() => inspectPhoto(new TextEncoder().encode('<svg></svg>').buffer)).toThrow('valid JPG')
    expect(() => inspectPhoto(new ArrayBuffer(MAX_PHOTO_BYTES + 1))).toThrow('5 MB')
    expect(() => inspectPhoto(new ArrayBuffer(0))).toThrow('5 MB')
    const broken = png().slice(0, 20)
    expect(() => inspectPhoto(broken)).toThrow('valid JPG')
  })

  it('rejects excessive dimensions and pixel count', () => {
    for (const [width, height] of [[0, 10], [8193, 1], [6000, 6000]]) {
      expect(() => checkPhotoDimensions(width, height)).toThrow('24 megapixels')
    }
    const bytes = png()
    new DataView(bytes).setUint32(16, 10000)
    expect(() => inspectPhoto(bytes)).toThrow('8192')
  })

  it('resolves manual file, manual URL, then shop image consistently', async () => {
    const { ctx, product } = context()
    expect(await effectivePhoto(ctx, product)).toBe(product.imageUrl)
    expect(await effectivePhoto(ctx, { ...product, photo: { kind: 'url', url: 'https://manual.example/a.jpg' } })).toBe('https://manual.example/a.jpg')
    expect(await effectivePhoto(ctx, { ...product, photo: { kind: 'file', storageId } })).toBe('https://storage.example/photo')
  })

  it('replaces the photo without changing shop metadata or price and deletes the old file', async () => {
    const { ctx, product, remove } = context({ kind: 'file', storageId })
    await replacePhoto(ctx, productId, { kind: 'url', url: 'https://manual.example/b.png' })
    expect(product).toMatchObject({ imageUrl: 'https://shop.example/lamp.jpg', lowestPln: 9000, photo: { kind: 'url' } })
    expect(remove).toHaveBeenCalledExactlyOnceWith(storageId)
  })

  it('restores the shop photo and does not delete external resources', async () => {
    const { ctx, product, remove } = context({ kind: 'url', url: 'https://manual.example/b.png' })
    await replacePhoto(ctx, productId, undefined)
    expect(await effectivePhoto(ctx, product)).toBe(product.imageUrl)
    expect(remove).not.toHaveBeenCalled()
  })

  it('keeps the stored file when it remains selected', async () => {
    const { ctx, remove } = context({ kind: 'file', storageId })
    await replacePhoto(ctx, productId, { kind: 'file', storageId })
    expect(remove).not.toHaveBeenCalled()
  })

  it('does not delete a previous photo if writing fails or the product is missing', async () => {
    const { ctx, patch, remove } = context({ kind: 'file', storageId })
    patch.mockRejectedValueOnce(new Error('Write failed'))
    await expect(replacePhoto(ctx, productId, undefined)).rejects.toThrow('Write failed')
    expect(remove).not.toHaveBeenCalled()
    vi.spyOn(ctx.db, 'get').mockResolvedValueOnce(null)
    await expect(replacePhoto(ctx, productId, undefined)).rejects.toThrow('no longer exists')
  })
})

describe('photo upload lifecycle', () => {
  function uploadContext() {
    const store = vi.fn<(blob: Blob) => Promise<Id<'_storage'>>>().mockResolvedValue(storageId)
    const runAfter = vi.fn()
    const runMutation = vi.fn()
    const ctx = { storage: { store }, scheduler: { runAfter }, runMutation } as unknown as ActionCtx
    return { ctx, store, runAfter, runMutation }
  }

  it('stores a validated raster and schedules cleanup before attaching it', async () => {
    const { ctx, store, runAfter, runMutation } = uploadContext()
    await uploadPhoto(ctx, { productId, bytes: png() })
    expect(store.mock.calls[0][0]).toBeInstanceOf(Blob)
    expect(runAfter).toHaveBeenCalledWith(86400000, expect.anything(), { productId, storageId })
    expect(runMutation).toHaveBeenCalledExactlyOnceWith(expect.anything(), { productId, storageId })
    expect(runAfter.mock.invocationCallOrder[0]).toBeLessThan(runMutation.mock.invocationCallOrder[0])
  })

  it('does not store invalid input and cleans up after failed attachment', async () => {
    const { ctx, store, runMutation } = uploadContext()
    await expect(uploadPhoto(ctx, { productId, bytes: new ArrayBuffer(0) })).rejects.toThrow('5 MB')
    expect(store).not.toHaveBeenCalled()
    runMutation.mockRejectedValueOnce(new Error('Product removed')).mockResolvedValueOnce(undefined)
    await expect(uploadPhoto(ctx, { productId, bytes: png() })).rejects.toThrow('Product removed')
    expect(runMutation).toHaveBeenCalledTimes(2)
  })

  it('cleanup preserves an attached file and removes an abandoned file', async () => {
    const { ctx, remove } = context({ kind: 'file', storageId })
    ctx.db.system = { get: vi.fn(async () => ({ _id: storageId })) } as unknown as MutationCtx['db']['system']
    await cleanPhotoUpload(ctx, { productId, storageId })
    expect(remove).not.toHaveBeenCalled()
    vi.spyOn(ctx.db, 'get').mockResolvedValueOnce(null)
    await cleanPhotoUpload(ctx, { productId, storageId })
    expect(remove).toHaveBeenCalledExactlyOnceWith(storageId)
  })
})
