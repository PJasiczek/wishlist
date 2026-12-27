import { v } from 'convex/values'

// Money in minor units (grosze, cents) plus an ISO 4217 code, e.g. { amount: 599900, currency: 'PLN' }.
export const money = v.object({ amount: v.number(), currency: v.string() })

// Where an offer's price came from: read from the shop page, or typed in by the user
// because the shop blocks reading or shows no machine-readable price.
export const priceSource = v.union(v.literal('page'), v.literal('manual'))

// How the last check of a page-read offer went. In every state but "ok" the price is the
// last known one: "unreadable" may pass, "gone" is a dead link, "forbidden" means the
// shop's rules don't allow automated reading.
export const offerState = v.union(v.literal('ok'), v.literal('unreadable'), v.literal('gone'), v.literal('forbidden'))

// Why a price is kept up to date by hand. Same words as the readings in lib/shopPage.ts.
export const manualReason = v.union(v.literal('blocked'), v.literal('forbidden'), v.literal('no-price'), v.literal('gone'))

export const productInfo = v.object({
  name: v.string(),
  brand: v.optional(v.string()),
  description: v.optional(v.string()),
  descriptionLang: v.optional(v.string()),
  imageUrl: v.optional(v.string()),
  ean: v.optional(v.string()),
})
