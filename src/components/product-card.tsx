import { formatSize } from '../../convex/lib/sizes'
import { offerProblem } from '../../convex/lib/offerUpdates'
import { Link } from '@tanstack/react-router'
import type { FunctionReturnType } from 'convex/server'
import type { api } from '../../convex/_generated/api'
import { OfferStatusBadge } from '@/components/offer-status-badge'
import { PriceDelta } from '@/components/price-delta'
import { RemoveProductButton } from '@/components/remove-product-button'
import { Sparkline } from '@/components/sparkline'
import { formatMoney } from '@/lib/money'
import { isAtLowest, priceChange } from '@/lib/price-change'
import { lastPriceLabel } from '@/lib/price-updates'
import { cn } from '@/lib/utils'
import { ProductCategory } from '@/components/categories'
import { PriceUpdateLabel } from '@/components/price-update-label'
import { ProductImage } from '@/components/product-image'
import { MoveHandle, type ProductMover } from '@/components/move-product'

export type ListedProduct = FunctionReturnType<typeof api.products.list>[number]

// Variant A: a framed photo, name, the shop with the
// lowest price, that price in PLN (plus the original if foreign), its change, how it's kept
// up to date and a sparkline. An offer that can't be bought gets a badge and a grey photo.
export function ProductCard({ product, mover, categoryName = 'Uncategorized' }: { product: ListedProduct; mover: ProductMover; categoryName?: string }) {
  const offer = product.lowestOffer
  const problem = offer && offerProblem(offer)
  const change = priceChange(product)
  const foreign = offer?.price && offer.price.currency !== 'PLN' ? offer.price : undefined

  return (
    <li data-product={product._id} className={cn(
      'wishlist-card relative flex min-w-0 flex-col rounded-[20px] border p-[11px]',
      mover.lift?.product._id === product._id && 'wishlist-card-lifted',
      mover.marker?.productId === product._id && `wishlist-insert wishlist-insert-${mover.marker.side}`,
    )}>
      <div className={cn('wishlist-photo relative grid aspect-square place-items-center overflow-hidden rounded-2xl bg-muted', problem && 'wishlist-photo-dimmed')}>
        <ProductImage src={product.imageUrl} loading="lazy" className="wishlist-product-image absolute inset-0 size-full object-contain" />
        <div className="absolute top-3 right-16 left-3 flex flex-col items-start gap-1.5">
          {problem && <OfferStatusBadge problem={problem} />}
          {isAtLowest(product) && (
            <span className="wishlist-badge rounded-full border border-price-down/40 bg-background/85 px-2.5 py-1 text-xs font-medium text-price-down">
              <span aria-hidden="true">↓ </span>Lowest since added
            </span>
          )}
        </div>
        <MoveHandle product={product} mover={mover} />
      </div>
      {/* Covers the card rather than replacing it: the handle must stay mounted to keep the pointer. */}
      {mover.drag?.product._id === product._id && (
        <div aria-hidden="true" className="absolute -inset-px z-20 grid place-items-center rounded-[20px] border-2 border-dashed border-input bg-background p-4 text-center text-muted-foreground">
          Moving {product.name}
        </div>
      )}
      <div className="flex flex-1 flex-col px-1 pt-4">
        <h3 className="text-lg leading-snug font-medium tracking-tight">
          {/* Stretched link: the whole card opens the product page; Remove sits above it. */}
          <Link
            to="/products/$productId"
            params={{ productId: product._id }}
            className="after:absolute after:inset-0 after:rounded-[20px] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ring"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm text-primary">{categoryName}{product.size && ` · ${formatSize(product.size)}`}</p>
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
        <div className="mt-auto flex flex-col items-start gap-1 pt-5">
          <p className="tabular-nums text-2xl font-medium tracking-tight">
            {product.lowestPln !== undefined
              ? formatMoney({ amount: product.lowestPln, currency: 'PLN' })
              : offer?.price
                ? formatMoney(offer.price)
                : 'No price yet'}
            {foreign && <span className="ml-1.5 text-xs text-muted-foreground">{formatMoney(foreign)}</span>}
          </p>
          {change && product.history.length > 1 && <PriceDelta change={change} />}
          {product.inStockOffer && (
            <p className="mt-2 text-sm">
              In stock at {product.inStockOffer.shop} for <span className="font-medium tabular-nums">{formatMoney({ amount: product.inStockOffer.pln, currency: 'PLN' })}</span>
            </p>
          )}
          {/* A dead link is already named on the badge, so only the age of the price is left to say. */}
          {offer && (problem === 'gone'
            ? offer.price && <p className="mt-2 text-sm text-muted-foreground">{lastPriceLabel(offer)}</p>
            : <PriceUpdateLabel offer={offer} className="mt-4" />)}
        </div>
        <Sparkline
          values={product.history}
          className={cn(
            'mt-3 h-7 w-full',
            change?.direction === 'down' ? 'text-price-down' : change?.direction === 'up' ? 'text-price-up' : 'text-muted-foreground',
          )}
        />
        <div className="relative z-10 mt-3 flex flex-wrap justify-between gap-2">
          <ProductCategory productId={product._id} categoryId={product.categoryId} name={product.name} size={product.size} />
          <RemoveProductButton productId={product._id} name={product.name} />
        </div>
      </div>
    </li>
  )
}
