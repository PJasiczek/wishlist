import { Link } from '@tanstack/react-router'

// Shared brand bar. The logo holds the favicon symbol and the name, so its alt text names the link.
export function AppHeader() {
  return (
    <header className="wishlist-header sticky top-0 z-20 border-b bg-background/95 backdrop-blur-md">
      <div className="flex h-[84px] items-center justify-between gap-6 pr-4 sm:pr-8">
        <Link to="/" className="inline-flex min-h-11 shrink-0 items-center pl-[10px] sm:pl-[29px]">
          <img src="/logo.svg" width="215" height="55" alt="Wishlist" />
        </Link>
        <p className="hidden text-sm text-muted-foreground sm:block">Your wishes. In one place.</p>
      </div>
    </header>
  )
}
