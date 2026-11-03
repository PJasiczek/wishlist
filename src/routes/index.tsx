import { createFileRoute, Link } from '@tanstack/react-router'
import { PerfumeList } from '@/components/perfume-list'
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
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-4 pt-10 pb-16 sm:px-8 lg:pt-14">
      <nav aria-label="Wishlist sections" className="mb-10 flex flex-wrap gap-3">
        <Link to="/" search={{}} aria-current={!search.view ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-5 ${!search.view ? 'bg-primary text-primary-foreground' : 'bg-card'}`}>All</Link>
        <Link to="/" search={{ view: 'perfumes' }} aria-current={search.view === 'perfumes' ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-5 ${search.view === 'perfumes' ? 'bg-primary text-primary-foreground' : 'bg-card'}`}>Fragrances</Link>
      </nav>
      {search.view === 'perfumes' ? <PerfumeList /> : <>
      <section
        aria-labelledby="page-title"
        className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16"
      >
        <div>
          <p className="mb-3 text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">Your wishlist</p>
          <h1 id="page-title" className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
            Save what<br /><span className="text-muted-foreground">you love.</span>
          </h1>
          <p className="mt-4 text-muted-foreground">Products, styles, ideas. All in one place.</p>
        </div>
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
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
                {visible.map((product) => (
                  <ProductCard key={product._id} product={product} />
                ))}
              </ul>
            )}
          </>
        )}
      </section>
      </>}
    </main>
  )
}
