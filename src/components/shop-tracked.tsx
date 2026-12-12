import { Link } from '@tanstack/react-router'
import type { TrackedProduct } from '../../convex/lib/shopLinks'
import { formatMoney } from '@/lib/money'

// Under a shop in the Shops tab: the wishlist products tracked at that shop, by host.
// Renders nothing until the tracked query has loaded.
export function TrackedProducts({ products }: { products?: TrackedProduct[] }) {
  if (!products) return null
  if (products.length === 0) return <p className="mt-1 text-sm text-muted-foreground">No tracked products</p>
  return <details className="mt-1">
    <summary className="inline-flex min-h-11 items-center text-sm font-medium">
      {products.length} tracked {products.length === 1 ? 'product' : 'products'}
    </summary>
    <ul className="grid gap-1 pb-1 pl-4 text-sm">
      {products.map((product) => <li key={product.productId}>
        <Link to="/products/$productId" params={{ productId: product.productId }} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">{product.name}</Link>
        <span className="text-muted-foreground">
          {product.pln !== undefined && ` · ${formatMoney({ amount: product.pln, currency: 'PLN' })}`}
          {product.lowestHere && ', lowest here'}
        </span>
      </li>)}
    </ul>
  </details>
}
