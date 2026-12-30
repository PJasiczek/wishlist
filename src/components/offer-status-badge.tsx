import { PackageX, Unlink } from 'lucide-react'
import type { OfferProblem } from '../../convex/lib/offerUpdates'
import { MANUAL_REASONS } from '@/lib/price-updates'
import { cn } from '@/lib/utils'

const PROBLEMS = {
  gone: { Icon: Unlink, label: MANUAL_REASONS.gone },
  'out-of-stock': { Icon: PackageX, label: 'Out of stock' },
} satisfies Record<OfferProblem, unknown>

// Why an offer can't be bought, on product photos, next to the price and in the offers list.
// Variant B (docs/design/2026-12-30-offer-status/offer-status.html).
export function OfferStatusBadge({ problem, className }: { problem: OfferProblem; className?: string }) {
  const { Icon, label } = PROBLEMS[problem]
  return (
    <span className={cn('wishlist-badge inline-flex items-center gap-1.5 rounded-full border border-warning/40 px-2.5 py-1 text-xs font-medium text-warning', className)}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />{label}
    </span>
  )
}
