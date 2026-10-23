import { Link } from '@tanstack/react-router'
import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'
import { PriceDelta } from '@/components/price-delta'
import { RemoveProductButton } from '@/components/remove-product-button'
import { Sparkline } from '@/components/sparkline'
import { formatMoney } from '@/lib/money'
import { isAtLowest, priceChange } from '@/lib/price-change'
import { cn } from '@/lib/utils'

export type ListedProduct = FunctionReturnType<typeof api.products.list>[number]

// One product in the gallery (variant A2): photo on a lit tile, name, the shop with the
// lowest price, that price in PLN (plus the original if foreign), its change and a sparkline.
export function ProductCard({ product }: { product: ListedProduct }) {
  const offer = product.lowestOffer
  const change = priceChange(product)
  const foreign = offer?.price && offer.price.currency !== 'PLN' ? offer.price : undefined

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
            className="absolute inset-[12.5%] size-3/4 rounded-xl bg-white object-contain p-3"
          />
        ) : (
          <span aria-hidden="true" className="text-4xl font-semibold text-muted-foreground">
            {initials(product.name)}
          </span>
        )}
        <div className="absolute top-3 left-3 flex flex-col items-start gap-1.5">
          {isAtLowest(product) && (
            <span className="rounded-full border border-price-down/40 bg-background/85 px-2.5 py-1 text-xs font-medium text-price-down">
              <span aria-hidden="true">↓ </span>Lowest since added
            </span>
          )}
          {offer?.priceSource === 'manual' && (
            <span className="rounded-full border bg-background/85 px-2.5 py-1 text-xs font-medium">
              Price entered by you
            </span>
          )}
        </div>
      </div>
      <div className="px-1 pt-3.5">
        <h3 className="font-medium tracking-tight">
          {/* Stretched link: the whole card opens the product page; Remove sits above it. */}
          <Link
            to="/products/$productId"
            params={{ productId: product._id }}
            className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
          >
            {product.name}
          </Link>
        </h3>
        {offer && (
          <p className="mt-0.5 text-sm text-muted-foreground">
            {product.shopCount > 1 ? `Lowest of ${product.shopCount} shops · ` : ''}
            {offer.shop}
            {offer.country && (
              <span className="ml-1.5 rounded border px-1 py-px align-[1px] font-semibold tracking-wide text-[0.625rem]">
                {offer.country}
              </span>
            )}
          </p>
        )}
        <div className="mt-2.5 flex items-baseline justify-between gap-2">
          <p className="tabular-nums text-xl font-medium tracking-tight">
            {product.lowestPln !== undefined
              ? formatMoney({ amount: product.lowestPln, currency: 'PLN' })
              : offer?.price
                ? formatMoney(offer.price)
                : 'No price yet'}
            {foreign && <span className="ml-1.5 text-xs text-muted-foreground">{formatMoney(foreign)}</span>}
          </p>
          {change && product.history.length > 1 && <PriceDelta change={change} />}
        </div>
        <Sparkline
          values={product.history}
          className={cn(
            'mt-2 h-6 w-full',
            change?.direction === 'down' ? 'text-price-down' : change?.direction === 'up' ? 'text-price-up' : 'text-muted-foreground',
          )}
        />
        <div className="relative z-10 mt-1 flex justify-end">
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
