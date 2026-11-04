import { useEffect, useId, useRef, useState } from 'react'
import { Dialog } from 'radix-ui'
import { useAction, useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import type { Id } from '../../convex/_generated/dataModel'
import { api } from '../../convex/_generated/api'
import { inspectPhoto, MAX_PHOTO_BYTES, photoUrl } from '../../convex/lib/productImages'
import { loadPhotoPreview } from '@/lib/photo-preview'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type Props = { productId: Id<'products'>; name: string; hasPhoto: boolean; hasManualPhoto: boolean; hasShopPhoto: boolean }
type Selection = { src: string; file?: { bytes: ArrayBuffer; name: string } }

function errorMessage(error: unknown) {
  if (error instanceof ConvexError) return String(error.data)
  return error instanceof Error ? error.message : 'Could not save this photo. Try again.'
}

// Radix supplies modal focus containment, Escape and return to the trigger.
export function ProductPhotoDialog(props: Props) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  return <div className="mt-3">
    <Dialog.Root open={open} onOpenChange={(next) => { if (!busy) setOpen(next) }}>
      <Dialog.Trigger asChild>
        <Button variant="outline" aria-label={`${props.hasPhoto ? 'Change' : 'Add'} photo for ${props.name}`}>{props.hasPhoto ? 'Change photo' : 'Add photo'}</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/75" />
        <Dialog.Content className="fixed inset-4 z-50 m-auto h-fit max-h-[calc(100%-2rem)] w-auto max-w-lg overflow-y-auto rounded-2xl border bg-card p-5 shadow-xl" onEscapeKeyDown={(event) => { if (busy) event.preventDefault() }} onPointerDownOutside={(event) => event.preventDefault()}>
          <Dialog.Title className="text-xl font-semibold">{props.hasPhoto ? 'Change photo' : 'Add photo'}</Dialog.Title>
          <Dialog.Description className="mt-2 text-sm text-muted-foreground">Choose a file or paste a direct image link for {props.name}.</Dialog.Description>
          <PhotoEditor {...props} busy={busy} onBusy={setBusy} onSaved={(message) => { setStatus(message); setOpen(false) }} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
    <p role="status" className="mt-2 text-sm empty:hidden">{status}</p>
  </div>
}

function PhotoEditor({ productId, hasManualPhoto, hasShopPhoto, busy, onBusy, onSaved }: Props & {
  busy: boolean; onBusy: (busy: boolean) => void; onSaved: (message: string) => void
}) {
  const id = useId()
  const upload = useAction(api.products.uploadPhoto)
  const setUrl = useMutation(api.products.setPhotoUrl)
  const reset = useMutation(api.products.resetPhoto)
  const [mode, setMode] = useState<'file' | 'url'>('file')
  const [url, updateUrl] = useState('')
  const [selection, setSelection] = useState<Selection>()
  const [previewing, setPreviewing] = useState(false)
  const [error, setError] = useState('')
  const controller = useRef<AbortController | null>(null)
  const objectUrl = useRef<string | undefined>(undefined)

  function clearPreview() {
    controller.current?.abort()
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = undefined
    setSelection(undefined)
    setPreviewing(false)
    setError('')
  }

  useEffect(() => () => {
    controller.current?.abort()
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
  }, [])

  async function preview(file?: File) {
    clearPreview()
    const request = new AbortController()
    controller.current = request
    setPreviewing(true)
    try {
      let next: Selection
      if (file) {
        if (file.size > MAX_PHOTO_BYTES) throw new Error('Choose a photo up to 5 MB.')
        const bytes = await file.arrayBuffer()
        if (request.signal.aborted) return
        const { type } = inspectPhoto(bytes)
        const src = URL.createObjectURL(new Blob([bytes], { type }))
        objectUrl.current = src
        next = { src, file: { bytes, name: file.name } }
      } else next = { src: photoUrl(url) }
      await loadPhotoPreview(next.src, request.signal)
      if (!request.signal.aborted) setSelection(next)
    } catch (error) {
      if (!request.signal.aborted) setError(errorMessage(error))
    } finally {
      if (!request.signal.aborted) setPreviewing(false)
    }
  }

  async function save(restore = false) {
    if (busy || (!restore && !selection)) return
    onBusy(true)
    setError('')
    try {
      if (restore) await reset({ productId })
      else if (selection?.file) await upload({ productId, bytes: selection.file.bytes })
      else if (selection) await setUrl({ productId, url: selection.src })
      onSaved(restore ? hasShopPhoto ? 'Shop photo restored.' : 'Photo removed.' : 'Photo saved.')
    } catch (error) {
      setError(error instanceof ConvexError ? String(error.data) : 'Could not save this photo. Try again.')
    } finally { onBusy(false) }
  }

  return <div className="mt-5">
    <fieldset disabled={busy} className="min-w-0">
      <legend className="sr-only">Photo source</legend>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={mode === 'file' ? 'default' : 'outline'} aria-pressed={mode === 'file'} onClick={() => { clearPreview(); setMode('file') }}>Choose file</Button>
        <Button type="button" variant={mode === 'url' ? 'default' : 'outline'} aria-pressed={mode === 'url'} onClick={() => { clearPreview(); setMode('url') }}>Use image link</Button>
      </div>
      {mode === 'file' ? <div className="mt-4">
        <label htmlFor={id} className="mb-2 block text-sm">Photo file</label>
        <input id={id} type="file" accept="image/jpeg,image/png,image/webp" aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} className="block min-h-11 w-full min-w-0 rounded-lg border border-input p-2 text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-secondary file:px-3 file:text-foreground" onChange={(event) => { const file = event.target.files?.[0]; if (file) void preview(file); else clearPreview() }} />
      </div> : <div className="mt-4">
        <label htmlFor={id} className="mb-2 block text-sm">Image link</label>
        <Input id={id} type="url" autoComplete="off" value={url} aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} placeholder="https://shop.example/photo.jpg" onChange={(event) => { clearPreview(); updateUrl(event.target.value) }} />
        <Button type="button" variant="outline" className="mt-3" onClick={() => void preview()} disabled={!url.trim() || previewing}>Preview image</Button>
      </div>}
      <p id={`${id}-hint`} className="mt-2 text-sm text-muted-foreground">{mode === 'file' ? 'JPG, PNG or WebP. Up to 5 MB, 8192 pixels per side and 24 megapixels.' : 'Paste a direct HTTPS image link. The image must stay available at that address.'}</p>
    </fieldset>
    <p role="status" className="mt-3 text-sm">{previewing ? 'Loading preview…' : selection ? 'Preview loaded. Ready to save.' : ''}</p>
    {selection && <figure className="mt-3">
      <img src={selection.src} alt="Preview of your selection" referrerPolicy="no-referrer" className="h-52 w-full rounded-xl bg-[#e6e5df] object-contain p-3" onError={() => { setSelection(undefined); setError('Could not load this photo. Choose another file or direct image link.') }} />
      <figcaption className="mt-2 break-words text-sm text-muted-foreground">{selection.file?.name ?? 'New photo from image link'}</figcaption>
    </figure>}
    <p id={`${id}-error`} role="alert" className="mt-3 text-sm text-destructive empty:hidden">{error}</p>
    <div className="mt-5 flex flex-wrap gap-2">
      <Button type="button" disabled={!selection || busy || previewing} onClick={() => void save()}>{busy ? 'Saving…' : 'Save photo'}</Button>
      <Dialog.Close asChild><Button type="button" variant="outline" disabled={busy}>Cancel</Button></Dialog.Close>
    </div>
    {hasManualPhoto && <Button type="button" variant="ghost" disabled={busy} className="mt-3" onClick={() => void save(true)}>{hasShopPhoto ? 'Restore shop photo' : 'Remove photo'}</Button>}
    <p role="status" className="mt-2 text-sm">{busy ? 'Saving photo…' : ''}</p>
  </div>
}
