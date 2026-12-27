import type { Doc } from '../_generated/dataModel'
import type { Money } from './pageReader'

type SeenPrice = { price: Money; priceSource: 'page' | 'manual'; inStock?: boolean }

/**
 * What changes on a saved offer when its price was seen in the user's own browser. A typed
 * price makes the offer manual. A price read from the page keeps the offer as it was: manual
 * ones stay out of the daily check, and a shop that forbids bots is still never requested.
 */
export function seenPricePatch(offer: Pick<Doc<'offers'>, 'priceSource' | 'state'>, seen: SeenPrice, now: number) {
  const typed = seen.priceSource === 'manual'
  const priceSource = typed ? ('manual' as const) : offer.priceSource
  const state = priceSource === 'manual' ? undefined : offer.state === 'forbidden' ? ('forbidden' as const) : ('ok' as const)
  return { price: seen.price, inStock: seen.inStock, priceSource, state, checkedAt: now }
}
