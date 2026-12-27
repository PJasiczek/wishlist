import { useEffect, useRef } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'
import { clearedSize, shelfOf, type ProductMover } from '@/components/move-product'
import { Button } from '@/components/ui/button'

const STEPS = [
  { step: 'earlier', key: 'ArrowLeft', label: 'Move earlier', Icon: ArrowLeft },
  { step: 'later', key: 'ArrowRight', label: 'Move later', Icon: ArrowRight },
  { step: 'previousShelf', key: 'ArrowUp', label: 'Move to previous category', Icon: ArrowUp },
  { step: 'nextShelf', key: 'ArrowDown', label: 'Move to next category', Icon: ArrowDown },
] as const

// Controls for a lifted card. Fixed to the window rather than placed under the card, so
// the buttons stay under the pointer and keep focus while the card moves between shelves.
export function MoveBar({ mover }: { mover: ProductMover }) {
  const { lift, liftAfter, setLift, endLift, finishLift, onShelf, shelves, ordered } = mover
  const bar = useRef<HTMLDivElement>(null)
  const done = useRef<HTMLButtonElement>(null)

  useEffect(() => { done.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key === 'Escape') {
        event.preventDefault()
        endLift()
        return
      }
      const step = STEPS.find(({ key }) => key === event.key)?.step
      if (!step || !(event.target instanceof Node) || !bar.current?.contains(event.target)) return
      event.preventDefault()
      const next = liftAfter(step)
      if (next) setLift(next)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })

  const shelf = lift && shelves.find(({ id }) => id === shelfOf(lift))
  if (!lift || !shelf) return null
  const items = onShelf(shelf.id)
  const position = items.findIndex(({ _id }) => _id === lift.product._id) + 1

  return <div ref={bar} role="group" aria-label={`Move ${lift.product.name}`} className="wishlist-move-bar fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-3xl border border-input bg-popover p-3 pl-5 shadow-xl">
    <p id="move-bar-status" role="status" className="min-w-0 flex-1 basis-48 text-sm">
      <span className="block text-base font-semibold">{shelf.name}</span>{' '}
      <span className="text-muted-foreground">{ordered ? `Position ${position} of ${items.length}.` : 'Sort decides the position.'} {clearedSize(lift.product, shelf)}</span>
    </p>
    <div className="flex gap-2">
      {/* aria-disabled rather than disabled: a button must not lose focus on reaching the end. */}
      {STEPS.map(({ step, label, Icon }) => {
        const next = liftAfter(step)
        return <Button key={step} type="button" variant="outline" size="icon" aria-label={label} aria-disabled={!next} className="aria-disabled:border-dashed aria-disabled:opacity-50" onClick={() => { if (next) setLift(next) }}><Icon aria-hidden="true" /></Button>
      })}
    </div>
    <div className="flex gap-2">
      <Button type="button" variant="ghost" onClick={endLift}>Cancel</Button>
      <Button ref={done} type="button" aria-describedby="move-bar-status move-bar-hint" onClick={finishLift}>Done</Button>
    </div>
    <p id="move-bar-hint" hidden>Left and right arrows change the position. Up and down arrows change the category. Escape cancels.</p>
  </div>
}

// Stays until dismissed, so nobody has to race a timer to undo. The live region is always
// mounted; the buttons sit outside it so that only the message is announced. Ctrl+Z works
// from anywhere on the page, because focus is on the moved card, far from this message.
export function MoveResult({ mover: { result, undo, dismiss } }: { mover: ProductMover }) {
  const previous = result?.undo
  useEffect(() => {
    if (!previous) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== 'z' || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey) return
      if (event.target instanceof Element && event.target.closest('input, textarea, select, [role="dialog"]')) return
      event.preventDefault()
      if (previous) undo(previous)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })
  return <div className={result ? 'wishlist-move-result fixed inset-x-4 bottom-4 z-30 mx-auto flex max-w-xl flex-wrap items-center justify-between gap-3 rounded-2xl border bg-popover p-3 pl-4 shadow-xl' : undefined}>
    <p role="status" className="min-w-0 flex-1 basis-48 text-sm">{result?.message}{previous && <span className="sr-only"> Press Control Z to undo.</span>}</p>
    {result && <div className="flex gap-2">
      {previous && <Button type="button" variant="outline" aria-keyshortcuts="Control+Z Meta+Z" onClick={() => undo(previous)}>Undo <kbd aria-hidden="true" className="hidden font-sans text-xs text-muted-foreground sm:inline">Ctrl Z</kbd></Button>}
      <Button type="button" variant="ghost" onClick={dismiss}>Dismiss</Button>
    </div>}
  </div>
}
