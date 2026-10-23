import { cronJobs } from 'convex/server'
import { internal } from './_generated/api'

const crons = cronJobs()

// 04:00 UTC is 06:00 in Warsaw in summer and 05:00 in winter.
crons.daily('check prices', { hourUTC: 4, minuteUTC: 0 }, internal.prices.checkAll, {})

export default crons
