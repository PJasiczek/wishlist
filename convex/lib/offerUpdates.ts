import type { Doc } from '../_generated/dataModel'

// How an offer's price is kept up to date, and when it needs the user's attention.

const MAX_FAILURES = 3
export const STALE_DAYS = 14
const DAY_MS = 86_400_000

type Offer = Doc<'offers'>
export type ManualReason = NonNullable<Offer['manualReason']>
export type OfferProblem = 'gone' | 'out-of-stock'
export type UpdateMode = 'auto' | 'failing' | 'manual'

export function updateMode({ priceSource, state }: Pick<Offer, 'priceSource' | 'state'>): UpdateMode {
  if (priceSource === 'manual') return 'manual'
  return state === undefined || state === 'ok' ? 'auto' : 'failing'
}

/**
 * When the price was last confirmed. Offers saved before readAt existed only have checkedAt,
 * which failed checks move too; after a failure the real date is unknown.
 */
export function confirmedAt({ readAt, checkedAt, state }: Pick<Offer, 'readAt' | 'checkedAt' | 'state'>): number | undefined {
  return readAt ?? (state === undefined || state === 'ok' ? checkedAt : undefined)
}

/**
 * What a failed check changes. The price stays as the last known one. After three counted
 * failures in a row the offer becomes manual, so the shop is no longer asked every day.
 */
export function failedCheckPatch(offer: Pick<Offer, 'failures' | 'readAt' | 'checkedAt' | 'state'>, reason: ManualReason, counted: boolean, now: number) {
  const failures = (offer.failures ?? 0) + (counted ? 1 : 0)
  const state = reason === 'gone' || reason === 'forbidden' ? reason : ('unreadable' as const)
  const failed = { state, checkedAt: now, readAt: confirmedAt(offer), failures }
  return failures >= MAX_FAILURES ? { ...failed, priceSource: 'manual' as const, manualReason: reason } : failed
}

/**
 * Why an offer can't be bought, as far as we know. A dead link wins, because without the page
 * the stock is unknown. Shops that don't publish their stock have no problem to show.
 */
export function offerProblem({ state, manualReason, inStock }: Pick<Offer, 'state' | 'manualReason' | 'inStock'>): OfferProblem | undefined {
  if (state === 'gone' || manualReason === 'gone') return 'gone'
  return inStock === false ? 'out-of-stock' : undefined
}

/** True only when the last automatic check worked and the shop said the product is in stock. */
export function isSurelyInStock(offer: Pick<Offer, 'priceSource' | 'state' | 'inStock'>): boolean {
  return offer.inStock === true && updateMode(offer) === 'auto'
}

/** Why an offer belongs on the "To check" list, or undefined when it's fine. */
export function toCheckReason(
  offer: Pick<Offer, 'priceSource' | 'state' | 'manualReason' | 'failures' | 'readAt' | 'checkedAt' | 'inStock'>,
  now: number,
): 'gone' | 'failed' | 'old' | undefined {
  if (offerProblem(offer) === 'gone') return 'gone'
  if (offer.priceSource !== 'manual') return undefined
  if ((offer.failures ?? 0) >= MAX_FAILURES) return 'failed'
  return now - (confirmedAt(offer) ?? 0) >= STALE_DAYS * DAY_MS ? 'old' : undefined
}
