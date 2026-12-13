import type { AssetKey } from '../../markets/data-access/approved-assets'
import type { ObservationBatch } from '../../markets/data-access/scoped-observations'
import type { Observation } from '../../intelligence/data-access/comparison'

export type MarketAlert = Readonly<{ asset: AssetKey; kind: 'decline' | 'rise' | 'volume' | 'recovery'; value: number; asOf: number; volumeUsd: number | null }>
type Validate = (observation: Observation, key: AssetKey, now: number) => boolean
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

// Descriptive rules on one authorized, aligned batch. No notification history or network access.
export function deriveMarketAlerts(batch: ObservationBatch | null, keys: readonly AssetKey[], now: number, validate: Validate) {
  const alerts: MarketAlert[] = []
  const unique = [...new Set(keys)]
  const empty = { alerts, priceCoverage: 0, volumeCoverage: 0, observed: 0, total: unique.length, asOf: null as number | null, historical: false }
  if (!batch || !Number.isSafeInteger(now) || !Number.isSafeInteger(batch.asOf) || batch.asOf % 3600 !== 0 || batch.asOf > now || !Number.isSafeInteger(batch.authorizationExpiresAt) || now >= batch.authorizationExpiresAt || batch.keys.length < 1 || batch.keys.length > 5 || new Set(batch.keys).size !== batch.keys.length || Object.keys(batch.observations).length !== batch.keys.length || !batch.keys.every(key => {
    const o = batch.observations[key]
    return unique.includes(key) && !!o && validate(o, key, now) && o.snapshot.mode === 'provider-data' && o.snapshot.asOf === batch.asOf && o.snapshot.authorizationExpiresAt === batch.authorizationExpiresAt && Number.isSafeInteger(o.snapshot.retrievedAt) && o.snapshot.retrievedAt >= batch.asOf && o.snapshot.retrievedAt - batch.asOf < 3600 && o.snapshot.retrievedAt <= now && now - o.snapshot.retrievedAt < 86400
  })) return empty
  let priceCoverage = 0, volumeCoverage = 0
  for (const key of unique) {
    if (!batch.keys.includes(key)) continue
    const o = batch.observations[key]!
    const s = o.snapshot
    const volumeUsd = finite(s.volume24hUsd) && s.volume24hUsd >= 0 ? s.volume24hUsd : null
    const add = (kind: MarketAlert['kind'], value: number) => alerts.push({ asset: key, kind, value, asOf: batch.asOf, volumeUsd })
    const windows = o.returns.filter(w => w.hours === 24)
    const w = windows.length === 1 ? windows[0] : undefined
    const value = w?.returnPct
    if (w?.startAt === batch.asOf - 86400 && w.endAt === batch.asOf && finite(value) && value >= -100 && finite(s.change24hPct) && Math.abs(value - s.change24hPct) <= 1e-9) {
      priceCoverage++
      if (value <= -8 + 1e-9) {
        add('decline', value)
        if (s.rebound === 'observed' && finite(s.change3hPct) && s.change3hPct >= 2 - 1e-9 && finite(s.bounceFrom24hClosingLowPct) && s.bounceFrom24hClosingLowPct >= 3 - 1e-9) add('recovery', s.bounceFrom24hClosingLowPct)
      } else if (value >= 8 - 1e-9) add('rise', value)
    }
    if (finite(s.relativeVolume) && s.relativeVolume >= 0 && volumeUsd !== null) {
      volumeCoverage++
      if (s.relativeVolume >= 2) add('volume', s.relativeVolume)
    }
  }
  return { alerts, priceCoverage, volumeCoverage, observed: batch.keys.length, total: unique.length, asOf: batch.asOf, historical: batch.asOf < Math.floor(now / 3600) * 3600 }
}
