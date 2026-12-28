import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

// Variant A (docs/design/2026-12-28-disclosure): a native <details> with a round chevron
// instead of the browser's triangle. The open animation lives in styles.css.
export function Disclosure({ label, count, className, children }: {
  label: ReactNode; count?: number; className?: string; children: ReactNode
}) {
  return (
    <details data-slot="disclosure" className={cn('group/disclosure', className)}>
      <summary className="group/summary flex min-h-11 w-fit list-none items-center gap-3 font-medium [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full border border-input bg-secondary transition-colors group-hover/summary:border-foreground group-hover/summary:bg-border">
          <ChevronRight className="size-4 transition-transform duration-200 group-open/disclosure:rotate-90" />
        </span>
        <span>
          {label}
          {count !== undefined && <span className="ml-1.5 text-sm text-muted-foreground tabular-nums"> {count}</span>}
        </span>
      </summary>
      {/* Lines up with the label where there is room for it. */}
      <div className="pt-1.5 sm:pl-10">{children}</div>
    </details>
  )
}
