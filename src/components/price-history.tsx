import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { PriceDelta } from '@/components/price-delta'
import { Disclosure } from '@/components/ui/disclosure'
import { monthStarts, priceTicks, scale, stepPath } from '@/lib/chart'
import { formatMoney } from '@/lib/money'
import { priceChange } from '@/lib/price-change'
import { cn } from '@/lib/utils'

export type HistoryPoint = { checkedAt: number; pln: number; shop?: string }

const RANGES = [
  { key: '30d', label: '30 days', days: 30 },
  { key: '90d', label: '90 days', days: 90 },
  { key: 'all', label: 'All', days: Infinity },
] as const
type RangeKey = (typeof RANGES)[number]['key']

const DAY_MS = 24 * 60 * 60 * 1000
const H = 240
const PAD = { top: 16, right: 16, bottom: 28, left: 56 }

const pln = (amount: number) => formatMoney({ amount, currency: 'PLN' })
const shortDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

// "Price history" on the product page: range toggle, lowest/highest/change (one sentence
// while the price has never moved), a step chart of the lowest price per check, and the same
// data as a table for keyboard and screen reader users. The hover readout is extra, never the only way to get a value.
export function PriceHistory({ history, targetPln }: { history: HistoryPoint[]; targetPln?: number }) {
  const titleId = useId()
  const [range, setRange] = useState<RangeKey>('90d')
  const days = RANGES.find((r) => r.key === range)?.days ?? Infinity
  const now = history.at(-1)?.checkedAt ?? 0
  const points = useMemo(() => {
    const from = now - days * DAY_MS
    // Keep the price that was in force when the range starts, so the line doesn't begin mid-air.
    const before = history.filter((p) => p.checkedAt < from).at(-1)
    const inside = history.filter((p) => p.checkedAt >= from)
    return before ? [{ ...before, checkedAt: from }, ...inside] : inside
  }, [history, days, now])

  const lowest = points.reduce<HistoryPoint | undefined>((m, p) => (!m || p.pln < m.pln ? p : m), undefined)
  const highest = points.reduce<HistoryPoint | undefined>((m, p) => (!m || p.pln > m.pln ? p : m), undefined)
  const neverMoved = history.every((p) => p.pln === history[0].pln)
  const change = history.length > 1 ? priceChange({ firstPln: history[0].pln, lowestPln: history.at(-1)?.pln }) : undefined

  return (
    <section aria-labelledby={titleId} className="mt-8 border-b pb-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-xl font-semibold tracking-tight">
          Price history
        </h2>
        <div role="group" aria-label="Range" className="inline-flex rounded-full bg-muted p-1">
          {RANGES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={range === r.key}
              onClick={() => setRange(r.key)}
              className={cn(
                'h-11 min-w-16 rounded-full px-4 text-sm font-medium',
                range === r.key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {lowest && neverMoved && (
        <p className="mb-4 text-sm">
          {history.length > 1 && <span className="font-medium">No change since added. </span>}
          <span className="text-muted-foreground">{pln(lowest.pln)} since {longDate.format(history[0].checkedAt)}.</span>
        </p>
      )}
      {lowest && highest && !neverMoved && (
        <dl className="mb-4 flex flex-wrap gap-10">
          <Stat label="Lowest" value={pln(lowest.pln)} note={`${shortDate.format(lowest.checkedAt)}${lowest.shop ? `, ${lowest.shop}` : ''}`} />
          <Stat label="Highest" value={pln(highest.pln)} note={`${shortDate.format(highest.checkedAt)}${highest.shop ? `, ${highest.shop}` : ''}`} />
          {change && (
            <div>
              <dt className="text-sm text-muted-foreground">Since added</dt>
              <dd className="mt-0.5">
                <PriceDelta change={change} className="text-lg" />
              </dd>
              <dd className="text-xs text-muted-foreground">
                {change.direction === 'flat' ? 'Same price' : `${pln(Math.abs(change.difference))} ${change.direction === 'down' ? 'less' : 'more'}`}
              </dd>
            </div>
          )}
        </dl>
      )}

      {points.length < 2 ? (
        <p className="rounded-2xl border border-dashed px-6 py-10 text-center text-sm text-muted-foreground">
          The chart appears after the next daily price check.
        </p>
      ) : (
        <Chart points={points} end={now} targetPln={targetPln} />
      )}

      <Disclosure className="mt-3" label="Show data as a table">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th scope="col" className="border-b py-2 pr-2 font-medium">Checked</th>
              <th scope="col" className="border-b py-2 pr-2 font-medium">Shop</th>
              <th scope="col" className="border-b py-2 text-right font-medium">Lowest price</th>
            </tr>
          </thead>
          <tbody>
            {[...history].reverse().map((p) => (
              <tr key={p.checkedAt}>
                <td className="border-b py-2 pr-2">{longDate.format(p.checkedAt)}</td>
                <td className="border-b py-2 pr-2">{p.shop ?? 'Removed shop'}</td>
                <td className="border-b py-2 text-right tabular-nums">{pln(p.pln)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Disclosure>
    </section>
  )
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 tabular-nums text-lg font-medium">{value}</dd>
      <dd className="text-xs text-muted-foreground">{note}</dd>
    </div>
  )
}

function Chart({ points, end, targetPln }: { points: HistoryPoint[]; end: number; targetPln?: number }) {
  const [hover, setHover] = useState<HistoryPoint>()
  const [W, setW] = useState(660)
  const boxRef = useRef<HTMLDivElement>(null)

  // Draw at the real width, so labels keep their size on a phone instead of shrinking with the chart.
  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    const observer = new ResizeObserver(([entry]) => setW(Math.max(240, Math.round(entry.contentRect.width))))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  const ticks = priceTicks(points.map((p) => p.pln), targetPln)
  const x = scale(points[0].checkedAt, end, PAD.left, W - PAD.right)
  const y = scale(ticks[0], ticks.at(-1) ?? ticks[0], H - PAD.bottom, PAD.top)
  const line = stepPath(points.map((p) => ({ x: x(p.checkedAt), y: y(p.pln) })), x(end))
  const first = points[0]
  // Labels are at least 56 units apart, so months never run into the first and last date.
  const months = monthStarts(first.checkedAt, end, scale(0, W - PAD.left - PAD.right, 0, end - first.checkedAt)(56))
  const last = points.at(-1) ?? first

  return (
    <div ref={boxRef} className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Lowest price from ${pln(first.pln)} on ${longDate.format(first.checkedAt)} to ${pln(last.pln)} on ${longDate.format(last.checkedAt)}.${targetPln === undefined ? '' : ` Target price ${pln(targetPln)}.`} Data in the table below.`}
        className="block h-auto w-full"
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect()
          const time = scale(PAD.left, W - PAD.right, first.checkedAt, end)(((event.clientX - box.left) / box.width) * W)
          setHover(points.filter((p) => p.checkedAt <= time).at(-1))
        }}
        onPointerLeave={() => setHover(undefined)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="stroke-border" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end" className="fill-muted-foreground tabular-nums text-xs">
              {Math.round(t / 100).toLocaleString('pl-PL')}
            </text>
          </g>
        ))}
        <text x={PAD.left} y={H - 8} className="fill-muted-foreground tabular-nums text-xs">
          {shortDate.format(first.checkedAt)}
        </text>
        <text x={W - PAD.right} y={H - 8} textAnchor="end" className="fill-muted-foreground tabular-nums text-xs">
          {shortDate.format(end)}
        </text>
        {months.map((m) => (
          <text key={m} x={x(m)} y={H - 8} textAnchor="middle" className="fill-muted-foreground tabular-nums text-xs">
            {new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(m)}
          </text>
        ))}
        <path d={`${line}V${H - PAD.bottom}H${PAD.left}Z`} className="fill-primary/10" />
        <path d={line} fill="none" strokeWidth="2" strokeLinejoin="round" className="stroke-primary" />
        {targetPln !== undefined && (
          <g>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(targetPln)} y2={y(targetPln)} strokeWidth="1.5" strokeDasharray="5 4" className="stroke-foreground" />
            {/* The outline keeps the label readable where it crosses a grid or price line. */}
            <text x={PAD.left + 8} y={y(targetPln) - 7} strokeWidth="4" paintOrder="stroke" className="fill-foreground stroke-background text-xs font-medium">
              Target {pln(targetPln)}
            </text>
          </g>
        )}
        <circle cx={x(end)} cy={y(last.pln)} r="4.5" strokeWidth="2" className="fill-primary stroke-background" />
        {hover && (
          <line
            x1={x(hover.checkedAt)}
            x2={x(hover.checkedAt)}
            y1={PAD.top}
            y2={H - PAD.bottom}
            strokeDasharray="3 3"
            className="stroke-muted-foreground"
          />
        )}
      </svg>
      {hover && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-[120%] rounded-lg bg-foreground px-2.5 py-1.5 text-xs whitespace-nowrap text-background"
          style={{ left: `${(x(hover.checkedAt) / W) * 100}%`, top: `${(y(hover.pln) / H) * 100}%` }}
        >
          {shortDate.format(hover.checkedAt)} · <b className="tabular-nums font-medium">{pln(hover.pln)}</b>
        </div>
      )}
    </div>
  )
}
