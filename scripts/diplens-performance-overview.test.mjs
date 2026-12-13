import test from 'node:test'
import assert from 'node:assert/strict'
import { ASSET_KEYS } from '../src/features/markets/data-access/approved-assets.ts'
import { performanceOverview, overviewBarWidth, formatOverviewReturn } from '../src/features/markets/data-access/performance-overview.ts'
const asOf = 1797123600, now = asOf + 30, expires = asOf + 7200
const values = { SKR: 1.01, SOL: -.18, JUP: 3.79, RAY: -3.44, JTO: 2.39 }
function batch(keys = ASSET_KEYS, returns = values) {
  return { keys, asOf, authorizationExpiresAt: expires, observations: Object.fromEntries(keys.map(key => [key, { snapshot: { mode: 'provider-data', asOf, authorizationExpiresAt: expires, retrievedAt: asOf+1, change24hPct: returns[key] ?? 0 }, returns: [{ hours:24, startAt:asOf-86400, endAt:asOf, returnPct:returns[key] }] }])) }
}
const view = b => performanceOverview(b, ASSET_KEYS, now)
test('five aligned returns rank from high to low on one symmetric axis', () => {
  const b = batch(), r = view(b)
  assert.deepEqual(r.rows.map(x=>x.key), ['JUP','JTO','SKR','SOL','RAY'])
  assert.deepEqual(r.rows.map(x=>x.value), [3.79,2.39,1.01,-.18,-3.44]); assert.equal(r.axis,5); assert.equal(r.available,5); assert.equal(r.asOf,asOf)
  assert.deepEqual(b.keys, ASSET_KEYS)
})
test('missing assets remain unavailable, not zero, and sort after negative returns', () => {
  const r = view(batch(['SKR','SOL'])); assert.equal(r.available,2); assert.deepEqual(r.rows.map(x=>x.value),[1.01,-.18,null,null,null])
  assert.equal(view(null).available,0); assert.ok(view(null).rows.every(x=>x.value===null)); assert.equal(view(null).asOf,null)
})
test('explicit missing 24h return, mismatched hour, duplicate and inconsistent window are not ranked', () => {
  for (const change of [o=>o.returns[0].returnPct=null, o=>o.returns[0].startAt++, o=>o.returns.push(o.returns[0]), o=>o.returns[0].returnPct=999, o=>o.returns[0].returnPct=NaN, o=>o.snapshot.mode='synthetic']) {
    const b=batch();change(b.observations.JUP); const r=view(b);assert.equal(r.available,4);assert.equal(r.rows.at(-1).key,'JUP');assert.equal(r.rows.at(-1).value,null)
  }
})
test('hour rollover preserves rows; authorization expiry hides them', () => {
  assert.equal(performanceOverview(batch(),ASSET_KEYS,asOf+3600).available,5)
  assert.equal(performanceOverview(batch(),ASSET_KEYS,expires).available,0); assert.equal(view({...batch(),authorizationExpiresAt:now}).available,0)
})
test('zero is real, ties stable, and tiny signed values do not render as zero', () => {
  const r=view(batch(ASSET_KEYS,{SKR:0,SOL:0,JUP:-.00001,RAY:.00001,JTO:null})); assert.deepEqual(r.rows.map(x=>x.key),['RAY','SKR','SOL','JUP','JTO']);assert.equal(r.available,4)
  assert.equal(formatOverviewReturn(0),'0.00%');assert.equal(formatOverviewReturn(null),'Unavailable');assert.match(formatOverviewReturn(.00001),/^\+/);assert.notEqual(formatOverviewReturn(-.00001),'-0.00%')
})
test('bar widths are proportional, bounded and never fabricate a missing bar', () => {
  assert.equal(overviewBarWidth(-2,5),40);assert.equal(overviewBarWidth(2,5),40);assert.equal(overviewBarWidth(0,5),0);assert.equal(overviewBarWidth(null,5),null);assert.equal(overviewBarWidth(6,5),null);assert.equal(overviewBarWidth(1,0),null)
  const r=view(batch(ASSET_KEYS,{...values,JUP:Number.MAX_VALUE}));assert.ok(Number.isFinite(r.axis));assert.equal(overviewBarWidth(Number.MAX_VALUE,r.axis),100)
})
