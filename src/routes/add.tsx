import { useMemo, useSyncExternalStore } from 'react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { AddFromBrowser } from '@/components/add-from-browser'
import { readSentPage } from '@/lib/browser-button'

// The small window opened by the "Add to Wishlist" bookmark (variant B in
// docs/design/2026-12-27-add-from-browser). The shop page's data arrives after "#", which
// the server never sees, so the content renders in the browser only.
export const Route = createFileRoute('/add')({
  head: () => ({ meta: [{ title: 'Add to Wishlist' }] }),
  component: AddWindow,
})

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

function AddWindow() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => null)
  const page = useMemo(() => (hash === null ? undefined : readSentPage(hash)), [hash])
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-lg p-5">
      {hash === null ? <p role="status">Reading the page…</p> : page ? <AddFromBrowser key={hash} page={page} /> : <>
        <h1 className="text-xl font-semibold tracking-tight">Nothing to add yet</h1>
        <p className="mt-2 text-muted-foreground">Open a product in a shop, then click "Add to Wishlist" in your bookmarks bar.</p>
        <Link to="/" className="mt-3 inline-flex min-h-11 items-center underline">Go to your wishlist</Link>
      </>}
    </main>
  )
}
