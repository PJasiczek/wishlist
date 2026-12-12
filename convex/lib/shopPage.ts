import { ConvexError } from 'convex/values'
import { readIconUrl, readProductPage, readSiteName, suggestNameFromUrl, type PageReading } from './pageReader'
import { USER_AGENT, isAllowedByRobots } from './robots'

const TIMEOUT_MS = 15_000

/** Fetches a product page (respecting robots.txt) and reads it; any failure reads as blocked. */
export async function readShopPage(url: string): Promise<PageReading> {
  const blocked: PageReading = { kind: 'blocked', suggestedName: suggestNameFromUrl(url) }
  try {
    const { origin, pathname, search } = new URL(url)
    const robots = await fetchText(`${origin}/robots.txt`)
    if (robots.ok && !isAllowedByRobots(robots.body, pathname + search)) return blocked

    const page = await fetchText(url)
    if (!page.ok) return blocked
    return readProductPage(page.body, url)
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

async function fetchText(url: string): Promise<{ ok: boolean; body: string }> {
  const res = await fetch(url, {
    headers: {
      'user-agent': USER_AGENT,
      accept: 'text/html,application/xhtml+xml',
      'accept-language': 'pl,de;q=0.8,en;q=0.5',
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  return { ok: res.ok, body: res.ok ? await res.text() : '' }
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
