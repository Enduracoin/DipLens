import test from 'node:test'
import assert from 'node:assert/strict'
import { formatTokenPrice, formatUsd, signedPct, localTimestamp, presentSnapshot } from '../src/features/markets/data-access/presentation.ts'

test('sub-dollar token prices retain meaningful significant digits without changing larger quotes', () => {
  assert.equal(formatTokenPrice(.008618), '$0.008618')
  assert.equal(formatTokenPrice(.1541814564), '$0.1542')
  assert.equal(formatTokenPrice(.1995628638), '$0.1996')
  assert.equal(formatTokenPrice(1.09904), '$1.099')
  assert.equal(formatTokenPrice(57.39), '$57.39')
  assert.equal(formatTokenPrice(12345.6), '$12,345.60')
})
test('tiny and zero prices are distinguishable and invalid prices unavailable', () => {
  assert.equal(formatTokenPrice(0), '$0.00')
  assert.equal(formatTokenPrice(1.23e-12), '$1.230e-12')
  for (const value of [NaN, Infinity, -1]) assert.equal(formatTokenPrice(value), 'Unavailable')
})
test('USD amounts are grouped and positive amounts below half a cent are not zero', () => {
  assert.equal(formatUsd(33251992), '$33,251,992.00')
  assert.equal(formatUsd(28890.83), '$28,890.83')
  assert.equal(formatUsd(0), '$0.00')
  assert.equal(formatUsd(.0001), '<$0.01')
  assert.equal(formatUsd(NaN), 'Unavailable')
})
test('signed tiny changes preserve sign and zero is real', () => {
  assert.equal(signedPct(0), '0.00%')
  assert.equal(signedPct(3.79), '+3.79%')
  assert.equal(signedPct(-3.44), '-3.44%')
  assert.notEqual(signedPct(-.00001), '-0.00%')
  assert.match(signedPct(.00001), /^\+/)
})
test('local timestamp retains timezone and UTC evidence remains exact', () => {
  const seconds = 1797123600
  const expected = new Date(seconds * 1000).toLocaleString(undefined, {year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})
  assert.equal(localTimestamp(seconds), expected)
  assert.equal(localTimestamp(NaN), 'Unavailable')
  const p = presentSnapshot({close:.1541814564,change24hPct:2.39,change3hPct:1.36,bounceFrom24hClosingLowPct:4.79,volume24hUsd:4918.62,relativeVolume:40.7,reserveUsd:null,asOf:seconds,retrievedAt:seconds+60,rebound:'not-observed'})
  assert.equal(p.price,'$0.1542'); assert.equal(p.volume,'$4,918.62'); assert.equal(p.reserve,'Unknown'); assert.equal(p.asOf,new Date(seconds*1000).toISOString()); assert.equal(p.relative,'40.70×')
})
