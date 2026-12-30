import type { Doc } from '../../convex/_generated/dataModel'
import { confirmedAt, updateMode, type ManualReason, type UpdateMode } from '../../convex/lib/offerUpdates'

type Offer = Pick<Doc<'offers'>, 'priceSource' | 'state' | 'manualReason' | 'failures' | 'readAt' | 'checkedAt'>

export const MANUAL_REASONS: Record<ManualReason, string> = {
  blocked: 'Shop blocks automatic checks',
  forbidden: "Shop doesn't allow automatic checks",
  'no-price': 'Shop page has no readable price',
  gone: 'Link no longer works',
}

/** "today", "yesterday" or "12 days ago", by calendar day. */
export function daysAgo(time: number, now: number): string {
  const midnight = (value: number) => new Date(value).setHours(0, 0, 0, 0)
  const days = Math.round((midnight(now) - midnight(time)) / 86_400_000)
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`
}

/** Dates the price behind a dead link, which is only the last known one. */
export function lastPriceLabel(offer: Offer): string {
  const confirmed = confirmedAt(offer)
  return confirmed === undefined ? 'Last known price'
    : `Last price from ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(confirmed)}`
}

/** How an offer's price is kept up to date, in words, for cards and the offers list. */
export function describeUpdates(offer: Offer, now: number): { mode: UpdateMode; label: string; detail: string } {
  const mode = updateMode(offer)
  if (mode === 'manual') {
    const confirmed = confirmedAt(offer)
    return { mode, label: confirmed === undefined ? 'Manual' : `Manual · ${daysAgo(confirmed, now)}`, detail: offer.manualReason ? MANUAL_REASONS[offer.manualReason] : 'Price entered by you' }
  }
  if (mode === 'auto') return { mode, label: 'Automatic', detail: `Checked ${daysAgo(offer.checkedAt, now)}` }
  const failures = offer.failures ?? 0
  const detail = offer.state === 'gone' || offer.state === 'forbidden'
    ? MANUAL_REASONS[offer.state]
    : failures > 1 ? `Failed ${failures} times in a row` : 'Last check failed'
  return { mode, label: 'Automatic, not working', detail }
}
