import { useId, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { useMutation } from 'convex/react'
import { DropdownMenu } from 'radix-ui'
import { ExternalLink, MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import type { Doc, Id } from '../../convex/_generated/dataModel'
import { api } from '../../convex/_generated/api'
import { FormDialog, errorMessage } from '@/components/form-dialog'
import { ShopCategoryDialog, ShopDialog, shopsQuery } from '@/components/shop-form'
import { TrackedProducts } from '@/components/shop-tracked'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { filterShops, type ShopSearch } from '@/lib/shop-view'
import { cn } from '@/lib/utils'

const trackedQuery = convexQuery(api.shopLinks.tracked, {})
const HEADING_ID = 'shops-current'

const focusById = (id: string) => document.getElementById(id)?.focus()

// Variant B (docs/design/2026-12-06-saved-sites/saved-sites.html): a category rail on
// the left, the selected category's shops on the right. Below md the rail becomes a select.
export function ShopList({ search }: { search: ShopSearch }) {
  const { data } = useSuspenseQuery(shopsQuery)
  const tracked = useQuery(trackedQuery)
  const navigate = useNavigate({ from: '/shops' })
  const selectId = useId()
  const searchId = useId()
  const [adding, setAdding] = useState(false)
  const [status, setStatus] = useState('')

  const { shops, categories } = data
  const category = categories.find((item) => item._id === search.category)
  const unavailable = !!search.category && search.category !== 'uncategorized' && !category
  const view = { ...search, category: unavailable ? undefined : search.category }
  const visible = filterShops(shops, view)
  const inView = filterShops(shops, { category: view.category })
  const title = category?.name ?? (view.category === 'uncategorized' ? 'Uncategorized' : 'All shops')
  const categoryName = new Map(categories.map((item) => [item._id, item.name]))
  const trackedBy = new Map(tracked.data?.map((entry) => [entry.shopId, entry.products]))
  const options = [
    { id: 'all', name: 'All shops', count: shops.length },
    ...categories.map((item) => ({ id: item._id, name: item.name, count: shops.filter((shop) => shop.categoryId === item._id).length })),
    { id: 'uncategorized', name: 'Uncategorized', count: shops.filter((shop) => !shop.categoryId).length },
  ]
  const toCategory = (id: string) => ({ category: id === 'all' ? undefined : id, q: search.q })

  return <>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl">Shops</h1>
        <p className="mt-2 text-sm text-muted-foreground">{shops.length} shops in {categories.length} categories</p>
      </div>
      <ShopDialog title="Add shop" open={adding} onOpenChange={setAdding} defaultCategoryId={category?._id}
        trigger={<Button type="button"><Plus aria-hidden="true" />Add shop</Button>}
        onSaved={(name) => setStatus(`Saved ${name}.`)} />
    </div>
    <p role="status" className="mt-2 text-sm">{status}</p>

    <div className="mt-6 grid gap-8 md:grid-cols-[15rem_minmax(0,1fr)]">
      <nav aria-labelledby={`${selectId}-rail`} className="hidden md:block">
        <div className="mb-2 flex items-center justify-between">
          <h2 id={`${selectId}-rail`} className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">Categories</h2>
          <NewCategoryButton onCreated={(id) => void navigate({ search: toCategory(id) })} />
        </div>
        <ul className="grid gap-1">
          {options.map((option) => {
            const current = (view.category ?? 'all') === option.id
            return <li key={option.id}>
              <Link to="/shops" search={toCategory(option.id)} aria-current={current ? 'page' : undefined}
                className={cn('relative flex min-h-11 items-center justify-between gap-3 rounded-xl px-3.5 hover:bg-accent', current && "bg-accent font-semibold before:absolute before:inset-y-3 before:left-1 before:w-[3px] before:rounded-full before:bg-primary before:content-['']")}>
                <span className="min-w-0 break-words">{option.name}</span>
                <span className="tabular-nums text-sm text-muted-foreground">{option.count}</span>
              </Link>
            </li>
          })}
        </ul>
      </nav>

      <div className="flex flex-wrap items-end gap-2 md:hidden">
        <div className="grid min-w-0 flex-1 gap-2">
          <label htmlFor={selectId} className="text-sm font-medium">Category</label>
          <Select value={view.category ?? 'all'} onValueChange={(value) => void navigate({ search: toCategory(value) })}>
            <SelectTrigger id={selectId} className="w-full rounded-full bg-card font-medium"><SelectValue /></SelectTrigger>
            <SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.name} · {option.count}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <NewCategoryButton onCreated={(id) => void navigate({ search: toCategory(id) })} />
      </div>

      <section aria-labelledby={HEADING_ID} className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 id={HEADING_ID} tabIndex={-1} className="text-2xl font-semibold tracking-tight">
            {title} <span className="text-base font-normal text-muted-foreground">· {inView.length} shops</span>
          </h2>
          {category && <CategoryActions category={category} count={inView.length} onDeleted={() => {
            setStatus(`Category deleted. Its shops moved to Uncategorized.`)
            void navigate({ search: { q: search.q } }).then(() => focusById(HEADING_ID))
          }} />}
        </div>
        {unavailable && <p role="status" className="mb-4">This category no longer exists. Showing all shops.</p>}

        {shops.length > 0 && <div role="search" className="mb-4">
          <label htmlFor={searchId} className="sr-only">Search shops</label>
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input id={searchId} type="search" placeholder="Search shops" className="h-11 rounded-full pl-10" value={search.q ?? ''}
              onChange={(event) => void navigate({ search: { category: search.category, q: event.target.value || undefined }, replace: true })} />
          </div>
        </div>}
        <p role="status" className="mb-3 text-sm text-muted-foreground">{shops.length > 0 && `${visible.length} shops shown`}</p>

        {shops.length === 0 ? <EmptyPanel title="Save your first shop" text="Add a link to a shop you like coming back to." />
          : visible.length === 0 ? (search.q
            ? <EmptyPanel title={`No shops match “${search.q}”.`} text="Try another name or domain.">
                <Button type="button" variant="outline" onClick={() => void navigate({ search: { category: search.category } })}>Clear search</Button>
              </EmptyPanel>
            : <EmptyPanel title={`No shops in ${title} yet.`} text="Add one, or move a shop here with Edit.">
                <Button type="button" onClick={() => setAdding(true)}>Add shop</Button>
              </EmptyPanel>)
          : <ul className="grid gap-3">
            {visible.map((shop, index) => <ShopRow key={shop._id} shop={shop}
              categoryName={view.category ? undefined : (shop.categoryId && categoryName.get(shop.categoryId)) || 'Uncategorized'}
              afterRemove={() => focusById(rowLinkId(visible[index + 1]?._id ?? visible[index - 1]?._id) ?? HEADING_ID)}
              onStatus={setStatus}>
              <TrackedProducts products={trackedBy.get(shop._id)} />
            </ShopRow>)}
          </ul>}
      </section>
    </div>
  </>
}

function rowLinkId(id?: Id<'shops'>) {
  return id && `shop-${id}`
}

function EmptyPanel({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return <div className="rounded-2xl border border-dashed p-6">
    <p className="font-medium">{title}</p>
    <p className="mt-1 text-sm text-muted-foreground">{text}</p>
    {children && <div className="mt-3">{children}</div>}
  </div>
}

function NewCategoryButton({ onCreated }: { onCreated: (id: Id<'shopCategories'>) => void }) {
  const [open, setOpen] = useState(false)
  return <ShopCategoryDialog open={open} onOpenChange={setOpen} onSaved={onCreated}
    trigger={<Button type="button" variant="ghost" size="icon" aria-label="New category"><Plus aria-hidden="true" /></Button>} />
}

function CategoryActions({ category, count, onDeleted }: { category: Doc<'shopCategories'>; count: number; onDeleted: () => void }) {
  const remove = useMutation(api.shops.removeCategory)
  const [renaming, setRenaming] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <div className="flex gap-1">
    <ShopCategoryDialog category={category} open={renaming} onOpenChange={setRenaming} onSaved={() => undefined}
      trigger={<Button type="button" variant="ghost" size="icon" aria-label={`Rename ${category.name}`}><Pencil aria-hidden="true" /></Button>} />
    <FormDialog title={`Delete ${category.name}?`} open={confirming} onOpenChange={setConfirming}
      trigger={<Button type="button" variant="ghost" size="icon" aria-label={`Delete ${category.name}`}><Trash2 aria-hidden="true" /></Button>}>
      <p>{count} shops will move to Uncategorized. No shop is deleted.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => setConfirming(false)}>Keep category</Button>
        <Button type="button" variant="destructive" disabled={busy} onClick={async () => {
          setBusy(true)
          try { await remove({ id: category._id }); setConfirming(false); onDeleted() }
          catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
        }}>{busy ? 'Deleting…' : 'Delete category'}</Button>
      </div>
      <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>
    </FormDialog>
  </div>
}

// The shop's own icon, loaded from the shop's domain (no third-party icon service):
// the icon its page declares, else /favicon.ico, else the first letter of its name.
function ShopIcon({ shop }: { shop: Doc<'shops'> }) {
  const sources = [shop.iconUrl, `https://${shop.host}/favicon.ico`].filter((src) => src !== undefined)
  const [failed, setFailed] = useState(0)
  const src = sources[failed]
  if (!src) return <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl border bg-accent font-bold">{[...shop.name][0]?.toLocaleUpperCase()}</span>
  return <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border bg-[#e6e5df] p-1.5">
    <img key={src} src={src} alt="" width={28} height={28} loading="lazy" referrerPolicy="no-referrer" className="size-7 object-contain" onError={() => setFailed((count) => count + 1)} />
  </span>
}

function ShopRow({ shop, categoryName, afterRemove, onStatus, children }: {
  shop: Doc<'shops'>; categoryName?: string; afterRemove: () => void; onStatus: (message: string) => void; children?: ReactNode
}) {
  const remove = useMutation(api.shops.remove)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState('')
  return <li className="wishlist-card flex items-start gap-4 rounded-2xl border p-4">
    <ShopIcon key={shop.iconUrl ?? 'none'} shop={shop} />
    <div className="min-w-0 flex-1">
      <a id={rowLinkId(shop._id)} href={shop.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-6 items-center gap-1.5 text-lg font-semibold break-words hover:underline">
        {shop.name}<ExternalLink aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" /><span className="sr-only"> (opens in a new tab)</span>
      </a>
      <p className="text-sm text-muted-foreground">{shop.host}{shop.country && ` · ${shop.country}`}{categoryName && ` · ${categoryName}`}</p>
      {shop.note && <p className="mt-1 text-sm break-words text-muted-foreground">{shop.note}</p>}
      {children}
      <p role="alert" className="text-sm text-destructive">{error}</p>
    </div>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button ref={triggerRef} type="button" variant="ghost" size="icon" aria-label={`Actions for ${shop.name}`}><MoreHorizontal aria-hidden="true" /></Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} className="z-30 min-w-40 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg"
          onCloseAutoFocus={(event) => { if (editing || confirming) event.preventDefault() }}>
          <DropdownMenu.Item className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm outline-none focus:bg-accent" onSelect={() => setEditing(true)}>Edit</DropdownMenu.Item>
          <DropdownMenu.Item className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 text-sm outline-none focus:bg-accent" onSelect={() => setConfirming(true)}>Delete</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
    <ShopDialog title={`Edit ${shop.name}`} shop={shop} open={editing} onOpenChange={setEditing}
      restoreFocus={() => triggerRef.current?.focus()} onSaved={(name) => onStatus(`Saved ${name}.`)} />
    <FormDialog title={`Delete ${shop.name}?`} open={confirming} onOpenChange={setConfirming} restoreFocus={() => triggerRef.current?.focus()}>
      <p>The shop leaves this list. Products you track there stay on your wishlist.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="outline" onClick={() => setConfirming(false)}>Keep shop</Button>
        <Button type="button" variant="destructive" onClick={async () => {
          try {
            await remove({ id: shop._id })
            onStatus(`Deleted ${shop.name}.`)
            // The row and this dialog unmount with the update; move focus once they're gone.
            setTimeout(afterRemove)
          } catch (error) { setError(errorMessage(error)); setConfirming(false) }
        }}>Delete shop</Button>
      </div>
    </FormDialog>
  </li>
}
