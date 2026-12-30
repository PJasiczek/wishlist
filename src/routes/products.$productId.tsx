import { formatSize } from '../../convex/lib/sizes'
import { offerProblem } from '../../convex/lib/offerUpdates'
import { useRef, useState } from 'react'
import { Link, createFileRoute, useNavigate } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { useAction } from 'convex/react'
import { ConvexError } from 'convex/values'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { OfferStatusBadge } from '@/components/offer-status-badge'
import { OffersList } from '@/components/offers-list'
import { PriceHistory } from '@/components/price-history'
import { RemoveProductButton } from '@/components/remove-product-button'
import { RenameProductButton } from '@/components/rename-product-button'
import { ReplaceLinkForm } from '@/components/replace-link-form'
import { Button } from '@/components/ui/button'
import { formatMoney } from '@/lib/money'
import { isAtLowest } from '@/lib/price-change'
import { lastPriceLabel } from '@/lib/price-updates'
import { cn } from '@/lib/utils'
import { ProductCategory } from '@/components/categories'
import { ProductImage } from '@/components/product-image'
import { TargetPriceForm } from '@/components/target-price-form'
import { ProductPhotoDialog } from '@/components/product-photo-dialog'

// Convex validates the id; an unknown or malformed one renders "not found" below.
const productQuery = (productId: string) => convexQuery(api.products.get, { productId: productId as Id<'products'> })

export const Route = createFileRoute('/products/$productId')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(productQuery(params.productId)),
  component: ProductPage,
})

function ProductPage() {
  const { productId } = Route.useParams()
  const { data: product } = useSuspenseQuery(productQuery(productId))
  const navigate = useNavigate()

  if (!product) {
    return (
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-4 py-16 sm:px-8">
        <h1 className="text-2xl font-semibold">Product not found</h1>
        <p className="mt-2 text-muted-foreground">It may have been removed.</p>
        <Link to="/" className="mt-4 inline-flex min-h-11 items-center underline">
          Back to your wishlist
        </Link>
      </main>
    )
  }

  const lowest = product.offers[0]
  const problem = lowest && offerProblem(lowest)
  const source = product.offers.find((offer) => offer.priceSource === 'page') ?? lowest
  const added = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(product._creationTime)

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-4 pt-6 pb-16 sm:px-8">
      <Link to="/" className="inline-flex min-h-11 items-center gap-1.5 text-sm">
        <span aria-hidden="true">←</span> Wishlist
      </Link>

      {/* Variant B (docs/design/2026-12-28-product-page): the photo stays while the details scroll.
          Short windows keep it in the flow, so Change photo is never cut off. */}
      <div className="mt-3 grid grid-cols-1 items-start gap-x-12 gap-y-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="[@media(min-width:48rem)_and_(min-height:46rem)]:sticky [@media(min-width:48rem)_and_(min-height:46rem)]:top-[108px]">
          <div className={cn('wishlist-photo relative grid aspect-[5/4] w-full place-items-center overflow-hidden rounded-3xl md:aspect-square md:max-h-[calc(100dvh-13rem)] md:min-h-60', problem && 'wishlist-photo-dimmed')}>
            <ProductImage src={product.imageUrl} className="wishlist-product-image absolute inset-0 size-full object-contain" />
            <div className="absolute top-4 left-4 flex flex-col items-start gap-1.5">
              {problem && <OfferStatusBadge problem={problem} />}
              {isAtLowest(product) && (
                <span className="wishlist-badge rounded-full border border-price-down/40 px-3 py-1 text-xs font-medium text-price-down">
                  <span aria-hidden="true">↓ </span>Lowest since added
                </span>
              )}
            </div>
          </div>
          <ProductPhotoDialog productId={product._id} name={product.name} hasPhoto={!!product.imageUrl} hasManualPhoto={!!product.photo} hasShopPhoto={!!product.shopImageUrl} />
        </div>

        <div className="min-w-0">
          <h1 className="text-3xl leading-tight font-semibold tracking-tight text-balance lg:text-5xl">{product.name}</h1>
          <p className="mt-2 tabular-nums text-xs text-muted-foreground">
            {product.ean ? `EAN ${product.ean} · ` : ''}added {added}
          </p>
          {product.size && <p className="mt-3 text-sm text-primary">{formatSize(product.size)}</p>}
          {product.description && (
            <>
              <p lang={product.descriptionLang} className="mt-5 max-w-prose">
                {product.description}
              </p>
              {source && <p className="mt-1 text-xs text-muted-foreground">Description from {source.shop}</p>}
            </>
          )}

          {/* Variant A (docs/design/2026-12-28-product-actions): one row, Remove last and quiet. */}
          <div className="mt-4 flex flex-wrap items-start gap-2">
            <RenameProductButton productId={product._id} name={product.name} />
            <ProductCategory productId={product._id} categoryId={product.categoryId} name={product.name} size={product.size} />
            <div className="lg:ml-auto">
              <RemoveProductButton quiet productId={product._id} name={product.name} onRemoved={() => void navigate({ to: '/' })} />
            </div>
          </div>

          {lowest && <PriceSummary product={product} />}
          <PriceHistory history={product.history} targetPln={product.targetPln} />
          <OffersList productId={product._id} offers={product.offers} />
        </div>
      </div>
    </main>
  )
}

type LoadedProduct = NonNullable<FunctionReturnType<typeof api.products.get>>

// The lowest price now, where it is, and the two things you can do about it. When the offer
// can't be bought, the shop link steps back and a dead link offers its repair instead.
function PriceSummary({ product }: { product: LoadedProduct }) {
  const checkNow = useAction(api.prices.checkNow)
  const [status, setStatus] = useState('')
  const [checking, setChecking] = useState(false)
  const [replacing, setReplacing] = useState(false)
  const shopRef = useRef<HTMLParagraphElement>(null)
  const lowest = product.offers[0]
  const problem = offerProblem(lowest)
  const dead = problem === 'gone'
  const canCheck = product.offers.some((offer) => offer.priceSource === 'page' && offerProblem(offer) !== 'gone')

  return (
    <div className="@container mt-6 border-y py-6">
      <div className="grid gap-x-8 gap-y-5 @xl:grid-cols-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2">
            <p className="tabular-nums break-words text-4xl font-medium tracking-tight">
              {lowest.pln !== undefined ? formatMoney({ amount: lowest.pln, currency: 'PLN' }) : 'No price yet'}
              {lowest.price && lowest.price.currency !== 'PLN' && (
                <span className="ml-2 text-base text-muted-foreground">{formatMoney(lowest.price)}</span>
              )}
            </p>
            {problem && <OfferStatusBadge problem={problem} />}
          </div>
          <p ref={shopRef} tabIndex={-1} className="mt-1 text-sm">
            {product.offers.length > 1 ? `Lowest of ${product.offers.length} shops, at ` : ''}
            {lowest.shop}
            {lowest.country ? ` · ${lowest.country}` : ''}
          </p>
          <p className="text-sm text-muted-foreground">
            Item price, shipping not included
            {lowest.priceSource === 'manual' && !dead ? ' · entered by you' : ''}
          </p>
          {dead && <p className="text-sm text-muted-foreground">{lowest.price && `${lastPriceLabel(lowest)}. `}Paste a new link to keep tracking it.</p>}
          {problem === 'out-of-stock' && lowest.priceSource === 'page' && lowest.state !== 'forbidden' && <p className="text-sm text-muted-foreground">We check this shop every day.</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {dead && !replacing && <Button onClick={() => setReplacing(true)}>Replace link<span className="sr-only"> to {lowest.shop}</span></Button>}
            <Button asChild variant={dead ? 'ghost' : problem ? 'outline' : 'default'}>
              <a href={lowest.url} target="_blank" rel="noopener noreferrer">
                {dead ? 'Open old link' : problem ? `Open ${lowest.shop}` : `Buy at ${lowest.shop}`} <span aria-hidden="true">↗</span>
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            </Button>
            {canCheck && (
              <Button
                variant="outline"
                disabled={checking}
                onClick={async () => {
                  setChecking(true)
                  setStatus('Checking prices…')
                  try {
                    await checkNow({ productId: product._id })
                    setStatus('Prices checked.')
                  } catch (error) {
                    setStatus(error instanceof ConvexError ? String(error.data) : 'Checking failed. Try again later.')
                  } finally {
                    setChecking(false)
                  }
                }}
              >
                Check prices now
              </Button>
            )}
          </div>
          {replacing && <ReplaceLinkForm offerId={lowest._id} name={lowest.shop} onDone={(message) => {
            setReplacing(false)
            setStatus(message)
            shopRef.current?.focus()
          }} onCancel={() => {
            setReplacing(false)
            shopRef.current?.focus()
          }} />}
          <p role="status" className="mt-2 text-sm empty:hidden">
            {status}
          </p>
        </div>
        <TargetPriceForm productId={product._id} targetPln={product.targetPln} lowestPln={product.lowestPln} />
      </div>
    </div>
  )
}
