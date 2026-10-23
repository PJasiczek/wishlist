import { createFileRoute } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { api } from '../../convex/_generated/api'
import { AddProductForm } from '@/components/add-product-form'
import { ListToolbar } from '@/components/list-toolbar'
import { ProductCard } from '@/components/product-card'
import { applyListView, countByFilter, parseListSearch } from '@/lib/list-view'

const productsQuery = convexQuery(api.products.list, {})

export const Route = createFileRoute('/')({
  validateSearch: parseListSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Home,
})

function Home() {
  const { data: products } = useSuspenseQuery(productsQuery)
  const search = Route.useSearch()
  const visible = applyListView(products, search)

  return (
    <main className="mx-auto max-w-6xl px-6 pt-8 pb-16">
      <section
        aria-labelledby="page-title"
        className="grid items-start gap-8 md:grid-cols-[auto_minmax(0,40rem)] md:justify-between"
      >
        <h1 id="page-title" className="text-3xl font-semibold tracking-tight md:mt-10">
          Wishlist
        </h1>
        <AddProductForm />
      </section>

      <section aria-labelledby="products-title" className="mt-12">
        <h2 id="products-title" tabIndex={-1} className="sr-only">
          Products
        </h2>
        {products.length === 0 ? (
          <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
            <p className="font-medium">Your wishlist is empty</p>
            <p className="mt-1 text-sm text-muted-foreground">Paste a link to a product page above to add it.</p>
          </div>
        ) : (
          <>
            <ListToolbar search={search} counts={countByFilter(products)} />
            {visible.length === 0 ? (
              <p className="rounded-2xl border border-dashed px-6 py-12 text-center text-sm text-muted-foreground">
                No products match this filter.
              </p>
            ) : (
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-5 gap-y-8">
                {visible.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
    </main>
  )
}
