import { useEffect, useRef, useState } from 'react'
import { useAction, useMutation, useQuery } from 'convex/react'
import { ConvexError } from 'convex/values'
import { ArrowDown, ArrowUp, GripVertical, RefreshCw, Trash2 } from 'lucide-react'
import { api } from '../../convex/_generated/api'
import type { Doc, Id } from '../../convex/_generated/dataModel'
import { moveItem } from '../../convex/lib/perfumes'
import { formatMoney } from '@/lib/money'
import { AddPerfumeForm } from './add-perfume-form'
import { Button } from './ui/button'

// The line under a fragrance's name. Leaves the brand out when it is unknown or the name already starts with it.
function perfumeDetails({ name, brand, volume }: Pick<Doc<'perfumes'>, 'name' | 'brand' | 'volume'>) {
  return !brand || name.toLowerCase().startsWith(brand.toLowerCase()) ? volume : `${brand} · ${volume}`
}

export function PerfumeList() {
  const items = useQuery(api.products.listPerfumes)
  const reorder = useMutation(api.products.reorderPerfumes)
  const remove = useMutation(api.products.setPerfumeRemoved)
  const read = useAction(api.pages.readPerfume)
  const updatePrice = useMutation(api.products.updatePerfumePrice)
  const [pending, setPending] = useState<Id<'perfumes'>[]>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [undo, setUndo] = useState<{ id: Id<'perfumes'>; name: string }>()
  const [target, setTarget] = useState<number>()
  const drag = useRef<{ id: Id<'perfumes'>; to: number; pointerId: number; handle: HTMLButtonElement } | null>(null)
  const listRef = useRef<HTMLOListElement>(null)

  function cancelDrag() {
    const active = drag.current
    drag.current = null
    setTarget(undefined)
    if (active?.handle.hasPointerCapture(active.pointerId)) active.handle.releasePointerCapture(active.pointerId)
  }

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape' && drag.current) { cancelDrag(); setStatus('Move cancelled.') }
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [])

  async function move(from: number, to: number) {
    if (!items || busy || from === to) return
    const previous = items.map((item) => item._id)
    const ids = moveItem(previous, from, to)
    setPending(ids)
    setBusy(true)
    try {
      await reorder({ ids, previous })
      setStatus(`${items[from].name}: position ${to + 1} of ${items.length}.`)
      requestAnimationFrame(() => document.getElementById(`perfume-handle-${items[from]._id}`)?.focus())
    } catch (error) {
      setStatus(error instanceof ConvexError ? String(error.data) : 'Couldn’t save the order. The saved order has been restored.')
    } finally { setPending(undefined); setBusy(false) }
  }

  async function setRemoved(id: Id<'perfumes'>, name: string, removed: boolean) {
    setBusy(true)
    try {
      await remove({ id, removed })
      setUndo(removed ? { id, name } : undefined)
      setStatus(removed ? `Removed ${name}. You can undo this.` : `Restored ${name}.`)
      document.getElementById('perfume-ranking')?.focus()
    } catch { setStatus('Couldn’t save the change. Try again.') }
    finally { setBusy(false) }
  }

  async function refresh(id: Id<'perfumes'>, url: string) {
    setBusy(true)
    setStatus('Checking the price on PerfumeHub…')
    try {
      const { reading } = await read({ url })
      if (reading.kind !== 'full' || reading.price.currency !== 'PLN') {
        setStatus('The price couldn’t be read. The previous price and date are unchanged.')
        return
      }
      await updatePrice({ id, pricePln: reading.price.amount })
      setStatus('Price refreshed.')
    } catch { setStatus('Couldn’t refresh the price. The previous reading has been kept.') }
    finally { setBusy(false) }
  }

  const ordered = pending && items ? pending.flatMap((id) => items.filter((item) => item._id === id)) : items

  return (
    <section lang="en" aria-labelledby="perfumes-title">
      <h1 id="perfumes-title" className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
        Your next<br /><span className="wishlist-title-tag">fragrance.</span>
      </h1>
      <p className="mt-4 text-muted-foreground">Ranked from 1 to n. You decide what to buy next.</p>
      <AddPerfumeForm />
      <div className="mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 id="perfume-ranking" tabIndex={-1} className="text-xl font-semibold">Your ranking {items && `(${items.length})`}</h2>
        {undo && <Button variant="outline" className="h-auto min-h-11 whitespace-normal text-left" disabled={busy || target !== undefined} onClick={() => void setRemoved(undo.id, undo.name, false)}>Undo removal: {undo.name}</Button>}
      </div>
      <p id="perfume-move-hint" className="mt-3 text-sm text-muted-foreground">Drag a handle or use the arrow buttons. Press Escape to cancel dragging.</p>
      <p role="status" className="my-3 text-sm">{status}</p>
      {!ordered ? <p role="status">Loading your ranking…</p> : ordered.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center"><h3 className="font-medium">Your ranking starts with your first fragrance</h3><p className="mt-2 text-muted-foreground">Paste a PerfumeHub link above to get started.</p></div>
      ) : (
        <ol ref={listRef} className="space-y-3" aria-label="Fragrance purchase order" aria-busy={busy}>
          {ordered.map((item, index) => (
            <li key={item._id} className={`wishlist-card relative rounded-2xl border p-4 sm:p-5 ${target === index ? 'ring-2 ring-primary' : ''}`}>
              {target === index && <p className="pointer-events-none absolute -top-3 right-3 rounded bg-background px-2 text-sm font-medium text-primary">Drop here — position {index + 1}</p>}
              <div className="flex flex-wrap items-center gap-3 sm:gap-5">
                <Button id={`perfume-handle-${item._id}`} type="button" variant="outline" size="icon" className="touch-none cursor-grab select-none active:cursor-grabbing" disabled={busy} aria-label={`Drag ${item.name}`} aria-describedby="perfume-move-hint"
                  onPointerDown={(event) => {
                    if (!event.isPrimary || event.button !== 0 || busy) return
                    event.currentTarget.setPointerCapture(event.pointerId)
                    drag.current = { id: item._id, to: index, pointerId: event.pointerId, handle: event.currentTarget }
                    setTarget(index)
                    setStatus(`Moving ${item.name}. Press Escape to cancel.`)
                  }}
                  onPointerMove={(event) => {
                    const active = drag.current
                    if (!active || active.pointerId !== event.pointerId || !listRef.current) return
                    const rows = [...listRef.current.children]
                    let closest = 0
                    let distance = Infinity
                    rows.forEach((row, i) => {
                      const rect = row.getBoundingClientRect()
                      const delta = Math.abs(event.clientY - (rect.top + rect.height / 2))
                      if (delta < distance) { closest = i; distance = delta }
                    })
                    active.to = closest
                    setTarget(closest)
                    if (event.clientY < 90) window.scrollBy(0, -20)
                    else if (event.clientY > window.innerHeight - 70) window.scrollBy(0, 20)
                  }}
                  onPointerUp={(event) => {
                    const active = drag.current
                    if (!active || active.pointerId !== event.pointerId) return
                    cancelDrag()
                    const from = items?.findIndex((row) => row._id === active.id) ?? -1
                    if (from >= 0 && items && active.to < items.length) void move(from, active.to)
                  }}
                  onPointerCancel={cancelDrag}
                  onLostPointerCapture={() => { if (drag.current) cancelDrag() }}
                ><GripVertical aria-hidden="true" /></Button>
                <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary text-lg font-bold text-primary-foreground" aria-hidden="true">{index + 1}</span>
                <div className="wishlist-photo flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl">
                  {item.imageUrl ? <img src={item.imageUrl} alt="" className="size-full object-contain" loading="lazy" referrerPolicy="no-referrer" /> : <span className="text-xs text-muted-foreground">No image</span>}
                </div>
                <div className="min-w-0 flex-1 basis-40">
                  <h3 className="text-lg font-semibold">{item.name}</h3>
                  <p className="text-sm text-muted-foreground">{perfumeDetails(item)}</p>
                  <p className="mt-2 text-2xl font-semibold">{item.pricePln === undefined ? 'Price unavailable' : `from ${formatMoney({ amount: item.pricePln, currency: 'PLN' })}`}</p>
                  <a href={item.url} className="inline-flex min-h-11 items-center text-sm text-primary underline underline-offset-4">View on PerfumeHub ↗</a>
                  <p className="text-xs text-muted-foreground">{item.priceSource === 'manual' ? 'Entered manually' : 'Read from PerfumeHub'} · {new Intl.DateTimeFormat('en-GB', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Warsaw' }).format(item.checkedAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2" role="group" aria-label={`Change position: ${item.name}`}>
                  <Button variant="outline" size="icon" disabled={busy || target !== undefined || index === 0} aria-label={`Move up: ${item.name}`} onClick={() => void move(index, index - 1)}><ArrowUp aria-hidden="true" /></Button>
                  <Button variant="outline" size="icon" disabled={busy || target !== undefined || index === ordered.length - 1} aria-label={`Move down: ${item.name}`} onClick={() => void move(index, index + 1)}><ArrowDown aria-hidden="true" /></Button>
                  <Button variant="outline" size="icon" disabled={busy || target !== undefined} aria-label={`Refresh price: ${item.name}`} onClick={() => void refresh(item._id, item.url)}><RefreshCw aria-hidden="true" /></Button>
                  <Button variant="outline" size="icon" disabled={busy || target !== undefined} aria-label={`Remove: ${item.name}`} onClick={() => void setRemoved(item._id, item.name, true)}><Trash2 aria-hidden="true" /></Button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-5 text-sm text-muted-foreground">Prices may change. Check current offers and delivery costs on PerfumeHub.</p>
    </section>
  )
}
