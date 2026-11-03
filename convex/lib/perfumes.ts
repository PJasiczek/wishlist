/** Only canonical PerfumeHub product URLs are accepted, including on the server. */
export function perfumeUrl(value: string): string {
  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || !['perfumehub.pl', 'www.perfumehub.pl'].includes(url.hostname) || url.port || url.username || url.password || !/^\/[a-z0-9_-]+\/?$/i.test(url.pathname) || !url.pathname.includes('-')) {
    throw new Error('Paste an HTTPS product link from perfumehub.pl.')
  }
  return `https://perfumehub.pl${url.pathname.replace(/\/$/, '')}`
}

export function volumeFromUrl(url: string): string {
  const match = new URL(url).pathname.match(/-(\d+(?:[.,-]\d+)?)-ml$/i)
  return match ? `${match[1].replace(/[,-]/g, '.')} ml` : ''
}

/** Returns a new array with an item moved to its final zero-based position. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items]
  const result = [...items]
  const [item] = result.splice(from, 1)
  result.splice(to, 0, item)
  return result
}

export function sameMembers<T>(current: readonly T[], next: readonly T[]): boolean {
  return current.length === next.length && new Set(next).size === next.length && next.every((id) => current.includes(id))
}
