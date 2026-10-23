import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'
import { RemoveProductButton } from '@/components/remove-product-button'
import { formatMoney } from '@/lib/money'

export type ListedProduct = FunctionReturnType<typeof api.products.list>[number]

// One product in the gallery (variant A2): photo on a lit tile, name, shop, price and remove.
export function ProductCard({ product }: { product: ListedProduct }) {
  const offer = product.offers[0]

  return (
    <li className="relative">
      <div className="relative grid aspect-square place-items-center overflow-hidden rounded-2xl border bg-[radial-gradient(circle_at_50%_42%,#2b2f38_0%,var(--muted)_62%)]">
        {product.imageUrl ? (
          // The name is right below, so the photo is decorative for screen readers.
          <img
            src={product.imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="size-3/4 rounded-xl bg-white object-contain p-3"
          />
        ) : (
          <span aria-hidden="true" className="text-4xl font-semibold text-muted-foreground">
            {initials(product.name)}
          </span>
        )}
        {offer?.priceSource === 'manual' && (
          <span className="absolute top-3 left-3 rounded-full border bg-background/85 px-2.5 py-1 text-xs font-medium">
            Price entered by you
          </span>
        )}
      </div>
      <div className="px-1 pt-3.5">
        <h3 className="font-medium tracking-tight">{product.name}</h3>
        {offer && (
          <p className="mt-0.5 text-sm text-muted-foreground">
            {offer.shop}
            {offer.country && (
              <span className="ml-1.5 rounded border px-1 py-px align-[1px] font-mono text-[0.625rem]">
                {offer.country}
              </span>
            )}
          </p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="font-mono text-xl font-medium tracking-tight">
            {offer?.price ? formatMoney(offer.price) : 'No price yet'}
          </p>
          <RemoveProductButton productId={product._id} name={product.name} />
        </div>
      </div>
    </li>
  )
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join('')
}
