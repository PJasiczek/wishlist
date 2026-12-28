import { useEffect, useRef, useState } from 'react'
import { useMutation } from 'convex/react'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { Button } from '@/components/ui/button'

// Two-step remove: the first press asks to confirm in place, so nothing is lost to a
// stray click and keyboard focus stays on the same spot. After removal the card is gone,
// so focus moves to the list heading (#products-title on the home route) unless the
// caller handles it with onRemoved (the product page navigates home instead).
// `quiet` drops the outline, for a place where Remove sits next to more common actions.
type Props = { productId: Id<'products'>; name: string; quiet?: boolean; onRemoved?: () => void }

export function RemoveProductButton({ productId, name, quiet = false, onRemoved }: Props) {
  const remove = useMutation(api.products.remove)
  const [confirming, setConfirming] = useState(false)
  const confirmRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (confirming) confirmRef.current?.focus()
  }, [confirming])

  if (!confirming) {
    return (
      <Button variant={quiet ? 'ghost' : 'secondary'} className={quiet ? undefined : 'border'} onClick={() => setConfirming(true)} aria-label={`Remove ${name}`}>
        Remove
      </Button>
    )
  }

  return (
    <div role="group" aria-label={`Remove ${name}?`} className="flex gap-1">
      <Button ref={confirmRef} variant="destructive" onClick={async () => {
          await remove({ productId })
          if (onRemoved) onRemoved()
          else document.getElementById('products-title')?.focus()
        }}>
        Remove
      </Button>
      <Button variant="ghost" onClick={() => setConfirming(false)}>
        Keep
      </Button>
    </div>
  )
}
