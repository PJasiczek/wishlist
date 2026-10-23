// Turns what was typed into the add field into a page URL, or undefined if it isn't a link.
// Accepts links without a scheme ("x-kom.pl/p/123") because people paste those too.
export function toPageUrl(input: string): string | undefined {
  const value = input.trim()
  if (!value || /\s/.test(value)) return undefined
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`
  try {
    const url = new URL(withScheme)
    return url.hostname.includes('.') && url.pathname.length > 1 ? url.toString() : undefined
  } catch {
    return undefined
  }
}
