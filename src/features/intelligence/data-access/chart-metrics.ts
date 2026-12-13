import type { Row } from './comparison'

// Use one symmetric scale for every available timeframe in this observation pair.
export function comparisonAxis(rows: readonly Row[]): number {
  let max = 0.01
  for (const row of rows) {
    for (const value of [row.skr, row.sol]) {
      if (typeof value === 'number' && Number.isFinite(value)) max = Math.max(max, Math.abs(value))
    }
  }
  const unit = 10 ** Math.floor(Math.log10(max))
  const next = [1, 2, 5, 10].map(n => n * unit).find(n => Number.isFinite(n) && n >= max)
  return next ?? max
}

export function returnBarWidth(value: number | null, axis: number): number | null {
  if (value === null || !Number.isFinite(value) || !Number.isFinite(axis) || axis <= 0 || Math.abs(value) > axis) return null
  return Math.abs(value) / axis * 100
}
