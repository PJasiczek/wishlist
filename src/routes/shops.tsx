import { createFileRoute } from '@tanstack/react-router'
import { AppSidebar } from '@/components/app-sidebar'
import { ShopList } from '@/components/shop-list'
import { shopsQuery } from '@/components/shop-form'
import { parseShopSearch } from '@/lib/shop-view'

export const Route = createFileRoute('/shops')({
  validateSearch: parseShopSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(shopsQuery),
  component: ShopsPage,
})

function ShopsPage() {
  const search = Route.useSearch()
  return <div className="flex">
    <AppSidebar section="shops" />
    <main id="main-content" tabIndex={-1} className="mx-auto min-w-0 max-w-[1440px] flex-1 px-4 pt-10 pb-16 sm:px-8 lg:px-12 lg:pt-14">
      <ShopList search={search} />
    </main>
  </div>
}
