import { cn } from '@/lib/utils'
import type { PriceChange } from '@/lib/price-change'

// "▼ 17% since added". Colour is never the only signal: the arrow and words carry it,
// and screen readers hear "Down 17% since added".
export function PriceDelta({ change, className }: { change: PriceChange; className?: string }) {
  if (change.direction === 'flat') {
    return <span className={cn('text-xs font-medium text-muted-foreground', className)}>No change since added</span>
  }
  const down = change.direction === 'down'
  return (
    <span className={cn('text-xs font-medium', down ? 'text-price-down' : 'text-price-up', className)}>
      <span aria-hidden="true">
        {down ? '▼' : '▲'} {change.percent}% since added
      </span>
      <span className="sr-only">
        {down ? 'Down' : 'Up'} {change.percent}% since added
      </span>
    </span>
  )
}
