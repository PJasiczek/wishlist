import { v } from 'convex/values'
import { action } from './_generated/server'
import { normalizeUrl, type PageReading } from './lib/pageReader'
import { assertPublicHttpUrl, readShopPage } from './lib/shopPage'

// Reads a shop product page without saving anything. The add form calls this first and
// then decides: a full reading is added straight away, anything else asks for a price.
export const read = action({
  args: { url: v.string() },
  handler: async (_ctx, args): Promise<{ url: string; reading: PageReading }> => {
    const url = normalizeUrl(assertPublicHttpUrl(args.url))
    return { url, reading: await readShopPage(url) }
  },
})
