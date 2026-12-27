import { createFileRoute } from '@tanstack/react-router'
import { AppSidebar } from '@/components/app-sidebar'
import { alertsQuery, UpdatesPage, watchedOffersQuery } from '@/components/updates-page'

export const Route = createFileRoute('/updates')({
  loader: ({ context: { queryClient } }) => Promise.all([
    queryClient.ensureQueryData(alertsQuery),
    queryClient.ensureQueryData(watchedOffersQuery),
  ]),
  component: Updates,
})

function Updates() {
  return <div className="flex">
    <AppSidebar section="updates" />
    <main id="main-content" tabIndex={-1} className="mx-auto min-w-0 max-w-[1100px] flex-1 px-4 pt-10 pb-16 sm:px-8 lg:px-12 lg:pt-14">
      <UpdatesPage />
    </main>
  </div>
}
