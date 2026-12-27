import type { Doc } from '../_generated/dataModel'
import type { Money } from './pageReader'

type SeenPrice = { price: Money; priceSource: 'page' | 'manual'; inStock?: boolean }

/**
 * What changes on a saved offer when its price was seen in the user's own browser. A typed
 * price makes the offer manual. A price read from the page keeps the offer as it was: manual
 * ones stay out of the daily check, and a shop that forbids bots is still never requested.
 */
export function seenPricePatch(offer: Pick<Doc<'offers'>, 'priceSource' | 'state' | 'failures' | 'manualReason'>, seen: SeenPrice, now: number) {
  const typed = seen.priceSource === 'manual'
  const priceSource = typed ? ('manual' as const) : offer.priceSource
  const state = priceSource === 'manual' ? undefined : offer.state === 'forbidden' ? ('forbidden' as const) : ('ok' as const)
  return {
    price: seen.price, inStock: seen.inStock, priceSource, state, checkedAt: now, readAt: now,
    // An automatic offer keeps its count: the shop opened for the user, not for our checks.
    failures: priceSource === 'manual' ? undefined : offer.failures,
    // The user has just had the page open, so the link works.
    manualReason: offer.manualReason === 'gone' ? undefined : offer.manualReason,
  }
}
