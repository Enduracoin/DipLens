import type { AssetKey } from '../../markets/data-access/approved-assets'
import type { PreviewSnapshot } from '../../markets/data-access/client'

export const HOURS = [1, 3, 6, 12, 24, 48] as const
export const PERIODS = ['m5', 'm15', 'm30', 'h1', 'h6', 'h24'] as const
export type Hours = typeof HOURS[number]
export type Period = typeof PERIODS[number]
export type ReturnWindow = { hours: Hours; startAt: number; endAt: number; returnPct: number | null }
export type Participation = { period: Period; buys: number | null; sells: number | null; tradeCount: number | null; uniqueWallets: number | null; volumeUsd: number | null }
export type HourlyReturn = { startAt: number; endAt: number; returnPct: number | null }
export type Observation = { hourlyReturns?: HourlyReturn[] | null; snapshot: PreviewSnapshot; returns: ReturnWindow[]; participation: { requestStartedAt: number; windows: Participation[] } | null }
// skr/sol are legacy positional slots (first/second), not identity assertions.
export type Comparison = { skr: Observation; sol: Observation; left?: AssetKey; right?: AssetKey }
export type Row = { hours: Hours; startAt: number; endAt: number; skr: number | null; sol: number | null; difference: number | null; leader: AssetKey | 'Tie' | 'Unavailable' }

const record = (x: unknown): Record<string, unknown> => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw Error('Invalid comparative data')
  return x as Record<string, unknown>
}
const count = (v: unknown): number | null => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : null
const dollars = (v: unknown): number | null => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null
const pct = (v: unknown): number | null => v === null ? null : typeof v === 'number' && Number.isFinite(v) && v >= -100 ? v : (() => { throw Error('Invalid return') })()

// Call only after the existing native decoder validates asset identity, mode, attribution and time.
export function decodeComparisonFields(raw: unknown, snapshot: PreviewSnapshot): Observation {
  if (snapshot.mode !== 'provider-data') throw Error('Provider observation required')
  const market = record(record(raw).market)
  const event = record(market.event)
  if (event.asOf !== snapshot.asOf || market.retrievedAt !== snapshot.retrievedAt || market.assetId !== snapshot.assetId || market.pool !== snapshot.pool || market.side !== snapshot.side) throw Error('Mismatched observation')
  const list = event.returns
  if (!Array.isArray(list) || list.length !== HOURS.length) throw Error('Return windows unavailable')
  const returns = HOURS.map(hours => {
    const matches = list.filter(x => record(x).hours === hours)
    if (matches.length !== 1) throw Error('Duplicate or missing return window')
    const w = record(matches[0])
    if (w.startAt !== snapshot.asOf - hours * 3600 || w.endAt !== snapshot.asOf) throw Error('Invalid time alignment')
    const returnPct = pct(w.returnPct)
    if (returnPct !== null && hours === 3 && Math.abs(returnPct - snapshot.change3hPct) > 1e-9) throw Error('Inconsistent return')
    if (returnPct !== null && hours === 24 && Math.abs(returnPct - snapshot.change24hPct) > 1e-9) throw Error('Inconsistent return')
    return { hours, startAt: snapshot.asOf - hours * 3600, endAt: snapshot.asOf, returnPct }
  })
  let participation: Observation['participation'] = null
  try {
    const p = record(market.participation)
    if (p.basis !== 'provider-rolling' || p.observationEndsAt !== null || p.requestStartedAt !== snapshot.retrievedAt || !Array.isArray(p.windows) || p.windows.length !== PERIODS.length) throw Error('Participation unavailable')
    const list = p.windows
    const windows = PERIODS.map(period => {
      const matches = list.filter(x => record(x).period === period)
      if (matches.length !== 1) throw Error('Invalid participation window')
      const w = record(matches[0]), buys = count(w.buys), sells = count(w.sells)
      const total = buys !== null && sells !== null && Number.isSafeInteger(buys + sells) && w.tradeCount === buys + sells ? buys + sells : null
      const unique = count(w.uniqueWallets)
      return { period, buys, sells, tradeCount: total, uniqueWallets: unique !== null && (total === null || unique <= total) ? unique : null, volumeUsd: dollars(w.volumeUsd) }
    })
    participation = { requestStartedAt: snapshot.retrievedAt, windows }
  } catch { /* Optional metadata must not turn unknown into zero. */ }
  // Optional for backwards compatibility with the qualified v0.0.8 backend.
  // Reject the entire history on malformed alignment; never synthesize points.
  let hourlyReturns: HourlyReturn[] | null = null
  try {
    const history = event.hourlyReturns
    if (!Array.isArray(history) || history.length !== 48) throw Error('History unavailable')
    const parsed = history.map((item, i) => {
      const w = record(item), endAt = snapshot.asOf - (47 - i) * 3600
      if (w.startAt !== endAt - 3600 || w.endAt !== endAt) throw Error('Invalid hourly history')
      return { startAt: endAt - 3600, endAt, returnPct: pct(w.returnPct) }
    })
    if (parsed[47].returnPct !== returns[0].returnPct) throw Error('Inconsistent latest return')
    hourlyReturns = parsed
  } catch { /* History is optional; other validated views remain available. */ }
  return { snapshot, returns, participation, hourlyReturns }
}

export function retained(s: PreviewSnapshot, now: number): boolean {
  return s.mode === 'provider-data' && Number.isSafeInteger(now) && Number.isSafeInteger(s.retrievedAt) && Number.isSafeInteger(s.asOf) && s.asOf % 3600 === 0 && s.asOf <= s.retrievedAt && s.retrievedAt - s.asOf < 3600 && s.retrievedAt <= now && now - s.retrievedAt < 86400 && s.authorizationExpiresAt !== null && Number.isSafeInteger(s.authorizationExpiresAt) && now < s.authorizationExpiresAt
}

export function fresh(s: PreviewSnapshot, now: number): boolean {
  return s.mode === 'provider-data' && Number.isSafeInteger(now) && s.retrievedAt <= now && s.authorizationExpiresAt !== null && Number.isSafeInteger(s.authorizationExpiresAt) && now < s.authorizationExpiresAt && s.asOf === Math.floor(now / 3600) * 3600
}

export function comparisonRows(pair: Comparison, now: number): Row[] | null {
  const { skr, sol } = pair
  if ((pair.left !== undefined || pair.right !== undefined) && (!pair.left || !pair.right || pair.left === pair.right)) return null
  if (!retained(skr.snapshot, now) || !retained(sol.snapshot, now) || skr.snapshot.asOf !== sol.snapshot.asOf || skr.snapshot.assetId === sol.snapshot.assetId || skr.snapshot.authorizationExpiresAt !== sol.snapshot.authorizationExpiresAt) return null
  const endAt = skr.snapshot.asOf
  return HOURS.map(hours => {
    const startAt = endAt - hours * 3600
    const a = skr.returns.find(w => w.hours === hours && w.startAt === startAt && w.endAt === endAt)?.returnPct ?? null
    const b = sol.returns.find(w => w.hours === hours && w.startAt === startAt && w.endAt === endAt)?.returnPct ?? null
    const delta = a !== null && b !== null ? a - b : null
    const difference = delta !== null && Number.isFinite(delta) ? delta : null
    const leader = difference === null ? 'Unavailable' : Math.abs(difference) < 1e-9 ? 'Tie' : difference > 0 ? (pair.left ?? 'SKR') : (pair.right ?? 'SOL')
    return { hours, startAt, endAt, skr: a, sol: b, difference, leader }
  })
}
export function leadership(rows: Row[]): string {
  const leaders = new Set(rows.map(r => r.leader).filter(x => x !== 'Tie' && x !== 'Unavailable'))
  if (leaders.size === 2) return 'Relative leadership diverges across the available durations. This does not establish a reversal over time or capital rotation.'
  if (leaders.size === 1) return `${[...leaders][0]} leads the available non-tied durations. This describes past returns, not future performance.`
  return 'No distinct relative leader established.'
}

// No second request after cancellation or expiration of the first observation.
export async function collectComparison(load: (key: 'SKR' | 'SOL', signal: AbortSignal) => Promise<Observation>, signal: AbortSignal, clock: () => number): Promise<Comparison> {
  if (signal.aborted) throw Error('Canceled')
  const skr = await load('SKR', signal)
  if (signal.aborted || !fresh(skr.snapshot, clock())) throw Error('Expired or canceled')
  const sol = await load('SOL', signal)
  const pair = { skr, sol }
  if (signal.aborted || !fresh(skr.snapshot, clock()) || !fresh(sol.snapshot, clock()) || !comparisonRows(pair, clock())) throw Error('Observations do not align')
  return pair
}


export type EvolutionPoint = { startAt: number; endAt: number; skr: number | null; sol: number | null; difference: number | null; leader: Row['leader'] }
export function evolutionRows(pair: Comparison, now: number): EvolutionPoint[] | null {
  if (!comparisonRows(pair, now)) return null
  const a = pair.skr.hourlyReturns, b = pair.sol.hourlyReturns
  if (!a || !b || a.length !== 48 || b.length !== 48) return null
  const end = pair.skr.snapshot.asOf
  const valid = (v: number | null) => v === null || (Number.isFinite(v) && v >= -100)
  const rows: EvolutionPoint[] = []
  for (let i = 0; i < 48; i++) {
    const endAt = end - (47-i)*3600, startAt = endAt-3600
    if (a[i].startAt !== startAt || b[i].startAt !== startAt || a[i].endAt !== endAt || b[i].endAt !== endAt || !valid(a[i].returnPct) || !valid(b[i].returnPct)) return null
    const skr = a[i].returnPct, sol = b[i].returnPct
    const delta = skr !== null && sol !== null ? skr-sol : null
    const difference = delta !== null && Number.isFinite(delta) ? delta : null
    const leader = difference === null ? 'Unavailable' : Math.abs(difference) < 1e-9 ? 'Tie' : difference > 0 ? (pair.left ?? 'SKR') : (pair.right ?? 'SOL')
    rows.push({startAt,endAt,skr,sol,difference,leader})
  }
  return rows
}

export function evolutionChange(rows: EvolutionPoint[]): { change: number | null; assessment: string } {
  const previous = rows[rows.length-2], latest = rows[rows.length-1]
  if (!previous || !latest || previous.endAt !== latest.startAt || previous.difference === null || latest.difference === null) return {change:null,assessment:'Insufficient evidence in the latest two consecutive windows.'}
  const change = latest.difference-previous.difference
  if (!Number.isFinite(change)) return {change:null,assessment:'Differential change unavailable.'}
  if (previous.leader === 'Tie' || latest.leader === 'Tie') return {change,assessment:latest.leader === 'Tie' ? 'Latest relative returns equal at numerical precision.' : `${latest.leader} leads after a tied window.`}
  if (previous.leader !== latest.leader) return {change,assessment:`Relative leadership reversal observed: ${latest.leader} leads the last observed completed 1-hour window.`}
  const magnitude = Math.abs(latest.difference)-Math.abs(previous.difference)
  return {change,assessment: Math.abs(magnitude)<1e-9 ? `${latest.leader} relative advantage is unchanged at numerical precision.` : `${latest.leader} relative advantage ${magnitude>0?'increased':'decreased'} between successive completed 1-hour windows.`}
}
