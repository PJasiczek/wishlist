import { Link } from '@tanstack/react-router'
import { Droplet, House } from 'lucide-react'

export function AppSidebar({ view }: { view?: 'perfumes' }) {
  return (
    <nav aria-label="Wishlist sections" className="wishlist-sidebar">
      <Link to="/" search={{ view: undefined }} activeOptions={{ explicitUndefined: true }} aria-label="All" aria-current={!view ? 'page' : undefined} className="wishlist-sidebar-link group">
        <House aria-hidden="true" size={24} fill={!view ? 'currentColor' : 'none'} />
        <span className="wishlist-sidebar-label group-hover:visible group-focus-visible:visible">All</span>
      </Link>
      <Link to="/" search={{ view: 'perfumes' }} aria-label="Fragrances" aria-current={view === 'perfumes' ? 'page' : undefined} className="wishlist-sidebar-link group">
        <Droplet aria-hidden="true" size={24} />
        <span className="wishlist-sidebar-label group-hover:visible group-focus-visible:visible">Fragrances</span>
      </Link>
    </nav>
  )
}
