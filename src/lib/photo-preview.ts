import { checkPhotoDimensions } from '../../convex/lib/productImages'

// The preview and the saved URL use the same referrer policy.
export function loadPhotoPreview(src: string, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    const image = new Image()
    image.referrerPolicy = 'no-referrer'
    const finish = (error?: Error) => {
      clearTimeout(timeout)
      signal.removeEventListener('abort', abort)
      image.onload = null
      image.onerror = null
      if (error) { image.src = ''; reject(error) } else resolve()
    }
    const abort = () => finish(new Error('Preview canceled.'))
    const timeout = setTimeout(() => finish(new Error('The photo did not load. Try another image link.')), 15000)
    image.onload = () => {
      try {
        checkPhotoDimensions(image.naturalWidth, image.naturalHeight)
        finish()
      } catch {
        finish(new Error('Choose a photo up to 8192 pixels per side and 24 megapixels.'))
      }
    }
    image.onerror = () => finish(new Error('Could not load this photo. Choose another file or direct image link.'))
    signal.addEventListener('abort', abort, { once: true })
    if (signal.aborted) abort()
    else image.src = src
  })
}
