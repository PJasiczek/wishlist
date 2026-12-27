import { normalizeUrl, readProductPage, type PageReading } from '../../convex/lib/pageReader'

export type SentPage = { url: string; reading: PageReading }

// Runs on the shop's page, from the bookmark, so it can't use anything outside its own body.
// It only picks the tags readProductPage looks at and opens our window with them. Reading
// happens in the app: a parser fix works without adding the bookmark again.
function sendPage(appOrigin: string) {
  const tags = document.querySelectorAll(
    'head > title, meta, script[type="application/ld+json"], [itemtype*="schema.org/Product"], [itemtype*="schema.org/Offer"], [itemprop="price"], [itemprop="priceCurrency"], [itemprop="availability"]',
  )
  let html = `<html lang="${document.documentElement.lang}">`
  for (const tag of tags) {
    if (tag.matches('title, meta')) html += tag.outerHTML
    else if (tag.matches('script')) html += /"Product"/.test(tag.textContent ?? '') ? tag.outerHTML : ''
    else {
      const copy = tag.cloneNode(false) as Element
      if (tag.matches('[itemprop="price"], [itemprop="priceCurrency"]')) copy.textContent = tag.textContent
      html += copy.outerHTML
    }
  }
  // After "#", so the page's data stays in the browser and never reaches a server log.
  const target = `${appOrigin}/add#${encodeURIComponent(JSON.stringify({ url: location.href, html }))}`
  const left = Math.max(0, screen.availWidth - 480)
  // A blocked window falls back to this tab; Close then leads back to the shop.
  if (!window.open(target, '_blank', `popup,width=440,height=700,left=${left},top=80`)) location.href = target
}

/** The address of the "Add to Wishlist" bookmark, for the app at this origin. */
export function bookmarkHref(appOrigin: string): string {
  return `javascript:${encodeURIComponent(`(${sendPage.toString()})(${JSON.stringify(appOrigin)})`)}`
}

/** Reads what the bookmark put after "#"; undefined when there is nothing usable. */
export function readSentPage(hash: string): SentPage | undefined {
  try {
    const sent: unknown = JSON.parse(decodeURIComponent(hash.replace(/^#/, '')))
    if (!sent || typeof sent !== 'object' || !('url' in sent) || !('html' in sent)) return undefined
    if (typeof sent.url !== 'string' || typeof sent.html !== 'string' || !/^https?:\/\//i.test(sent.url)) return undefined
    const url = normalizeUrl(sent.url)
    return { url, reading: readProductPage(sent.html, url) }
  } catch {
    return undefined
  }
}
