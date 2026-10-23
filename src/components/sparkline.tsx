// A tiny step line of recent prices. Decorative: the price and the change next to it say
// the same thing in text.
export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null
  const min = Math.min(...values)
  const range = Math.max(...values) - min || 1
  const y = (value: number) => 26 - ((value - min) / range) * 24
  const step = 100 / (values.length - 1)
  const points = values.flatMap((value, i) => {
    const point = `${i * step},${y(value)}`
    return i === 0 ? [point] : [`${i * step},${y(values[i - 1])}`, point]
  })

  return (
    <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true" className={className}>
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
