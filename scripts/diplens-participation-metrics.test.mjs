import test from 'node:test'
import assert from 'node:assert/strict'
import { participationMetrics } from '../src/features/intelligence/data-access/participation-metrics.ts'
const sample = { period: 'h24', tradeCount: 1706, buys: 806, sells: 900, uniqueWallets: 283, volumeUsd: 30987.15 }
const unavailable = { averageUsdPerSwap: null, averageSwapsPerWallet: null, buySharePct: null, sellSharePct: null }
test('derived rolling pool metrics use original values and exact denominators', () => {
  const m = participationMetrics(sample)
  assert.equal(m.averageUsdPerSwap, 30987.15 / 1706)
  assert.equal(m.averageSwapsPerWallet, 1706 / 283)
  assert.equal(m.buySharePct, 806 / 1706 * 100)
  assert.equal(m.sellSharePct, 900 / 1706 * 100)
  assert.ok(Math.abs(m.buySharePct + m.sellSharePct - 100) < 1e-10)
})
test('missing observations, zero denominators and inconsistent totals fail closed', () => {
  for (const x of [undefined, null, {...sample, tradeCount: null}, {...sample, buys: null}, {...sample, sells: -1}, {...sample, tradeCount: 10}, {...sample, tradeCount: 0, buys: 0, sells: 0, uniqueWallets: 0, volumeUsd: 0}]) assert.deepEqual(participationMetrics(x), unavailable)
})
test('unknown wallet count or USD volume affects only its own derived metric', () => {
  for (const uniqueWallets of [null, 0, 1707, -1, 0.5]) assert.equal(participationMetrics({...sample, uniqueWallets}).averageSwapsPerWallet, null)
  for (const volumeUsd of [null, -1, Infinity, NaN]) assert.equal(participationMetrics({...sample, volumeUsd}).averageUsdPerSwap, null)
  const m = participationMetrics({...sample, uniqueWallets: null, volumeUsd: null})
  assert.equal(m.buySharePct, 806 / 1706 * 100)
  assert.equal(m.sellSharePct, 900 / 1706 * 100)
})
test('valid zero buy share and zero USD numerator remain zero', () => {
  const m = participationMetrics({...sample, buys: 0, sells: 1706, volumeUsd: 0})
  assert.equal(m.buySharePct, 0); assert.equal(m.sellSharePct, 100); assert.equal(m.averageUsdPerSwap, 0)
})
