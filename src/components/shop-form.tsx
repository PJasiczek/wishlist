import { useId, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { useAction, useMutation } from 'convex/react'
import type { Doc, Id } from '../../convex/_generated/dataModel'
import { api } from '../../convex/_generated/api'
import { shopFromUrl } from '../../convex/lib/pageReader'
import { FormDialog, errorMessage } from '@/components/form-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const shopsQuery = convexQuery(api.shops.list, {})

// Best guess of the host the server will save, for the duplicate warning while typing.
function hostOf(value: string): string | undefined {
  const trimmed = value.trim()
  if (!trimmed) return undefined
  try { return shopFromUrl(/^[a-z][a-z\d+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`) } catch { return undefined }
}

const fieldClass = 'h-11 rounded-xl'

// Add or edit one shop. Adding reads the shop's name from its page once the link is
// entered; the name stays editable and the form never waits for the reading.
function ShopForm({ shop, defaultCategoryId, onSaved }: {
  shop?: Doc<'shops'>; defaultCategoryId?: Id<'shopCategories'>; onSaved: (name: string) => void
}) {
  const id = useId()
  const { data } = useQuery(shopsQuery)
  const save = useMutation(api.shops.save)
  const readName = useAction(api.shops.readName)
  const [url, setUrl] = useState(shop?.url ?? '')
  const [name, setName] = useState(shop?.name ?? '')
  const [note, setNote] = useState(shop?.note ?? '')
  const [categoryId, setCategoryId] = useState(shop?.categoryId ?? defaultCategoryId)
  const [reading, setReading] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const host = hostOf(url)
  const duplicate = data?.shops.find((other) => other.host === host && other._id !== shop?._id)
  const duplicateCategory = data?.categories.find((category) => category._id === duplicate?.categoryId)

  async function suggestName() {
    if (shop || name.trim() || !host || duplicate) return
    setReading('Reading page…')
    try {
      const result = await readName({ url })
      setName((current) => current || result.name || '')
      setReading(result.name ? 'Name read from the page.' : 'Could not read the name. Type one.')
    } catch (error) {
      setReading('')
      setError(errorMessage(error))
    }
  }

  return <form className="grid gap-4" onSubmit={async (event) => {
    event.preventDefault()
    if (busy || duplicate) return
    setBusy(true)
    setError('')
    try {
      await save({ id: shop?._id, url, name, note: note || undefined, categoryId })
      onSaved(name.trim())
    } catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
  }}>
    <div className="grid gap-2">
      <label htmlFor={`${id}-url`} className="text-sm font-medium">Shop link</label>
      <Input id={`${id}-url`} className={fieldClass} inputMode="url" autoComplete="url" required value={url} placeholder="https://www.bike24.com"
        aria-describedby={`${id}-duplicate ${id}-error`} aria-invalid={!!duplicate}
        onChange={(event) => { setUrl(event.target.value); setError('') }} onBlur={() => void suggestName()} />
      {/* Live regions stay rendered (never display: none) so screen readers announce changes. */}
      <div id={`${id}-duplicate`} role="status">
        {duplicate && <p className="rounded-lg border border-l-4 border-l-primary px-3 py-2 text-sm">
          You already saved {duplicate.name} in {duplicateCategory?.name ?? 'Uncategorized'}.{' '}
          <Link to="/shops" search={{ category: duplicate.categoryId ?? 'uncategorized', q: duplicate.host }} className="inline-flex min-h-11 items-center underline">Show it</Link>
        </p>}
      </div>
    </div>
    <div className="grid gap-2">
      <label htmlFor={`${id}-name`} className="text-sm font-medium">Name</label>
      <Input id={`${id}-name`} className={fieldClass} required maxLength={100} value={name} aria-describedby={`${id}-reading`} onChange={(event) => setName(event.target.value)} />
      <p id={`${id}-reading`} role="status" className="text-sm text-muted-foreground">{reading}</p>
    </div>
    <div className="grid gap-2">
      <label htmlFor={`${id}-category`} className="text-sm font-medium">Category</label>
      <Select value={categoryId ?? 'uncategorized'} onValueChange={(value) => setCategoryId(data?.categories.find((category) => category._id === value)?._id)}>
        <SelectTrigger id={`${id}-category`} className="w-full rounded-full bg-card"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="uncategorized">Uncategorized</SelectItem>
          {data?.categories.map((category) => <SelectItem key={category._id} value={category._id}>{category.name}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
    <div className="grid gap-2">
      <label htmlFor={`${id}-note`} className="text-sm font-medium">Note (optional)</label>
      <textarea id={`${id}-note`} rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)}
        aria-describedby={`${id}-note-hint`}
        className="w-full min-w-0 rounded-xl border border-input bg-input/30 px-3 py-2 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm" />
      <p id={`${id}-note-hint`} className="text-sm text-muted-foreground">Why you keep this shop, e.g. free shipping over 200 zł.</p>
    </div>
    <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
    <Button type="submit" disabled={busy || !!duplicate}>{busy ? 'Saving…' : shop ? 'Save changes' : 'Save shop'}</Button>
  </form>
}

// Dialog around ShopForm. onSaved gets the saved name for the caller's status message.
export function ShopDialog({ title, trigger, shop, defaultCategoryId, open, onOpenChange, onSaved, restoreFocus }: {
  title: string; trigger?: ReactNode; shop?: Doc<'shops'>; defaultCategoryId?: Id<'shopCategories'>
  open: boolean; onOpenChange: (open: boolean) => void; onSaved: (name: string) => void; restoreFocus?: () => void
}) {
  return <FormDialog title={title} trigger={trigger} open={open} onOpenChange={onOpenChange} restoreFocus={restoreFocus}>
    {open && <ShopForm shop={shop} defaultCategoryId={defaultCategoryId} onSaved={(name) => { onOpenChange(false); onSaved(name) }} />}
  </FormDialog>
}

// Create or rename a shop category.
export function ShopCategoryDialog({ category, trigger, open, onOpenChange, onSaved }: {
  category?: Doc<'shopCategories'>; trigger: ReactNode; open: boolean; onOpenChange: (open: boolean) => void
  onSaved: (id: Id<'shopCategories'>) => void
}) {
  const id = useId()
  const save = useMutation(api.shops.saveCategory)
  const [name, setName] = useState(category?.name ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <FormDialog title={category ? `Rename ${category.name}` : 'New category'} trigger={trigger} open={open} onOpenChange={(next) => {
    onOpenChange(next)
    if (next) { setName(category?.name ?? ''); setError('') }
  }}>
    <form className="grid gap-3" onSubmit={async (event) => {
      event.preventDefault()
      if (busy) return
      setBusy(true)
      setError('')
      try {
        const saved = await save({ id: category?._id, name })
        onOpenChange(false)
        onSaved(saved)
      } catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
    }}>
      <label htmlFor={id} className="text-sm font-medium">Category name</label>
      <Input id={id} className={fieldClass} required value={name} onChange={(event) => setName(event.target.value)} aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} />
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">1 to 40 characters, e.g. Bikes or Electronics.</p>
      <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
      <Button type="submit" disabled={busy}>{busy ? 'Saving…' : category ? 'Save name' : 'Create category'}</Button>
    </form>
  </FormDialog>
}
