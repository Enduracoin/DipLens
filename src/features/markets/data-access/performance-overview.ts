import type { AssetKey } from './approved-assets'
import type { ObservationBatch } from './scoped-observations'

export type PerformanceRow = { key: AssetKey; value: number | null }

// Accept only the already validated shared batch. Never fetch, merge or persist.
export function performanceOverview(batch: ObservationBatch | null, keys: readonly AssetKey[], now: number) {
  const current = batch && Number.isSafeInteger(now) && Number.isSafeInteger(batch.asOf) && batch.asOf % 3600 === 0 && batch.asOf <= now && Number.isSafeInteger(batch.authorizationExpiresAt) && now < batch.authorizationExpiresAt ? batch : null
  const rows: PerformanceRow[] = keys.map(key => {
    const o = current?.keys.includes(key) ? current.observations[key] : undefined
    const windows = o?.returns.filter(w => w.hours === 24) ?? []
    const w = windows.length === 1 ? windows[0] : undefined
    const value = w?.returnPct
    const valid = !!current && !!o && o.snapshot.mode === 'provider-data' && o.snapshot.asOf === current.asOf && o.snapshot.authorizationExpiresAt === current.authorizationExpiresAt && Number.isSafeInteger(o.snapshot.retrievedAt) && o.snapshot.retrievedAt >= current.asOf && o.snapshot.retrievedAt - current.asOf < 3600 && o.snapshot.retrievedAt <= now && now - o.snapshot.retrievedAt < 86400 && w?.startAt === current.asOf - 86400 && w.endAt === current.asOf && typeof value === 'number' && Number.isFinite(value) && value >= -100 && Math.abs(value - o.snapshot.change24hPct) <= 1e-9
    return { key, value: valid ? value : null }
  })
  // Stable ties preserve approved registry order; unavailable rows sort last.
  rows.sort((a, b) => a.value === null ? (b.value === null ? 0 : 1) : b.value === null ? -1 : a.value === b.value ? 0 : a.value > b.value ? -1 : 1)
  const available = rows.filter(r => r.value !== null).length
  const max = Math.max(0.01, ...rows.map(r => Math.abs(r.value ?? 0)))
  const unit = 10 ** Math.floor(Math.log10(max))
  const axis = [1, 2, 5, 10].map(n => n * unit).find(n => Number.isFinite(n) && n >= max) ?? max
  return { rows, available, axis, asOf: available && current ? current.asOf : null }
}

export function overviewBarWidth(value: number | null, axis: number): number | null {
  if (value === null || !Number.isFinite(value) || !Number.isFinite(axis) || axis <= 0 || Math.abs(value) > axis) return null
  return Math.abs(value) / axis * 100
}

export function formatOverviewReturn(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return 'Unavailable'
  return `${value > 0 ? '+' : ''}${Math.abs(value) > 0 && Math.abs(value) < .005 ? value.toPrecision(2) : value.toFixed(2)}%`
}
