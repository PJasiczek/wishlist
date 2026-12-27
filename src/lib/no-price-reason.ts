import { shopFromUrl } from '../../convex/lib/pageReader'
import type { ShopReading } from '../../convex/lib/shopPage'

/** Why a pasted link gave us no price; shown above the fields for entering it by hand. */
export function noPriceReason(kind: Exclude<ShopReading['kind'], 'full'>, url: string): string {
  const shop = shopFromUrl(url)
  switch (kind) {
    case 'blocked': return `${shop} blocked our request, so we couldn't read the price.`
    case 'forbidden': return `${shop} doesn't allow automatic price checks.`
    case 'gone': return `This link doesn't seem to lead to a product on ${shop}. Check it before you add it.`
    case 'no-price': return `We found the product on ${shop} but not its price.`
  }
}
