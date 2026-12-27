import { useId, useRef, useState, type ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { useSuspenseQuery } from '@tanstack/react-query'
import { convexQuery } from '@convex-dev/react-query'
import { useMutation } from 'convex/react'
import type { FunctionReturnType } from 'convex/server'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { confirmedAt, toCheckReason } from '../../convex/lib/offerUpdates'
import { isSuspicious } from '../../convex/lib/priceAlert'
import { errorMessage } from '@/components/form-dialog'
import { ProductImage } from '@/components/product-image'
import { ReplaceLinkForm } from '@/components/replace-link-form'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { formatMoney } from '@/lib/money'
import { compareToSaved } from '@/lib/price-change'
import { daysAgo } from '@/lib/price-updates'

export const alertsQuery = convexQuery(api.updates.alerts, {})
export const watchedOffersQuery = convexQuery(api.updates.watchedOffers, {})

type Alert = FunctionReturnType<typeof api.updates.alerts>[number]
type WatchedOffer = FunctionReturnType<typeof api.updates.watchedOffers>[number]

const pln = (amount: number) => ({ amount, currency: 'PLN' })

// Variant A (docs/design/2026-12-27-price-alerts): what got cheaper, and which prices
// need a check by hand.
export function UpdatesPage() {
  return <>
    <h1 className="text-4xl font-semibold tracking-tight">Updates</h1>
    <PriceAlerts />
    <ToCheck />
  </>
}

function PriceAlerts() {
  const { data: alerts } = useSuspenseQuery(alertsQuery)
  const markSeen = useMutation(api.updates.markSeen)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [error, setError] = useState('')
  const fresh = alerts.filter((alert) => !alert.seen)
  const earlier = alerts.filter((alert) => alert.seen)
  return <section aria-labelledby="alerts-title" className="mt-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="alerts-title" ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight">
        Price alerts <span className="text-base font-normal text-muted-foreground">· {fresh.length} new</span>
      </h2>
      {fresh.length > 0 && <Button variant="outline" onClick={async () => {
        try {
          await markSeen({ upTo: fresh[0]._creationTime })
          setError('')
          headingRef.current?.focus() // the button is gone now
        } catch (error) { setError(errorMessage(error)) }
      }}>Mark all as seen</Button>}
    </div>
    {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
    {fresh.length > 0
      ? <AlertDays alerts={fresh} />
      : <p className="mt-3 text-muted-foreground">Nothing new. An alert appears when a price drops by 5% or more, reaches your target, or a product is back in stock.</p>}
    {earlier.length > 0 && <details className="mt-4">
      <summary className="min-h-11 py-2.5 font-medium">Earlier alerts <span className="text-sm text-muted-foreground">{earlier.length}</span></summary>
      <AlertDays alerts={earlier} />
    </details>}
  </section>
}

function AlertDays({ alerts }: { alerts: Alert[] }) {
  const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })
  const days = new Map<string, Alert[]>()
  for (const alert of alerts) {
    const day = format.format(alert._creationTime)
    days.set(day, [...(days.get(day) ?? []), alert])
  }
  return [...days].map(([day, items]) => <div key={day}>
    <h3 className="mt-4 mb-2 text-sm text-muted-foreground">{day}</h3>
    <ul>{items.map((alert) => <AlertRow key={alert._id} alert={alert} />)}</ul>
  </div>)
}

function AlertRow({ alert }: { alert: Alert }) {
  const { kind, previousPln } = alert
  const change = previousPln !== undefined && alert.pln !== undefined ? compareToSaved(pln(previousPln), pln(alert.pln)) : undefined
  const suspicious = previousPln !== undefined && alert.pln !== undefined && isSuspicious(previousPln, alert.pln)
  return <Row productId={alert.productId} name={alert.name} imageUrl={alert.imageUrl} details={<>
    <p className="text-sm text-muted-foreground">{alert.shop}</p>
    {kind === 'target' && <p className="text-sm text-price-down">Reached your target price</p>}
    {kind === 'stock' && <p className="text-sm text-price-down">Back in stock</p>}
    {suspicious && <p className="text-sm text-warning">Check this price. A drop this big is often a misread page.</p>}
  </>}>
    {alert.pln !== undefined && <div className="sm:text-right">
      <p className="text-lg font-medium whitespace-nowrap tabular-nums">{formatMoney(pln(alert.pln))}</p>
      {change && previousPln !== undefined && <p className="text-sm whitespace-nowrap">
        <span className="text-price-down"><span aria-hidden="true">▼ </span><span className="sr-only">Down </span>{change.percent}%</span>
        <span className="text-muted-foreground"> was {formatMoney(pln(previousPln))}</span>
      </p>}
    </div>}
  </Row>
}

function ToCheck() {
  const id = useId()
  const { data: offers } = useSuspenseQuery(watchedOffersQuery)
  const [now] = useState(() => Date.now())
  const [sort, setSort] = useState<'oldest' | 'shop'>('oldest')
  const [status, setStatus] = useState('')
  const headingRef = useRef<HTMLHeadingElement>(null)
  const items = offers
    .flatMap((offer) => {
      const reason = toCheckReason(offer, now)
      return reason ? [{ offer, reason }] : []
    })
    .sort((a, b) => (sort === 'shop' ? a.offer.shop.localeCompare(b.offer.shop) : 0) || (confirmedAt(a.offer) ?? 0) - (confirmedAt(b.offer) ?? 0))
  return <section aria-labelledby={`${id}-title`} className="mt-14">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id={`${id}-title`} ref={headingRef} tabIndex={-1} className="text-2xl font-semibold tracking-tight">
        To check <span className="text-base font-normal text-muted-foreground">· {items.length}</span>
      </h2>
      {items.length > 1 && <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <label htmlFor={`${id}-sort`}>Sort</label>
        <Select value={sort} onValueChange={(value) => setSort(value === 'shop' ? 'shop' : 'oldest')}>
          <SelectTrigger id={`${id}-sort`} className="wishlist-sort rounded-full bg-card font-medium text-foreground"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="oldest">Oldest first</SelectItem>
            <SelectItem value="shop">By shop</SelectItem>
          </SelectContent>
        </Select>
      </div>}
    </div>
    <p className="mt-2 text-sm text-muted-foreground">
      {items.length > 0 ? 'Open the shop, then click Add to Wishlist in your bookmarks bar.' : 'Every price is up to date.'}
    </p>
    <p role="status" className="mt-2 text-sm empty:hidden">{status}</p>
    <ul className="mt-3">
      {items.map(({ offer, reason }) => <CheckRow key={offer._id} offer={offer} reason={reason} now={now} onReplaced={(message) => {
        setStatus(message)
        headingRef.current?.focus() // the row may be gone now
      }} />)}
    </ul>
  </section>
}

function CheckRow({ offer, reason, now, onReplaced }: {
  offer: WatchedOffer; reason: NonNullable<ReturnType<typeof toCheckReason>>; now: number; onReplaced: (message: string) => void
}) {
  const [replacing, setReplacing] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const confirmed = confirmedAt(offer)
  const why = {
    gone: 'Link no longer works',
    failed: "We couldn't read this shop 3 times in a row",
    old: confirmed === undefined ? 'Not checked for a long time' : `Checked ${daysAgo(confirmed, now)}`,
  }[reason]
  return <Row productId={offer.productId} name={offer.name} imageUrl={offer.imageUrl} details={<>
    <p className="text-sm text-muted-foreground">{offer.shop}{offer.price && ` · ${formatMoney(offer.price)}`}</p>
    <p className="text-sm text-warning">{why}</p>
  </>} below={replacing && <ReplaceLinkForm offerId={offer._id} name={offer.name} onDone={(message) => {
    setReplacing(false)
    onReplaced(message)
  }} onCancel={() => {
    setReplacing(false)
    buttonRef.current?.focus()
  }} />}>
    {reason === 'gone'
      ? <Button ref={buttonRef} variant="outline" aria-expanded={replacing} onClick={() => setReplacing(true)}>Replace link<span className="sr-only"> for {offer.name}</span></Button>
      : <Button asChild variant="outline"><a href={offer.url} target="_blank" rel="noopener noreferrer">
        Open shop <span aria-hidden="true">↗</span><span className="sr-only">for {offer.name} (opens in a new tab)</span>
      </a></Button>}
  </Row>
}

function Row({ productId, name, imageUrl, details, children, below }: {
  productId: Id<'products'>; name: string; imageUrl?: string; details: ReactNode; children: ReactNode; below?: ReactNode
}) {
  return <li className="border-t py-3">
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <div className="wishlist-photo relative size-16 shrink-0 overflow-hidden rounded-xl bg-muted">
        {imageUrl && <ProductImage src={imageUrl} loading="lazy" className="wishlist-product-image absolute inset-0 size-full object-contain" />}
      </div>
      <div className="min-w-0 flex-[1_1_12rem]">
        <Link to="/products/$productId" params={{ productId }} className="inline-flex min-h-6 items-center font-medium hover:underline">{name}</Link>
        {details}
      </div>
      {children}
    </div>
    {below}
  </li>
}
