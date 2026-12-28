// Scale helpers for the price history chart. Pure, so the geometry is unit-tested.

/** Round tick values covering [min, max], e.g. 1150–1460 → [1100, 1200, 1300, 1400, 1500]. */
export function niceTicks(min: number, max: number, target = 4): number[] {
  if (min === max) {
    const pad = Math.max(Math.abs(min) * 0.05, 1)
    return niceTicks(min - pad, max + pad, target)
  }
  const raw = (max - min) / target
  const magnitude = 10 ** Math.floor(Math.log10(raw))
  const step = ([1, 2, 5, 10].find((m) => m * magnitude >= raw) ?? 10) * magnitude
  const ticks: number[] = []
  // Step up from below the minimum until a tick reaches the maximum.
  for (let t = Math.floor(min / step) * step; ; t += step) {
    ticks.push(Math.round(t * 1e6) / 1e6)
    if (t >= max) return ticks
  }
}

/** Y-axis ticks for the prices on the chart, stretched to keep the target price in view. */
export function priceTicks(prices: number[], target?: number): number[] {
  const shown = target === undefined ? prices : [...prices, target]
  return niceTicks(Math.min(...shown), Math.max(...shown))
}

/** Maps a value from [domainMin, domainMax] onto [rangeMin, rangeMax]. */
export function scale(domainMin: number, domainMax: number, rangeMin: number, rangeMax: number) {
  const span = domainMax - domainMin || 1
  return (value: number) => rangeMin + ((value - domainMin) / span) * (rangeMax - rangeMin)
}

/**
 * SVG path for a step line: each price holds until the next check changes it, and the last
 * one runs on to `endX`. Points must be sorted by x.
 */
export function stepPath(points: { x: number; y: number }[], endX: number): string {
  if (points.length === 0) return ''
  const [first, ...rest] = points
  return `M${first.x} ${first.y}` + rest.map((p) => `H${p.x}V${p.y}`).join('') + `H${endX}`
}

/** First day of each month between two times, at least `gap` ms from both ends and from each other. */
export function monthStarts(from: number, to: number, gap: number): number[] {
  const starts: number[] = []
  const month = new Date(from)
  month.setDate(1)
  month.setHours(0, 0, 0, 0)
  for (month.setMonth(month.getMonth() + 1); month.getTime() <= to - gap; month.setMonth(month.getMonth() + 1)) {
    if (month.getTime() - (starts.at(-1) ?? from) >= gap) starts.push(month.getTime())
  }
  return starts
}
