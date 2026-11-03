import { perfumeUrl } from './perfumes'
import { readProductPage, suggestNameFromUrl, type PageReading } from './pageReader'
import { USER_AGENT, isAllowedByRobots } from './robots'

/** Fetches only the selected PerfumeHub page; redirects and robots failures use manual entry. */
export async function readPerfumePage(value: string): Promise<PageReading> {
  const url = perfumeUrl(value)
  const blocked: PageReading = { kind: 'blocked', suggestedName: suggestNameFromUrl(url) }
  const options = { headers: { 'user-agent': USER_AGENT }, redirect: 'manual' as const }
  try {
    const robots = await fetch('https://perfumehub.pl/robots.txt', { ...options, signal: AbortSignal.timeout(15_000) })
    if (robots.status !== 404 && (!robots.ok || !isAllowedByRobots(await robots.text(), new URL(url).pathname))) return blocked
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) })
    if (!response.ok) return blocked
    return readProductPage(await response.text(), url)
  } catch {
    return blocked
  }
}
