// Minimal robots.txt check: we read a page only if the rules for our user agent (or "*")
// allow its path. Supports Allow/Disallow, "*" wildcards and "$" anchors, and picks the
// longest matching rule, as Google does.

export const USER_AGENT = 'WishlistBot/0.1 (personal price tracker)'
const AGENT_TOKEN = 'wishlistbot'

type Rule = { allow: boolean; pattern: string }

export function isAllowedByRobots(robotsTxt: string, pathWithQuery: string): boolean {
  const rules = rulesFor(robotsTxt)
  let best: Rule | undefined
  for (const rule of rules) {
    if (!rule.pattern || !matches(rule.pattern, pathWithQuery)) continue
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) {
      best = rule
    }
  }
  return best?.allow ?? true
}

// Groups for our own token win over "*"; consecutive User-agent lines share one group.
function rulesFor(robotsTxt: string): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = []
  let current: { agents: string[]; rules: Rule[] } | undefined
  for (const raw of robotsTxt.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const colon = line.indexOf(':')
    if (colon === -1) continue
    const key = line.slice(0, colon).trim().toLowerCase()
    const value = line.slice(colon + 1).trim()
    if (key === 'user-agent') {
      if (!current || current.rules.length > 0) groups.push((current = { agents: [], rules: [] }))
      current.agents.push(value.toLowerCase())
    } else if ((key === 'allow' || key === 'disallow') && current) {
      current.rules.push({ allow: key === 'allow', pattern: value })
    }
  }
  const own = groups.filter((g) => g.agents.some((a) => a !== '*' && AGENT_TOKEN.includes(a)))
  const chosen = own.length > 0 ? own : groups.filter((g) => g.agents.includes('*'))
  return chosen.flatMap((g) => g.rules)
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith('$')
  const body = (anchored ? pattern.slice(0, -1) : pattern)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*')
  return new RegExp(`^${body}${anchored ? '$' : ''}`).test(path)
}
