import { ConvexError } from 'convex/values'
import { readIconUrl, readProductPage, readSiteName, shopFromUrl, suggestNameFromUrl, type PageReading } from './pageReader'
import { USER_AGENT, isAllowedByRobots } from './robots'

const TIMEOUT_MS = 15_000

// Shops whose terms of use forbid bots outright, checked on 2026-12-27:
// https://outdoorzy.pl/info/warunki-uzytkowania and https://www.logitech.com/tos/terms.html
const NO_BOTS_HOSTS = ['outdoorzy.pl', 'logitechg.com', 'logitech.com']

/**
 * What we learned from a shop page. On top of PageReading: "forbidden" means the shop's terms
 * or robots.txt rule out automated reading, "gone" that the link no longer leads to the product.
 */
export type ShopReading = PageReading | { kind: 'forbidden' | 'gone'; suggestedName: string }

/** Fetches a product page (respecting the shop's rules) and reads it; other failures read as blocked. */
export async function readShopPage(url: string): Promise<ShopReading> {
  const suggestedName = suggestNameFromUrl(url)
  const blocked: ShopReading = { kind: 'blocked', suggestedName }
  try {
    const { origin, pathname, search } = new URL(url)
    if (NO_BOTS_HOSTS.includes(shopFromUrl(url))) return { kind: 'forbidden', suggestedName }
    const robots = await fetchText(`${origin}/robots.txt`)
    if (robots.ok && !isAllowedByRobots(robots.body, pathname + search)) return { kind: 'forbidden', suggestedName }

    const page = await fetchText(url)
    if (page.status === 404 || page.status === 410) return { kind: 'gone', suggestedName }
    if (!page.ok) return blocked
    const reading = readProductPage(page.body, url)
    // Shops often redirect a withdrawn product to a category or the home page. A redirect
    // that keeps the last path segment is only a change of language or domain.
    const movedAway = page.url !== '' && lastSegment(page.url) !== lastSegment(url)
    return reading.kind !== 'full' && movedAway ? { kind: 'gone', suggestedName } : reading
  } catch {
    // Timeouts, DNS errors and TLS failures all mean the same thing to the user.
    return blocked
  }
}

/** Reads a shop's name and icon from its page (respecting robots.txt); empty when it can't. */
export async function readShopHome(url: string): Promise<{ name?: string; iconUrl?: string }> {
  try {
    const { origin, pathname, search } = new URL(url)
    const robots = await fetchText(`${origin}/robots.txt`)
    if (robots.ok && !isAllowedByRobots(robots.body, pathname + search)) return {}
    const page = await fetchText(url)
    return page.ok ? { name: readSiteName(page.body), iconUrl: readIconUrl(page.body, url) } : {}
  } catch {
    return {}
  }
}

const lastSegment = (url: string) => new URL(url).pathname.split('/').filter(Boolean).at(-1)

async function fetchText(url: string) {
  const res = await fetch(url, {
    headers: {
      'user-agent': USER_AGENT,
      accept: 'text/html,application/xhtml+xml',
      'accept-language': 'pl,de;q=0.8,en;q=0.5',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  return { ok: res.ok, status: res.status, url: res.url, body: res.ok ? await res.text() : '' }
}

// Only public http(s) pages: keeps the reader from being pointed at local services.
export function assertPublicHttpUrl(value: string): string {
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    throw new ConvexError('Not a valid link.')
  }
  const host = url.hostname
  const isPrivate =
    host === 'localhost' ||
    !host.includes('.') ||
    /^(127|10|0)\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    host.startsWith('[')
  if (!/^https?:$/.test(url.protocol) || isPrivate) throw new ConvexError('Only links to public shop pages work.')
  return url.toString()
}
