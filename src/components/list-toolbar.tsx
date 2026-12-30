import { useId } from 'react'
import { Link, useNavigate } from '@tanstack/react-router'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { FILTERS, SORTS, UPDATE_MODES, type Filter, type ListSearch, type Sort } from '@/lib/list-view'
import { cn } from '@/lib/utils'

const FILTER_LABELS: Record<Filter, string> = { all: 'All', dropped: 'Price dropped', lowest: 'At lowest price' }
const SORT_LABELS: Record<Sort, string> = { order: 'My order', added: 'Recently added', drop: 'Biggest drop', price: 'Price, low to high' }

const UPDATE_LABELS: Record<(typeof UPDATE_MODES)[number], string> = { auto: 'Automatic', failing: 'Not working', manual: 'Manual' }

// Price filters, updates, category and sort above the gallery all write to the URL.
// Chips are links (they change the view's address); the current one has aria-current.
export function ListToolbar({ search, counts, categories }: {
  search: ListSearch
  counts: Record<Filter, number>
  categories: { id: string; name: string; count: number }[]
}) {
  const sortId = useId()
  const categoryId = useId()
  const updatesId = useId()
  const navigate = useNavigate({ from: '/' })
  const current = search.filter ?? 'all'

  return (
    <div className="my-5 flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Filter products" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter}
            to="/"
            search={(prev) => ({ ...prev, filter: filter === 'all' ? undefined : filter })}
            // Without this the router also marks All as current, whatever filter is on.
            activeOptions={{ explicitUndefined: true }}
            aria-current={filter === current ? 'true' : undefined}
            className={cn(
              'wishlist-filter inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium',
              filter === current ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-accent',
            )}
          >
            {FILTER_LABELS[filter]}
            <span className={cn('tabular-nums text-xs', filter === current ? 'opacity-80' : 'text-muted-foreground')}>
              {counts[filter]}
            </span>
          </Link>
        ))}
      </nav>
      <div className="flex max-w-full flex-wrap items-center gap-3">
        <div className="flex max-w-full items-center gap-2 text-sm text-muted-foreground">
          <label htmlFor={updatesId}>Updates</label>
          <Select value={search.updates ?? 'all'} onValueChange={(value) => {
            void navigate({ search: (prev) => ({ ...prev, updates: UPDATE_MODES.find((mode) => mode === value) }) })
          }}>
            <SelectTrigger id={updatesId} className="wishlist-sort min-w-0 max-w-full rounded-full bg-card font-medium text-foreground"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {UPDATE_MODES.map((mode) => <SelectItem key={mode} value={mode}>{UPDATE_LABELS[mode]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex max-w-full items-center gap-2 text-sm text-muted-foreground">
          <label htmlFor={categoryId}>Category</label>
          <Select value={search.category ?? 'all'} onValueChange={(value) => {
            void navigate({ search: (prev) => ({ ...prev, category: value === 'all' ? undefined : value }) })
          }}>
            <SelectTrigger id={categoryId} className="wishlist-sort min-w-0 max-w-full rounded-full bg-card font-medium text-foreground"><SelectValue /></SelectTrigger>
            <SelectContent>
              {categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name} · {category.count}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex max-w-full items-center gap-2 text-sm text-muted-foreground">
        <label htmlFor={sortId}>Sort</label>
        <Select
          value={search.sort ?? 'order'}
          onValueChange={(value) => {
            const sort = SORTS.find((s) => s === value)
            void navigate({ search: (prev) => ({ ...prev, sort: sort === 'order' ? undefined : sort }) })
          }}
        >
          <SelectTrigger
            id={sortId}
            className="wishlist-sort min-w-0 max-w-full rounded-full bg-card font-medium text-foreground"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SORTS.map((sort) => (
              <SelectItem key={sort} value={sort}>
                {SORT_LABELS[sort]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        </div>
      </div>
    </div>
  )
}
