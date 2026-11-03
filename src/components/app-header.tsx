import { Link } from '@tanstack/react-router'

// Shared brand bar; the symbol is also used as the browser favicon.
export function AppHeader() {
  return (
    <header className="wishlist-header sticky top-0 z-20 border-b bg-background/95 backdrop-blur-md">
      <div className="flex h-[84px] items-center justify-between gap-6 pr-4 sm:pr-8">
        <Link to="/" className="inline-flex min-h-11 items-center gap-4 pl-[10px] text-2xl font-semibold tracking-tight sm:gap-11 sm:pl-[29px]">
          <img src="/favicon.svg" width="44" height="44" alt="" />
          Wishlist
        </Link>
        <p className="hidden text-sm text-muted-foreground sm:block">Your wishes. In one place.</p>
      </div>
    </header>
  )
}
