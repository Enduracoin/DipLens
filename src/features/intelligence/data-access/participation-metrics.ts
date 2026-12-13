import type { Participation } from './comparison'

const validCount = (n: number | null | undefined): n is number =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0

// Derived only from the same provider-reported rolling pool window.
// Missing inputs, inconsistent counts and zero denominators remain unavailable.
export function participationMetrics(activity: Participation | null | undefined) {
  const total = activity?.tradeCount
  const buys = activity?.buys
  const sells = activity?.sells
  const wallets = activity?.uniqueWallets
  const volume = activity?.volumeUsd
  const consistent = validCount(total) && validCount(buys) && validCount(sells) &&
    Number.isSafeInteger(buys + sells) && buys + sells === total && total > 0
  return {
    averageUsdPerSwap: consistent && typeof volume === 'number' && Number.isFinite(volume) && volume >= 0 ? volume / total : null,
    averageSwapsPerWallet: consistent && validCount(wallets) && wallets > 0 && wallets <= total ? total / wallets : null,
    buySharePct: consistent ? buys / total * 100 : null,
    sellSharePct: consistent ? sells / total * 100 : null,
  }
}
