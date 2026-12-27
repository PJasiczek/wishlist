const MIN_DROP = 0.05
const SUSPICIOUS_DROP = 0.5

/** The alert a new lowest price deserves, if any. Reaching the target wins over a plain drop. */
export function priceAlert(previousPln: number | undefined, pln: number, targetPln?: number): 'target' | 'drop' | undefined {
  if (previousPln === undefined || pln >= previousPln) return undefined
  if (targetPln !== undefined && pln <= targetPln && previousPln > targetPln) return 'target'
  return dropShare(previousPln, pln) >= MIN_DROP ? 'drop' : undefined
}

/** A price that halves overnight is more often a misread page than a sale. */
export const isSuspicious = (previousPln: number, pln: number) => dropShare(previousPln, pln) >= SUSPICIOUS_DROP

const dropShare = (previousPln: number, pln: number) => (previousPln - pln) / previousPln
