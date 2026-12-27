import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { bookmarkHref } from '@/lib/browser-button'

// How to install the "Add to Wishlist" bookmark. Collapsed, because it's done once per browser.
export function BrowserButtonSetup() {
  const [status, setStatus] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(bookmarkHref(window.location.origin))
      setStatus('Copied. Add a new bookmark and paste this as its address.')
    } catch {
      setStatus('Copying failed. Drag the button to your bookmarks bar instead.')
    }
  }

  return (
    <details className="mt-3 ml-1">
      <summary className="min-h-11 py-2.5 text-sm font-medium">Add from any shop with a browser button</summary>
      <div className="mt-1 rounded-2xl border bg-card p-5 text-sm">
        <p>Works in shops that block us, such as Allegro and Media Expert.</p>
        <ol className="mt-3 list-decimal space-y-2 pl-5">
          <li>Show the bookmarks bar: Ctrl+Shift+B.</li>
          <li>
            Drag this button onto it:<br />
            {/* React refuses javascript: addresses, so the real one is set on the element. */}
            <a
              href="/add"
              ref={(link) => link?.setAttribute('href', bookmarkHref(window.location.origin))}
              onClick={(event) => {
                event.preventDefault()
                setStatus('Drag this button to your bookmarks bar, then click it on a shop page.')
              }}
              className="mt-1 inline-flex min-h-11 items-center rounded-xl border-2 border-dashed border-primary px-4 font-semibold"
            >
              Add to Wishlist
            </a>
          </li>
          <li>Open a product in a shop and click the bookmark.</li>
        </ol>
        <p className="mt-4 text-muted-foreground">Using a keyboard? Copy the link and paste it as the address of a new bookmark.</p>
        <Button type="button" variant="outline" className="mt-2" onClick={() => void copy()}>Copy bookmark link</Button>
        <p role="status" className="mt-2 empty:hidden">{status}</p>
      </div>
    </details>
  )
}
