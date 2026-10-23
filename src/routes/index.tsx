import { createFileRoute } from '@tanstack/react-router'
import { AddProductForm } from '@/components/add-product-form'

export const Route = createFileRoute('/')({ component: Home })

function Home() {
  return (
    <main className="mx-auto max-w-6xl px-6 pt-8 pb-16">
      <section
        aria-labelledby="page-title"
        className="grid items-end gap-8 md:grid-cols-[auto_minmax(0,40rem)] md:justify-between"
      >
        <h1 id="page-title" className="text-3xl font-semibold tracking-tight md:mb-[4.25rem]">
          Wishlist
        </h1>
        <AddProductForm />
      </section>

      <section aria-labelledby="products-title" className="mt-12">
        <h2 id="products-title" className="sr-only">
          Products
        </h2>
        <div className="rounded-2xl border border-dashed px-6 py-16 text-center">
          <p className="font-medium">Your wishlist is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add a product above by its EAN, its name or a link to a shop page.
          </p>
        </div>
      </section>
    </main>
  )
}
