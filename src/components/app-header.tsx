import { Link } from '@tanstack/react-router'

// Sticky top bar shared by every page.
export function AppHeader() {
  return (
    <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center px-6 py-3">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2.5 font-semibold tracking-tight"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
            <rect width="24" height="24" rx="7" fill="currentColor" />
            <path
              d="M7 12.5 10.5 16 17 8.5"
              fill="none"
              stroke="var(--background)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Wishlist
        </Link>
      </div>
    </header>
  )
}
