import type { Money } from './pageReader'
import { toPln, type Rates } from './currency'

type PricedOffer<Id> = { _id: Id; price?: Money }

/**
 * The cheapest offer in PLN. Offers without a price, or in a currency we have no rate
 * for yet, are left out. Returns undefined when nothing can be compared.
 */
export function pickLowest<Id>(offers: PricedOffer<Id>[], rates: Rates): { offerId: Id; pln: number } | undefined {
  let best: { offerId: Id; pln: number } | undefined
  for (const offer of offers) {
    const pln = offer.price && toPln(offer.price, rates)
    if (pln !== undefined && (!best || pln < best.pln)) best = { offerId: offer._id, pln }
  }
  return best
}
