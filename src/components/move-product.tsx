import { useEffect, useRef, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { useMutation } from 'convex/react'
import { GripVertical } from 'lucide-react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { formatSize, sizeForCategory } from '../../convex/lib/sizes'
import { errorMessage } from '@/components/form-dialog'
import type { ListedProduct } from '@/components/product-card'
import { ProductImage } from '@/components/product-image'
import { Button } from '@/components/ui/button'
import { applyListView, orderKey, positionAt, type ListSearch } from '@/lib/list-view'

export type Shelf = { id: Id<'categories'> | 'uncategorized'; name: string }
type Placement = Pick<ListedProduct, '_id' | 'name' | 'categoryId' | 'size' | 'position'>
type Result = { message: string; productId: Id<'products'>; undo?: Placement }
// Where a dragged product would land. No index: the shelf is not on the page, or Sort decides the order.
type DropPoint = { shelfId: string; index?: number }
// A product being moved with the bar. The page previews it at this place until Done or Cancel.
type Lift = { product: ListedProduct; categoryId?: Id<'categories'>; position?: number }
type Step = 'earlier' | 'later' | 'previousShelf' | 'nextShelf'

const DRAG_THRESHOLD = 5 // px; anything shorter is a click, which lifts the card instead
const EDGE = { top: 130, bottom: 80 } // px from the window edge; top includes the sticky header
const SCROLL_SPEED = 0.9 // px per ms

const handleId = (productId: Id<'products'>) => `move-product-${productId}`
export const shelfOf = ({ categoryId }: { categoryId?: Id<'categories'> }): Shelf['id'] => categoryId ?? 'uncategorized'

function focusHandle(productId: Id<'products'>, options?: FocusOptions) {
  const target = document.getElementById(handleId(productId)) ?? document.getElementById('products-title')
  target?.focus(options)
}

/** "Clears size M." when the product's size does not fit the shelf, otherwise nothing. */
export function clearedSize({ size }: Placement, shelf: Shelf) {
  return size && !sizeForCategory(size, shelf.name) ? `Clears ${formatSize(size).replace('Size', 'size')}.` : ''
}

// State shared by the shelves, the handles, the move bar and the result message.
// `products` is the collection to render: while a card is lifted, it includes the preview.
export function useMoveProduct(saved: ListedProduct[], shelves: Shelf[], { filter, updates, sort }: ListSearch) {
  const setCategory = useMutation(api.products.setCategory).withOptimisticUpdate((store, { productId, categoryId, size, position }) => {
    const list = store.getQuery(api.products.list, {})
    if (list) store.setQuery(api.products.list, {}, list.map((product) => product._id === productId
      ? { ...product, categoryId, size, position: position ?? product.position }
      : product))
  })
  const [drag, setDrag] = useState<{ product: ListedProduct; over?: DropPoint }>()
  const [lift, setLift] = useState<Lift>()
  const [result, setResult] = useState<Result>()
  const awaitingFocus = useRef<Placement>(undefined)

  const ordered = !sort // "My order"; the other sorts leave no place for a manual position
  const products = lift
    ? saved.map((product) => product._id === lift.product._id ? { ...product, categoryId: lift.categoryId, position: lift.position } : product)
    : saved
  const visible = applyListView(products, { filter, updates, sort })
  const onShelf = (id: string) => visible.filter((product) => shelfOf(product) === id)
  const othersOnShelf = (id: string, productId: Id<'products'>) => onShelf(id).filter((product) => product._id !== productId)

  // Focus follows a moved product: its card remounts on the new shelf, or leaves a
  // single-category view, in which case the collection heading takes the focus.
  useEffect(() => {
    const moved = awaitingFocus.current
    if (!moved) return
    const current = saved.find((product) => product._id === moved._id)
    if (current && (current.categoryId !== moved.categoryId || (moved.position !== undefined && current.position !== moved.position))) return
    awaitingFocus.current = undefined
    focusHandle(moved._id)
  }, [saved])

  useEffect(() => {
    if (lift) document.querySelector(`[data-product="${lift.product._id}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [lift])

  async function place(placement: Placement, message: string, undo?: Placement) {
    awaitingFocus.current = placement
    try {
      await setCategory({ productId: placement._id, categoryId: placement.categoryId, size: placement.size, position: placement.position })
      setResult({ message, productId: placement._id, undo })
    } catch (error) {
      awaitingFocus.current = undefined
      setResult({ message: `Could not move ${placement.name}. ${errorMessage(error)}`, productId: placement._id })
      // The card is back where it was, remounted. Do not take focus from anything else.
      requestAnimationFrame(() => { if (document.activeElement === document.body) focusHandle(placement._id) })
    }
  }

  function save(product: ListedProduct, shelf: Shelf, position?: number) {
    const { _id, name, categoryId, size } = product
    const kept = sizeForCategory(size, shelf.name)
    const cleared = size && !kept ? ` ${formatSize(size)} cleared.` : ''
    void place(
      { _id, name, categoryId: shelf.id === 'uncategorized' ? undefined : shelf.id, size: kept, position },
      shelf.id === shelfOf(product) ? `Moved ${name} within ${shelf.name}.` : `Moved ${name} to ${shelf.name}.${cleared}`,
      { _id, name, categoryId, size, position: orderKey(product) },
    )
  }

  // The lift after one press of an arrow, or undefined when there is nowhere to go.
  function liftAfter(step: Step): Lift | undefined {
    if (!lift) return
    const { product } = lift
    const shelfId = shelfOf(lift)
    if (step === 'earlier' || step === 'later') {
      if (!ordered) return
      const index = onShelf(shelfId).findIndex(({ _id }) => _id === product._id) + (step === 'earlier' ? -1 : 1)
      const others = othersOnShelf(shelfId, product._id)
      return index < 0 || index > others.length ? undefined : { ...lift, position: positionAt(others, index) }
    }
    const shelf = shelves[shelves.findIndex(({ id }) => id === shelfId) + (step === 'previousShelf' ? -1 : 1)]
    if (!shelf) return
    const home = shelf.id === shelfOf(product)
    return {
      product,
      categoryId: shelf.id === 'uncategorized' ? undefined : shelf.id,
      position: home || !ordered ? product.position : positionAt(othersOnShelf(shelf.id, product._id), 0) ?? product.position,
    }
  }

  function endLift() {
    if (!lift) return
    flushSync(() => setLift(undefined)) // the card may have to return to its shelf before it can take focus
    focusHandle(lift.product._id)
  }

  const over = drag?.over
  const overOthers = drag && over ? othersOnShelf(over.shelfId, drag.product._id) : []
  const staysInPlace = (product: ListedProduct, { shelfId, index }: DropPoint) => shelfId === shelfOf(product)
    && (index === undefined || index === onShelf(shelfId).findIndex(({ _id }) => _id === product._id))
  const landing = drag && over && !staysInPlace(drag.product, over) ? over : undefined
  const landingShelf = shelves.find(({ id }) => id === landing?.shelfId)
  const markedCard = landing?.index === undefined ? undefined : overOthers[landing.index] ?? overOthers.at(-1)

  return {
    products, onShelf, shelves, ordered, drag, setDrag, lift, result,
    /** The shelf to outline: under the pointer and different from the product's own. */
    targetShelf: landingShelf && drag && landingShelf.id !== shelfOf(drag.product) ? landingShelf.id : undefined,
    /** The card that shows the insertion line, and on which side. */
    marker: markedCard && { productId: markedCard._id, side: landing?.index === overOthers.length ? 'after' as const : 'before' as const },
    /** Text for the card that follows the pointer. */
    landingText: drag && landing && landingShelf && {
      place: landingShelf.name + (landing.index === undefined ? '' : `, position ${landing.index + 1} of ${overOthers.length + 1}`),
      cleared: clearedSize(drag.product, landingShelf),
    },
    startDrag(product: ListedProduct) {
      setDrag({ product })
    },
    drop(product: ListedProduct, point?: DropPoint) {
      const shelf = shelves.find(({ id }) => id === point?.shelfId)
      if (!point || !shelf || staysInPlace(product, point)) return
      save(product, shelf, ordered ? positionAt(othersOnShelf(shelf.id, product._id), point.index ?? 0) : undefined)
    },
    startLift(product: ListedProduct) {
      // Pressing the handle of a card that is already lifted puts it back.
      if (lift?.product._id === product._id) return endLift()
      setResult(undefined)
      setLift({ product, categoryId: product.categoryId, position: product.position })
    },
    liftAfter, setLift, endLift,
    finishLift() {
      const shelf = lift && shelves.find(({ id }) => id === shelfOf(lift))
      if (!lift || !shelf || (shelf.id === shelfOf(lift.product) && lift.position === lift.product.position)) return endLift()
      setLift(undefined)
      save(lift.product, shelf, ordered ? lift.position : undefined)
    },
    undo(placement: Placement) {
      const shelf = shelves.find(({ id }) => id === shelfOf(placement))
      void place(placement, `Moved ${placement.name} back to its place in ${shelf?.name ?? 'its category'}.`)
    },
    dismiss() {
      if (result) focusHandle(result.productId, { preventScroll: true })
      setResult(undefined)
    },
  }
}
export type ProductMover = ReturnType<typeof useMoveProduct>

// Finds the shelf under the pointer and, in "My order", the gap nearest to it.
function dropPointAt({ x, y }: { x: number; y: number }, productId: string, ordered: boolean): DropPoint | undefined {
  const shelf = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-shelf]')
  const shelfId = shelf?.dataset.shelf
  if (!shelf || !shelfId) return
  const cards = [...shelf.querySelectorAll<HTMLElement>('[data-product]')].map((card) => ({ id: card.dataset.product, rect: card.getBoundingClientRect() }))
  if (!ordered || !cards.length) return { shelfId }
  const distance = ({ rect }: (typeof cards)[number]) =>
    Math.hypot(Math.max(rect.left - x, 0, x - rect.right), Math.max(rect.top - y, 0, y - rect.bottom))
  const nearest = cards.reduce((best, card) => distance(card) < distance(best) ? card : best)
  const index = cards.slice(0, cards.indexOf(nearest)).filter(({ id }) => id !== productId).length
  if (nearest.id === productId) return { shelfId, index }
  // Matches the container query of .wishlist-insert in styles.css.
  const singleColumn = nearest.rect.width * 2 > shelf.clientWidth
  const after = singleColumn
    ? y > nearest.rect.top + nearest.rect.height / 2
    : x > nearest.rect.left + nearest.rect.width / 2
  return { shelfId, index: after ? index + 1 : index }
}

// Drag it to a new place, or click / press Enter to lift the card and use the move bar
// (WCAG 2.5.7: dragging is never the only way).
export function MoveHandle({ product, mover }: { product: ListedProduct; mover: ProductMover }) {
  const { drag, setDrag, startDrag, startLift, drop, ordered } = mover
  const dragging = drag?.product._id === product._id
  const landing = dragging ? mover.landingText : undefined
  const pointer = useRef<{ id: number; startX: number; startY: number; x: number; y: number }>(undefined)
  const suppressClick = useRef(false)
  const ghost = useRef<HTMLDivElement>(null)

  // Runs every frame so that the page keeps scrolling while the pointer rests near an edge.
  useEffect(() => {
    if (!dragging) return
    let frame = 0
    let last = performance.now()
    function tick(now: number) {
      const at = pointer.current
      if (at) {
        const distance = (now - last) * SCROLL_SPEED
        if (at.y < EDGE.top) window.scrollBy(0, -distance)
        else if (at.y > window.innerHeight - EDGE.bottom) window.scrollBy(0, distance)
        if (ghost.current) ghost.current.style.transform = `translate(${at.x + 14}px, ${at.y + 14}px)`
        const over = dropPointAt(at, product._id, ordered)
        setDrag((current) => current && (current.over?.shelfId !== over?.shelfId || current.over?.index !== over?.index) ? { ...current, over } : current)
      }
      last = now
      frame = requestAnimationFrame(tick)
    }
    function cancelOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      event.preventDefault()
      pointer.current = undefined
      setDrag(undefined)
    }
    frame = requestAnimationFrame(tick)
    document.addEventListener('keydown', cancelOnEscape)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', cancelOnEscape)
      setDrag(undefined) // the card may unmount mid-drag, e.g. when removed in another tab
    }
  }, [dragging, ordered, product._id, setDrag])

  function cancelDrag() {
    pointer.current = undefined
    if (dragging) setDrag(undefined)
  }

  return <>
    <Button
      id={handleId(product._id)}
      type="button"
      variant="outline"
      size="icon"
      aria-label={`Move ${product.name}`}
      className="wishlist-move-handle absolute top-3 right-3 z-10 cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return
        suppressClick.current = false
        event.currentTarget.setPointerCapture(event.pointerId)
        pointer.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY }
      }}
      onPointerMove={(event) => {
        const at = pointer.current
        if (at?.id !== event.pointerId) return
        at.x = event.clientX
        at.y = event.clientY
        if (!dragging && !mover.lift && Math.hypot(at.x - at.startX, at.y - at.startY) > DRAG_THRESHOLD) {
          suppressClick.current = true
          startDrag(product)
        }
      }}
      onPointerUp={(event) => {
        // The click that ends a drag follows at once; later clicks must work again.
        setTimeout(() => { suppressClick.current = false })
        if (pointer.current?.id !== event.pointerId) return
        cancelDrag()
        if (dragging) drop(product, dropPointAt({ x: event.clientX, y: event.clientY }, product._id, ordered))
      }}
      onPointerCancel={cancelDrag}
      onLostPointerCapture={cancelDrag}
      onClick={() => { if (!suppressClick.current) startLift(product) }}
    >
      <GripVertical aria-hidden="true" />
    </Button>
    {dragging && createPortal(
      <div ref={ghost} aria-hidden="true" style={{ transform: 'translate(-100vw)' }} className="pointer-events-none fixed top-0 left-0 z-50 flex max-w-72 items-center gap-3 rounded-2xl border border-primary bg-popover p-2 pr-4 text-sm shadow-xl">
        {product.imageUrl && <span className="wishlist-photo size-11 shrink-0 overflow-hidden rounded-xl"><ProductImage src={product.imageUrl} className="wishlist-product-image size-full object-contain" /></span>}
        <span className="min-w-0">
          <span className="line-clamp-2 font-medium">{product.name}</span>
          {landing && <span className="block text-primary">{landing.place}</span>}
          {landing?.cleared && <span className="block text-muted-foreground">{landing.cleared}</span>}
        </span>
      </div>, document.body)}
  </>
}
