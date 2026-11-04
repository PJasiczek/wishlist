import { useId, useRef, useState } from 'react'
import { Dialog, DropdownMenu } from 'radix-ui'
import { MoreHorizontal } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { useMutation } from 'convex/react'
import { ConvexError } from 'convex/values'
import type { ReactNode } from 'react'
import type { Doc, Id } from '../../convex/_generated/dataModel'
import { api } from '../../convex/_generated/api'
import { SUGGESTED_CATEGORIES, categoryName } from '../../convex/lib/categories'
import { SizeFields, useSizeDraft } from '@/components/size-fields'
import { sizeFromInput, sizeKind } from '../../convex/lib/sizes'
import type { ProductSize } from '../../convex/lib/sizes'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

export const categoriesQuery = convexQuery(api.products.listCategories, {})

function errorMessage(error: unknown) {
  return error instanceof ConvexError ? String(error.data) : 'Saving failed. Try again.'
}

// Radix handles focus trapping, Escape and focus return for every category dialog.
function CategoryDialog({ title, trigger, children, open, onOpenChange, restoreFocus }: {
  title: string; trigger?: ReactNode; children: ReactNode; open: boolean; onOpenChange: (open: boolean) => void; restoreFocus?: () => void
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-black/75" />
      <Dialog.Content aria-describedby={undefined} onCloseAutoFocus={(event) => {
        if (restoreFocus) { event.preventDefault(); restoreFocus() }
      }} className="fixed inset-4 z-50 m-auto h-fit max-h-[calc(100%-2rem)] w-auto max-w-lg overflow-y-auto rounded-2xl border bg-background p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <Dialog.Title className="text-xl font-semibold">{title}</Dialog.Title>
          <Dialog.Close asChild><Button variant="ghost" type="button">Close</Button></Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

function CategoryEditor({ category, onSaved }: { category?: Doc<'categories'>; onSaved: (id: Id<'categories'>) => void }) {
  const id = useId()
  const save = useMutation(api.products.saveCategory)
  const [name, setName] = useState(category?.name ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return <form className="grid gap-3" onSubmit={async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const saved = await save({ id: category?._id, name })
      onSaved(saved)
    } catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
  }}>
    <label htmlFor={id}>Category name</label>
    <Input id={id} className="h-11" value={name} onChange={(event) => setName(event.target.value)} aria-invalid={!!error} aria-describedby={`${id}-hint ${id}-error`} />
    <p id={`${id}-hint`} className="text-sm text-muted-foreground">1 to 40 characters. Choose any name that helps you organize your wishlist.</p>
    {category && sizeKind(category.name) !== sizeKind(name) && sizeKind(category.name) && <p role="status" className="text-sm text-muted-foreground">Renaming to this category type will clear its products' sizes.</p>}
    <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
    <Button type="submit" disabled={busy}>{busy ? 'Saving…' : category ? 'Save name' : 'Create category'}</Button>
  </form>
}

export function CategoryPicker({ value, onChange, disabled = false, label = 'Category' }: {
  value?: Id<'categories'>; onChange: (value: Id<'categories'> | undefined) => void; disabled?: boolean; label?: string
}) {
  const id = useId()
  const query = useQuery(categoriesQuery)
  const categories = query.data ?? []
  return <div className="grid min-w-0 gap-2">
    <label htmlFor={id} className="text-sm font-medium">{label}</label>
    <Select value={value ?? 'uncategorized'} disabled={disabled || !query.data} onValueChange={(value) => {
      onChange(categories.find((category) => category._id === value)?._id)
    }}>
      <SelectTrigger id={id} className="wishlist-sort w-full min-w-0 rounded-full bg-card font-medium text-foreground"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="uncategorized">Uncategorized</SelectItem>
        {value && !categories.some((category) => category._id === value) && <SelectItem value={value} disabled>Category no longer exists. Choose another.</SelectItem>}
        {categories.map((category) => <SelectItem key={category._id} value={category._id}>{category.name}</SelectItem>)}
      </SelectContent>
    </Select>
    {query.isPending && <p role="status" className="text-sm">Loading categories…</p>}
    {query.isError && <div role="alert"><p>Could not load categories.</p><Button type="button" variant="outline" onClick={() => void query.refetch()}>Retry categories</Button></div>}
  </div>
}

export function ProductCategory({ productId, categoryId, name, size }: { productId: Id<'products'>; categoryId?: Id<'categories'>; name: string; size?: ProductSize }) {
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState('')
  // Stable across remounts when the card moves between category shelves.
  const triggerId = `product-category-${productId}`
  return <div className="relative z-10 min-w-0">
    <CategoryDialog title={`Category & size for ${name}`} open={open} onOpenChange={setOpen} restoreFocus={() => (document.getElementById(triggerId) ?? document.getElementById('products-title'))?.focus()} trigger={<Button id={triggerId} type="button" variant="outline" aria-label={`Change category and size for ${name}`}>Category &amp; size</Button>}>
      {open && <ProductCategoryEditor productId={productId} categoryId={categoryId} size={size} onSaved={() => {
        setStatus('Category and size updated.')
        setOpen(false)
      }} />}
    </CategoryDialog>
    <p role="status" className="mt-1 text-sm">{!open && status}</p>
  </div>
}

function ProductCategoryEditor({ productId, categoryId, size: initialSize, onSaved }: {
  productId: Id<'products'>; categoryId?: Id<'categories'>; size?: ProductSize; onSaved: () => void
}) {
  const id = useId()
  const categories = useQuery(categoriesQuery)
  const update = useMutation(api.products.setCategory)
  const [selected, setSelected] = useState(categoryId)
  const category = categories.data?.find((category) => category._id === selected)
  const size = useSizeDraft(category?.name, initialSize)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <form className="grid gap-4" onSubmit={async (event) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await update({ productId, categoryId: selected, size: sizeFromInput(size.value, category?.name) })
      onSaved()
    } catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
  }}>
    <CategoryPicker value={selected} onChange={(value) => { setSelected(value); size.onChange(''); setError('') }} disabled={busy} />
    <SizeFields categoryName={category?.name} {...size} disabled={busy} errorId={error ? `${id}-error` : undefined} />
    <p role="status" className="text-sm text-muted-foreground">{initialSize && initialSize.kind !== sizeKind(category?.name) ? 'Saving this category will clear the previous size.' : ''}</p>
    <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>
    <Button type="submit" disabled={busy || !categories.data}>{busy ? 'Saving…' : 'Save changes'}</Button>
  </form>
}

function ManagedCategory({ category, count, onStatus }: { category: Doc<'categories'>; count: number; onStatus: (message: string) => void }) {
  const remove = useMutation(api.products.deleteCategory)
  const [rename, setRename] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <li className="border-b py-4">
    <p className="break-words font-medium">{category.name} <span className="text-muted-foreground">· {count} products</span></p>
    <div className="mt-2 flex flex-wrap gap-2">
      <CategoryDialog title={`Rename ${category.name}`} open={rename} onOpenChange={setRename} trigger={<Button type="button" variant="outline" aria-label={`Rename ${category.name}`}>Rename</Button>}>
        {rename && <CategoryEditor category={category} onSaved={() => { setRename(false); onStatus('Category renamed.') }} />}
      </CategoryDialog>
      <CategoryDialog title={`Delete ${category.name}?`} open={confirm} onOpenChange={setConfirm} trigger={<Button type="button" variant="ghost" aria-label={`Delete ${category.name}`}>Delete</Button>}>
        <p>{count} products will move to Uncategorized. Saved sizes will be cleared. Your products and their price history will stay on your wishlist.</p>
        <div className="mt-4 flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => setConfirm(false)}>Keep category</Button>
          <Button type="button" variant="destructive" disabled={busy} onClick={async () => {
            if (busy) return
            setBusy(true)
            try { await remove({ id: category._id }); onStatus('Category deleted. Products moved to Uncategorized.') }
            catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
          }}>{busy ? 'Deleting…' : 'Delete category'}</Button></div>
        <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>
      </CategoryDialog>
    </div>
  </li>
}

export function ManageCategories({ counts }: { counts: Map<string, number> }) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const createRef = useRef<HTMLButtonElement>(null)
  const query = useQuery(categoriesQuery)
  const save = useMutation(api.products.saveCategory)
  const [open, setOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const categories = query.data ?? []
  const suggestions = SUGGESTED_CATEGORIES.filter((name) => !categories.some((category) => category.normalizedName === categoryName(name).normalizedName))
  return <>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild><Button ref={triggerRef} type="button" variant="ghost" size="icon" aria-label="Collection actions"><MoreHorizontal aria-hidden="true" /></Button></DropdownMenu.Trigger>
      <DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={6} className="z-30 min-w-48 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg" onCloseAutoFocus={(event) => { if (open) event.preventDefault() }}>
        <DropdownMenu.Item className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm outline-none focus:bg-accent focus:text-accent-foreground" onSelect={() => setOpen(true)}>Manage categories</DropdownMenu.Item>
      </DropdownMenu.Content></DropdownMenu.Portal>
    </DropdownMenu.Root>
    <CategoryDialog title="Manage categories" open={open} onOpenChange={setOpen} restoreFocus={() => triggerRef.current?.focus()}>
    {query.isPending && <p role="status">Loading categories…</p>}
    {query.isError && <div role="alert"><p>Could not load categories.</p><Button onClick={() => void query.refetch()}>Retry</Button></div>}
    <CategoryDialog title="Create category" open={creating} onOpenChange={setCreating} trigger={<Button ref={createRef} type="button">Create category</Button>}>
      {creating && <CategoryEditor onSaved={() => { setCreating(false); setStatus('Category created.') }} />}
    </CategoryDialog>
    <p role="status" className="mt-3 text-sm">{status}</p>
    <ul>{categories.map((category) => <ManagedCategory key={category._id} category={category} count={counts.get(category._id) ?? 0} onStatus={(message) => {
      setStatus(message)
      if (message.startsWith('Category deleted.')) createRef.current?.focus()
    }} />)}</ul>
    {query.data && <><h3 className="mt-5 font-medium">Suggested categories</h3><p className="mt-1 text-sm text-muted-foreground">Add the categories you want. You can rename or delete them later.</p>
      <div className="mt-3 flex flex-wrap gap-2">{suggestions.map((name) => <Button key={name} type="button" variant="outline" disabled={busy} className="h-auto min-h-11 max-w-full whitespace-normal text-left" onClick={async () => {
        setBusy(true)
        try { await save({ name }); setStatus(`Added ${name}.`) } catch (error) { setStatus(errorMessage(error)) } finally { setBusy(false) }
      }}>Add {name}</Button>)}</div></>}
    </CategoryDialog>
  </>
}
