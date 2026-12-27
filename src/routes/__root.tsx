import { HeadContent, Scripts, createRootRouteWithContext, useLocation } from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'

import { AppHeader } from '@/components/app-header'
import appCss from '../styles.css?url'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Wishlist — Your wishes. In one place.' },
      { name: 'theme-color', content: '#0b0e11' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48' },
      { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png', sizes: '180x180' },
      { rel: 'manifest', href: '/site.webmanifest' },
    ],
  }),
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  // The "Add to Wishlist" window is small and has one job, so it skips the brand bar.
  const isAddWindow = useLocation({ select: ({ pathname }) => pathname === '/add' })
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <a href="#main-content" className="fixed top-3 left-3 z-50 -translate-y-24 rounded-full bg-primary px-5 py-3 text-primary-foreground focus:translate-y-0">Skip to content</a>
        {!isAddWindow && <AppHeader />}
        {children}
        <Scripts />
      </body>
    </html>
  )
}
