import { v } from 'convex/values'
import { action } from './_generated/server'
import { normalizeUrl, type PageReading } from './lib/pageReader'
import { assertPublicHttpUrl, readShopPage, type ShopReading } from './lib/shopPage'
import { ConvexError } from 'convex/values'
import { perfumeUrl } from './lib/perfumes'
import { readPerfumePage } from './lib/perfumeReader'

// No automatic redirects: neither robots nor product fetches may leave PerfumeHub.
export const readPerfume = action({
  args: { url: v.string() },
  handler: async (_ctx, args): Promise<{ url: string; reading: PageReading }> => {
    let url: string
    try { url = perfumeUrl(args.url) } catch { throw new ConvexError('Paste an HTTPS product link from perfumehub.pl.') }
    return { url, reading: await readPerfumePage(url) }
  },
})

// Reads a shop product page without saving anything. The add form calls this first and
// then decides: a full reading is added straight away, anything else asks for a price.
export const read = action({
  args: { url: v.string() },
  handler: async (_ctx, args): Promise<{ url: string; reading: ShopReading }> => {
    const url = normalizeUrl(assertPublicHttpUrl(args.url))
    return { url, reading: await readShopPage(url) }
  },
})
