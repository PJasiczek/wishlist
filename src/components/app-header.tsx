import { Link } from '@tanstack/react-router'

// Shared brand bar; the symbol is also used as the browser favicon.
export function AppHeader() {
  return (
    <header className="wishlist-header sticky top-0 z-20 border-b bg-background/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-4 py-4 sm:px-8">
        <Link to="/" className="inline-flex min-h-11 items-center gap-3 text-2xl font-semibold tracking-tight">
          <img src="/favicon.svg" width="44" height="44" alt="" />
          Wishlist
        </Link>
        <p className="hidden text-sm text-muted-foreground sm:block">Your wishes. In one place.</p>
      </div>
    </header>
  )
}
