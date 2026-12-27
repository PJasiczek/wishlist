import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { Bell, Droplet, House, Store } from 'lucide-react'
import { api } from '../../convex/_generated/api'

// Each route passes the section it shows, so aria-current stays right across routes.
export function AppSidebar({ section }: { section: 'all' | 'perfumes' | 'shops' | 'updates' }) {
  const unseen = useQuery(convexQuery(api.updates.unseenCount, {})).data ?? 0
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
      <Link to="/updates" aria-label={unseen ? `Updates, ${unseen} new price ${unseen === 1 ? 'alert' : 'alerts'}` : 'Updates'} aria-current={section === 'updates' ? 'page' : undefined} className="wishlist-sidebar-link group">
        <Bell aria-hidden="true" size={24} />
        {unseen > 0 && <span aria-hidden="true" className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground tabular-nums">{unseen}</span>}
        <span className="wishlist-sidebar-label group-hover:visible group-focus-visible:visible">Updates</span>
      </Link>
    </nav>
  )
}
