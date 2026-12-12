import { Link } from '@tanstack/react-router'
import { Droplet, House, Store } from 'lucide-react'

// Each route passes the section it shows, so aria-current stays right across routes.
export function AppSidebar({ section }: { section: 'all' | 'perfumes' | 'shops' }) {
  return (
    <nav aria-label="Wishlist sections" className="wishlist-sidebar">
      <Link to="/" search={{ view: undefined }} activeOptions={{ explicitUndefined: true }} aria-label="All" aria-current={section === 'all' ? 'page' : undefined} className="wishlist-sidebar-link group">
        <House aria-hidden="true" size={24} fill={section === 'all' ? 'currentColor' : 'none'} />
        <span className="wishlist-sidebar-label group-hover:visible group-focus-visible:visible">All</span>
      </Link>
      <Link to="/" search={{ view: 'perfumes' }} aria-label="Fragrances" aria-current={section === 'perfumes' ? 'page' : undefined} className="wishlist-sidebar-link group">
        <Droplet aria-hidden="true" size={24} />
        <span className="wishlist-sidebar-label group-hover:visible group-focus-visible:visible">Fragrances</span>
      </Link>
      <Link to="/shops" aria-label="Shops" aria-current={section === 'shops' ? 'page' : undefined} className="wishlist-sidebar-link group">
        <Store aria-hidden="true" size={24} />
        <span className="wishlist-sidebar-label group-hover:visible group-focus-visible:visible">Shops</span>
      </Link>
    </nav>
  )
}
