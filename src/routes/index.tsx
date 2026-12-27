import { createFileRoute, Link } from '@tanstack/react-router'
import { AppSidebar } from '@/components/app-sidebar'
import { PerfumeList } from '@/components/perfume-list'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { api } from '../../convex/_generated/api'
import { AddProductForm } from '@/components/add-product-form'
import { ListToolbar } from '@/components/list-toolbar'
import { ProductCard } from '@/components/product-card'
import { categoriesQuery, ManageCategories } from '@/components/categories'
import { MoveBar, MoveResult } from '@/components/move-bar'
import { shelfOf, useMoveProduct, type Shelf } from '@/components/move-product'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { applyListView, countByFilter, parseListSearch, totalPlnByCategory } from '@/lib/list-view'
import { formatMoney } from '@/lib/money'

const productsQuery = convexQuery(api.products.list, {})

export const Route = createFileRoute('/')({
  validateSearch: parseListSearch,
  loader: ({ context }) => context.queryClient.ensureQueryData(productsQuery),
  component: Home,
})

function Home() {
  const search = Route.useSearch()
  return <div className="flex">
    <AppSidebar section={search.view === 'perfumes' ? 'perfumes' : 'all'} />
    <main id="main-content" tabIndex={-1} className="mx-auto min-w-0 max-w-[1440px] flex-1 px-4 pt-10 pb-16 sm:px-8 lg:px-12 lg:pt-14">
      {search.view === 'perfumes' ? <PerfumeList /> : <Wishlist />}
    </main>
  </div>
}

// Variant C: category shelves retain price filters and sort within each shelf.
function Wishlist() {
  const { data: saved } = useSuspenseQuery(productsQuery)
  const categories = useQuery(categoriesQuery)
  const search = Route.useSearch()
  const selected = categories.data?.find((category) => category._id === search.category)
  const unavailable = !!search.category && search.category !== 'uncategorized' && !!categories.data && !selected
  const effective = { ...search, category: unavailable ? undefined : search.category }
  const allShelves: Shelf[] = [
    ...(categories.data ?? []).map((category) => ({ id: category._id, name: category.name })),
    { id: 'uncategorized', name: 'Uncategorized' },
  ]
  const mover = useMoveProduct(saved, allShelves, effective)
  const { products, targetShelf } = mover
  const counts = new Map<string, number>()
  for (const product of products) {
    const key = product.categoryId ?? 'uncategorized'
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const totals = totalPlnByCategory(products)
  // A lifted card stays in sight on whichever shelf it visits, even in a single-category view.
  const isShown = ({ id }: Shelf) => (!!mover.lift && shelfOf(mover.lift) === id)
    || (effective.category ? effective.category === id : !!counts.get(id))
  const shelves = allShelves.filter(isShown)

  return <>
    <section aria-labelledby="page-title" className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16">
      <div>
        <p className="mb-3 text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">Your wishlist</p>
        <h1 id="page-title" className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-6xl">
          Save what<br /><span className="text-muted-foreground">you love.</span>
        </h1>
        <p className="mt-4 text-muted-foreground">Products, styles, ideas. All in one place.</p>
      </div>
      {categories.data && <AddProductForm key={selected?._id ?? 'uncategorized'} defaultCategoryId={selected?._id} />}
    </section>
    <div className="mt-12 flex flex-wrap items-center justify-between gap-3">
      <h2 id="products-title" tabIndex={-1} className="text-xl font-semibold">Your collection<TotalPln amount={totals.get('all')} /></h2>
      <ManageCategories counts={counts} />
    </div>
    {categories.isPending && <p role="status" className="mt-5">Loading categories…</p>}
    {categories.isError && <div role="alert" className="mt-5"><p>Could not load categories.</p><Button type="button" onClick={() => void categories.refetch()}>Retry categories</Button></div>}
    {categories.data && <>
      <ListToolbar search={effective} counts={countByFilter(products, effective)} categories={[
        { id: 'all', name: 'All categories', count: products.length },
        ...categories.data.map((category) => ({ id: category._id, name: category.name, count: counts.get(category._id) ?? 0 })),
        { id: 'uncategorized', name: 'Uncategorized', count: counts.get('uncategorized') ?? 0 },
      ]} />
      {unavailable && <div role="status" className="mb-4"><p>This category no longer exists. Showing all categories.</p>
        <Link to="/" search={(prev) => ({ ...prev, category: undefined })} replace className="inline-flex min-h-11 items-center underline">Clear unavailable category</Link>
      </div>}
      {products.length === 0 ? <div className="mt-5 rounded-2xl border border-dashed px-6 py-12 text-center">
        <p className="font-medium">Your wishlist is empty</p><p className="mt-1 text-sm text-muted-foreground">Paste a link to a product page above to add it.</p>
      </div> : <>
        <p role="status" className="mb-5 text-sm text-muted-foreground">{applyListView(products, effective).length} products shown</p>
        {shelves.map((category) => {
          const items = mover.onShelf(category.id)
          const total = counts.get(category.id) ?? 0
          return <section key={category.id} data-shelf={category.id} aria-label={category.name} className={cn('@container mt-8 border-t pt-5', targetShelf === category.id && 'wishlist-drop-target')}>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold tracking-tight">{category.name} <span className="text-base font-normal text-muted-foreground">· {total}</span><TotalPln amount={totals.get(category.id)} /></h2>
              {!effective.category && <Link to="/" search={(prev) => ({ ...prev, category: category.id })} className="inline-flex min-h-11 items-center rounded-full border px-4 text-sm" aria-label={`View category ${category.name}`}>View category</Link>}
            </div>
            {items.length ? <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5">
              {items.map((product) => <ProductCard key={product._id} product={product} mover={mover} categoryName={category.name} />)}
            </ul> : <div className="rounded-2xl border border-dashed p-6">
              <p>{total === 0 ? `No products in ${category.name} yet.` : 'No products match these filters.'}</p>
              {total > 0 && <Link to="/" search={(prev) => ({ ...prev, filter: undefined, updates: undefined })} className="inline-flex min-h-11 items-center underline">Clear filters</Link>}
            </div>}
          </section>
        })}
        {/* Shelves that are not on the page. Last, so that they do not push the dragged card away. */}
        {mover.drag && <div aria-hidden="true" className="mt-8 grid gap-6">
          {allShelves.filter((shelf) => !isShown(shelf)).map((shelf) => <div key={shelf.id} data-shelf={shelf.id} className={cn('rounded-2xl border border-dashed border-input p-4', targetShelf === shelf.id && 'wishlist-drop-target')}>
            <p className="font-medium">{shelf.name} <span className="font-normal text-muted-foreground">· {counts.get(shelf.id) ?? 'empty'}</span></p>
          </div>)}
        </div>}
        {mover.lift && <MoveBar key={mover.lift.product._id} mover={mover} />}
        <MoveResult mover={mover} />
      </>}
    </>}
  </>
}

// " · 12 450 PLN" after a heading: the sum of current lowest prices. Hidden when nothing is priced.
function TotalPln({ amount }: { amount?: number }) {
  if (!amount) return null
  return <span className="text-base font-normal text-muted-foreground tabular-nums"> · {formatMoney({ amount, currency: 'PLN' })}</span>
}
