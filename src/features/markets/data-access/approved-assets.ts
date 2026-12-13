import type { SnapshotIdentity } from './client'

export type AssetKey = 'SKR' | 'SOL' | 'JUP' | 'RAY' | 'JTO'
type ApprovedAsset = Readonly<{ name: string; description: string; identity: SnapshotIdentity }>
export const APPROVED_ASSETS: Readonly<Record<AssetKey, ApprovedAsset>> = Object.freeze({
  SKR: Object.freeze({ name: 'Seeker', description: 'Orca · selected SKR/USDC pool · USD', identity: Object.freeze({ assetId: 'solana:SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3', pool: 'VY1ZQXjqBwvuWgVfTfhqanJe96GGoQrX7xZZDrWPGiT', side: 'base' as const }) }),
  SOL: Object.freeze({ name: 'Solana', description: 'Orca · wrapped SOL/USDC pool · USD', identity: Object.freeze({ assetId: 'solana:So11111111111111111111111111111111111111112', pool: 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE', side: 'base' as const }) }),
  JUP: Object.freeze({ name: 'Jupiter', description: 'ZeroFi · JUP/USDC pool · USD', identity: Object.freeze({ assetId: 'solana:JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', pool: 'Et6HnPjetV8AzmxNAfzKJ6ax5VM82ZB7phY465Ns5iZW', side: 'base' as const }) }),
  RAY: Object.freeze({ name: 'Raydium', description: 'Raydium · RAY/USDC pool · USD', identity: Object.freeze({ assetId: 'solana:4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', pool: '6UmmUiYoBjSrhakAobJw8BvkmJtDVxaeBtbt7rxWo1mg', side: 'base' as const }) }),
  JTO: Object.freeze({ name: 'Jito', description: 'Orca · JTO/USDC pool · USD', identity: Object.freeze({ assetId: 'solana:jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', pool: 'AwBhvNXf5X5hNbC1jAqrJ7Stx5xLuG97xDjJ9PNy1h65', side: 'base' as const }) }),
})
export function matchesAsset(snapshot: SnapshotIdentity, key: AssetKey): boolean {
  if (!isAssetKey(key)) return false
  const expected = APPROVED_ASSETS[key].identity
  return snapshot.assetId === expected.assetId && snapshot.pool === expected.pool && snapshot.side === expected.side
}

export const ASSET_KEYS = Object.freeze(Object.keys(APPROVED_ASSETS) as AssetKey[])
export const MAX_REFRESH_ASSETS = 5
export const THIN_POOL_WARNING = 'JTO: selected pool was thin at qualification. Relative volume may be amplified by a small baseline; not evidence of broad market activity or executable liquidity.'
export function isAssetKey(value: unknown): value is AssetKey {
  return typeof value === 'string' && ASSET_KEYS.some(key => key === value)
}
export function normalizeWatchlist(value: unknown): AssetKey[] {
  if (!Array.isArray(value)) return []
  return ASSET_KEYS.filter(key => value.includes(key))
}
export function refreshScope(market: AssetKey, left: AssetKey, right: AssetKey, watchlist: readonly AssetKey[]): AssetKey[] {
  const keys = [...new Set([market, left, right, ...watchlist])]
  if (left === right || keys.length > MAX_REFRESH_ASSETS || !keys.every(isAssetKey)) throw Error('Invalid refresh scope')
  return keys
}
