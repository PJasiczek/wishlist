import { useState } from 'react'
import { Pencil, RefreshCw, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import { describeUpdates } from '@/lib/price-updates'

const ICONS = { auto: RefreshCw, failing: TriangleAlert, manual: Pencil }

// "Automatic, checked today" or "Manual · 21 days ago" with the reason. The words carry the
// meaning; the icon and colour only help to scan.
export function PriceUpdateLabel({ offer, className }: { offer: Parameters<typeof describeUpdates>[0]; className?: string }) {
  const [now] = useState(() => Date.now())
  const { mode, label, detail } = describeUpdates(offer, now)
  const Icon = ICONS[mode]
  return <div className={cn('text-sm', className)}>
    <p className={cn('flex items-center gap-2 font-medium', mode === 'failing' && 'text-warning')}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />{label}
    </p>
    <p className="mt-1 text-muted-foreground">{detail}</p>
  </div>
}
