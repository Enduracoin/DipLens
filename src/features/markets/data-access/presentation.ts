import type { PreviewSnapshot } from './client'
export function visibleSnapshot(snapshot: PreviewSnapshot | null, now: number): PreviewSnapshot | null {
  if (!snapshot) return null
  if (snapshot.mode === 'synthetic') return snapshot
  return Number.isSafeInteger(now) &&
    Number.isSafeInteger(snapshot.retrievedAt) && Number.isSafeInteger(snapshot.asOf) &&
    snapshot.asOf % 3600 === 0 && snapshot.asOf <= snapshot.retrievedAt && snapshot.retrievedAt - snapshot.asOf < 3600 &&
    snapshot.retrievedAt <= now && now - snapshot.retrievedAt < 86400 &&
    snapshot.authorizationExpiresAt !== null &&
    Number.isSafeInteger(snapshot.authorizationExpiresAt) &&
    now < snapshot.authorizationExpiresAt
    ? snapshot
    : null
}
export const signedPct = (n: number) => !Number.isFinite(n) ? 'Unavailable' : `${n > 0 ? '+' : ''}${Math.abs(n) > 0 && Math.abs(n) < .005 ? n.toPrecision(2) : n.toFixed(2)}%`
export function formatTokenPrice(n: number): string {
  if (!Number.isFinite(n) || n < 0) return 'Unavailable'
  if (n === 0) return '$0.00'
  if (n < 1e-8) return `$${n.toExponential(3)}`
  const places = Math.max(2, Math.min(12, 3 - Math.floor(Math.log10(n))))
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: places, maximumFractionDigits: places })}`
}
export function formatUsd(n: number): string {
  if (!Number.isFinite(n) || n < 0) return 'Unavailable'
  if (n > 0 && n < .005) return '<$0.01'
  return `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
export function localTimestamp(seconds: number, includeSeconds = false): string {
  const date = new Date(seconds * 1000)
  if (!Number.isFinite(date.getTime())) return 'Unavailable'
  try {
    return date.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', ...(includeSeconds ? { second: '2-digit' as const } : {}), timeZoneName: 'short' })
  } catch {
    return date.toISOString()
  }
}
export function presentSnapshot(s: PreviewSnapshot) {
  const event =
    s.change24hPct <= -8 + 1e-9
      ? 'Significant decline'
      : s.change24hPct >= 8 - 1e-9
        ? 'Significant rise'
        : 'No 8% move in this observation'
  return {
    event,
    price: formatTokenPrice(s.close),
    change: signedPct(s.change24hPct),
    recovery: signedPct(s.bounceFrom24hClosingLowPct),
    momentum: signedPct(s.change3hPct),
    volume: formatUsd(s.volume24hUsd),
    relative: s.relativeVolume === null ? 'Unknown — no baseline' : `${s.relativeVolume.toFixed(2)}×`,
    reserve: s.reserveUsd === null ? 'Unknown' : formatUsd(s.reserveUsd),
    rebound:
      s.rebound === 'observed'
        ? 'Preliminary recovery observed; sustained reversal unconfirmed.'
        : 'No qualifying rebound observed under the current rule.',
    asOf: new Date(s.asOf * 1000).toISOString(),
    retrievedAt: new Date(s.retrievedAt * 1000).toISOString(),
    gaps: [
      'News catalyst: unverified',
      'Liquidity change: unavailable',
      'Pool reserve observation time: unknown',
      'Network security: not checked',
      'Fundamentals and broader market: not checked',
    ],
  }
}
