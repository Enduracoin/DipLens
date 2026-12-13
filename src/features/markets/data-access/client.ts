import { providerNowSeconds } from './provider-clock.ts'
/** Native integration contract. No credentials, no wallet functions, no persistence. */
export type SnapshotIdentity = Readonly<{ assetId: string; pool: string; side: 'base' | 'quote' }>
export type PreviewSnapshot = {
  mode: 'synthetic' | 'provider-data'
  assetId: string
  pool: string
  side: 'base' | 'quote'
  asOf: number
  retrievedAt: number
  authorizationExpiresAt: number | null
  close: number
  change24hPct: number
  volume24hUsd: number
  relativeVolume: number | null
  change3hPct: number
  bounceFrom24hClosingLowPct: number
  reserveUsd: number | null
  rebound: 'observed' | 'not-observed'
  flags: string[]
  attribution: string
  attributionUrl: string | null
}
const assetPattern = /^solana:[1-9A-HJ-NP-Za-km-z]{32,44}$/
const poolPattern = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
function record(x: unknown): Record<string, unknown> {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw Error('Invalid snapshot')
  return x as Record<string, unknown>
}
function finite(x: unknown): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) throw Error('Invalid metric')
  return x
}
function nonnegative(x: unknown): number {
  const v = finite(x)
  if (v < 0) throw Error('Invalid nonnegative metric')
  return v
}
function optional(x: unknown): number | null {
  return x === null ? null : nonnegative(x)
}
function pct(x: unknown): number {
  const v = finite(x)
  if (v < -100) throw Error('Invalid percentage')
  return v
}
function timestamp(x: unknown): number {
  const v = finite(x)
  if (!Number.isSafeInteger(v) || v <= 0) throw Error('Invalid timestamp')
  return v
}
function checkedIdentity(expected: SnapshotIdentity): SnapshotIdentity {
  if (
    !expected ||
    typeof expected.assetId !== 'string' ||
    !assetPattern.test(expected.assetId) ||
    typeof expected.pool !== 'string' ||
    !poolPattern.test(expected.pool) ||
    !['base', 'quote'].includes(expected.side)
  )
    throw Error('Invalid expected identity')
  return { ...expected }
}
export function decodeSnapshot(
  input: unknown,
  expected: SnapshotIdentity,
  expectedMode: 'synthetic' | 'provider-data',
  now = providerNowSeconds(),
): PreviewSnapshot {
  const { assetId, pool, side } = checkedIdentity(expected)
  const d = record(input),
    m = record(d.market),
    e = record(m.event),
    a = record(m.attribution)
  if (
    d.version !== (expectedMode === 'synthetic' ? 1 : 2) ||
    d.mode !== expectedMode ||
    m.assetId !== assetId ||
    m.pool !== pool ||
    m.side !== side ||
    m.currency !== 'USD' ||
    d.tradeRecommendation !== 'none' ||
    e.tradeRecommendation !== 'none'
  )
    throw Error('Unexpected identity or mode')
  if (e.status !== 'ok') throw Error('Market observations unavailable')
  const asOf = timestamp(e.asOf),
    retrievedAt = timestamp(m.retrievedAt)
  if (asOf % 3600 !== 0 || asOf > retrievedAt || retrievedAt - asOf >= 3600) throw Error('Invalid observation interval')
  const authorizationExpiresAt = expectedMode === 'provider-data' ? timestamp(d.authorizationExpiresAt) : null
  if (expectedMode === 'provider-data') {
    if (!Number.isSafeInteger(now)) throw Error('Invalid validation clock')
    if (retrievedAt > now) throw Error('Market timestamp ahead of validation clock')
    if (now >= authorizationExpiresAt!) throw Error('Market authorization expired')
    if (asOf !== Math.floor(now / 3600) * 3600) throw Error('Market observation hour differs')
  }
  const attribution =
    expectedMode === 'synthetic' ? 'Synthetic fixture — not CoinGecko data' : 'On-chain data provided by GeckoTerminal'
  if (a.label !== attribution || a.url !== (expectedMode === 'synthetic' ? null : 'https://www.coingecko.com/en/api'))
    throw Error('Missing attribution')
  const close = nonnegative(e.close)
  if (close === 0) throw Error('Invalid price')
  if (e.rebound !== 'observed' && e.rebound !== 'not-observed') throw Error('Invalid rebound')
  if (!Array.isArray(e.flags) || e.flags.length > 20 || !e.flags.every((x) => typeof x === 'string' && x.length <= 300))
    throw Error('Invalid evidence flags')
  const reportedReserve = optional(m.reserveUsd) // Validate shape; provider observation time is unknown.
  return {
    mode: expectedMode,
    assetId,
    pool,
    side,
    asOf,
    retrievedAt,
    authorizationExpiresAt,
    close,
    change24hPct: pct(e.change24hPct),
    volume24hUsd: nonnegative(e.volume24hUsd),
    relativeVolume: optional(e.relativeVolume),
    change3hPct: pct(e.change3hPct),
    bounceFrom24hClosingLowPct: nonnegative(e.bounceFrom24hClosingLowPct),
    reserveUsd: expectedMode === 'provider-data' ? null : reportedReserve,
    rebound: e.rebound,
    flags: [...e.flags],
    attribution,
    attributionUrl: expectedMode === 'synthetic' ? null : 'https://www.coingecko.com/en/api',
  }
}
export async function fetchSnapshot(
  origin: string,
  expected: SnapshotIdentity,
  mode: 'synthetic' | 'provider-data',
  fetchImpl: typeof fetch = fetch,
): Promise<PreviewSnapshot> {
  const identity = checkedIdentity(expected)
  const { assetId } = identity
  const u = new URL(origin)
  if (u.username || u.password || u.pathname !== '/' || u.search || u.hash) throw Error('Invalid origin')
  if (
    mode === 'synthetic'
      ? u.protocol !== 'http:' || !['127.0.0.1', '10.0.2.2'].includes(u.hostname) || u.port !== '8787'
      : u.protocol !== 'https:'
  )
    throw Error('Insecure origin')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const response = await fetchImpl(u.origin + '/v1/snapshot/' + assetId, {
      method: 'GET',
      headers: { accept: 'application/json' },
      signal: ctrl.signal,
      redirect: 'error',
    })
    if (!response.ok || !response.headers.get('content-type')?.toLowerCase().includes('application/json'))
      throw Error('Snapshot unavailable')
    // RN fetch may not expose a stream. Response cap is enforced on trusted backend; client cap is post-buffer.
    const raw = await response.text()
    if (raw.length > 65536) throw Error('Snapshot too large')
    return decodeSnapshot(JSON.parse(raw), identity, mode)
  } finally {
    clearTimeout(timer)
  }
}
