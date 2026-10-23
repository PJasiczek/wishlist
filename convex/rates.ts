import { v } from 'convex/values'
import { internalAction, internalMutation, type QueryCtx } from './_generated/server'
import { internal } from './_generated/api'
import { parseNbpTable, type Rates } from './lib/currency'

const NBP_TABLE_A = 'https://api.nbp.pl/api/exchangerates/tables/A/?format=json'

// Fetches today's NBP table. On weekends and holidays NBP returns the last published one,
// so the stored rates simply stay the same.
export const refresh = internalAction({
  args: {},
  handler: async (ctx) => {
    const res = await fetch(NBP_TABLE_A, { signal: AbortSignal.timeout(15_000) })
    if (!res.ok) throw new Error(`NBP responded ${res.status}`)
    const table = parseNbpTable(await res.json())
    await ctx.runMutation(internal.rates.save, table)
  },
})

export const save = internalMutation({
  args: { date: v.string(), rates: v.array(v.object({ currency: v.string(), plnPerUnit: v.number() })) },
  handler: async (ctx, { date, rates }) => {
    for (const { currency, plnPerUnit } of rates) {
      const existing = await ctx.db
        .query('rates')
        .withIndex('by_currency', (q) => q.eq('currency', currency))
        .unique()
      if (existing) await ctx.db.patch(existing._id, { plnPerUnit, date })
      else await ctx.db.insert('rates', { currency, plnPerUnit, date })
    }
  },
})

export async function loadRates(ctx: QueryCtx): Promise<Rates> {
  const rows = await ctx.db.query('rates').collect()
  return new Map(rows.map((row) => [row.currency, row.plnPerUnit]))
}
