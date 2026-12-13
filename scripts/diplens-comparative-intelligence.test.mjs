import test from 'node:test'
import assert from 'node:assert/strict'
import { HOURS, PERIODS, decodeComparisonFields, comparisonRows, leadership, collectComparison, evolutionRows, evolutionChange } from '../src/features/intelligence/data-access/comparison.ts'
const end = 1797055200, now = end + 1
assert.equal(end % 3600, 0)
function make(key, values = [1, 2, 3, 4, 5, 6]) {
  const snapshot = { mode: 'provider-data', assetId: key, pool: key + 'pool', side: 'base', asOf: end, retrievedAt: now, authorizationExpiresAt: end + 7200, change3hPct: values[1], change24hPct: values[4] }
  const returns = HOURS.map((hours, i) => ({ hours, startAt: end - hours * 3600, endAt: end, returnPct: values[i] }))
  const participation = { basis: 'provider-rolling', requestStartedAt: now, observationEndsAt: null, windows: PERIODS.map(period => ({ period, buys: 3, sells: 2, tradeCount: 5, uniqueWallets: 4, volumeUsd: 123.5 })) }
  const raw = { market: { ...snapshot, event: { asOf: end, returns }, participation } }
  return { raw, snapshot, observation: () => decodeComparisonFields(raw, snapshot) }
}
test('exact windows and signed differences before display rounding', () => {
  const a = make('SKR', [-3, -2, 3, 4, 5, 6]).observation(), b = make('SOL', [-2, -1, 1, 2, 3, 4]).observation()
  const rows = comparisonRows({ skr: a, sol: b }, now)
  assert.equal(rows.length, 6)
  assert.equal(rows[0].leader, 'SOL'); assert.equal(rows[0].difference, -1)
  assert.equal(rows[4].leader, 'SKR'); assert.equal(rows[4].difference, 2)
  assert.equal(rows[5].startAt, end - 48 * 3600); assert.equal(rows[5].endAt, end)
  assert.match(leadership(rows), /diverges/)
})
test('rejects duplicate, mismatched or inconsistent return windows', () => {
  for (const mutate of [r => { r[0].startAt++ }, r => { r[0].hours = 3 }, r => { r[1].returnPct = 9 }, r => { r[0].returnPct = Infinity }]) {
    const f = make('SKR'); mutate(f.raw.market.event.returns); assert.throws(f.observation)
  }
})
test('unavailable endpoints do not fabricate relative leadership', () => {
  const a = make('SKR'), b = make('SOL'); a.raw.market.event.returns[0].returnPct = null
  const rows = comparisonRows({ skr: a.observation(), sol: b.observation() }, now)
  assert.equal(rows[0].leader, 'Unavailable'); assert.equal(rows[0].difference, null); assert.equal(rows[1].leader, 'Tie')
})
test('retains aligned historical returns; expiry, clock rollback and identity mismatch fail closed', () => {
  const a = make('SKR').observation(), b = make('SOL').observation(), pair = { skr: a, sol: b }
  assert.ok(comparisonRows(pair, end + 3600)); assert.equal(comparisonRows(pair, end + 7200), null)
  assert.equal(comparisonRows(pair, now - 1), null)
  assert.equal(comparisonRows({ skr: a, sol: a }, now), null)
  b.snapshot.asOf -= 3600; assert.equal(comparisonRows(pair, now), null)
  b.snapshot.asOf = end; a.snapshot.authorizationExpiresAt = now; assert.equal(comparisonRows(pair, now), null)
})
test('rolling participation is optional; unknown distinct wallets never become zero or summed', () => {
  const f = make('SKR'), w = f.raw.market.participation.windows[0]
  delete w.uniqueWallets; w.buyers = 2; w.sellers = 2
  assert.equal(f.observation().participation.windows[0].uniqueWallets, null)
  w.uniqueWallets = 999; assert.equal(f.observation().participation.windows[0].uniqueWallets, null)
  w.buys = 0; w.sells = 0; w.tradeCount = 0; w.uniqueWallets = 0; w.volumeUsd = 0
  assert.deepEqual(f.observation().participation.windows[0], { period: 'm5', buys: 0, sells: 0, tradeCount: 0, uniqueWallets: 0, volumeUsd: 0 })
  f.raw.market.participation.observationEndsAt = end; assert.equal(f.observation().participation, null)
})
test('pair retrieval is sequential and stops after cancellation or first failure', async () => {
  const calls = [], ctrl = new AbortController()
  await collectComparison(async key => { calls.push(key); return make(key).observation() }, ctrl.signal, () => now)
  assert.deepEqual(calls, ['SKR', 'SOL'])
  calls.length = 0
  await assert.rejects(collectComparison(async key => { calls.push(key); ctrl.abort(); return make(key).observation() }, ctrl.signal, () => now))
  assert.deepEqual(calls, ['SKR'])
  const other = new AbortController(); calls.length = 0
  await assert.rejects(collectComparison(async key => { calls.push(key); throw Error('fail') }, other.signal, () => now))
  assert.deepEqual(calls, ['SKR'])
})


function withHistory(key, last, prior) {
  const f = make(key,[last,2,3,4,5,6]);
  f.raw.market.event.hourlyReturns = Array.from({length:48},(_,i)=>({startAt:end-(48-i)*3600,endAt:end-(47-i)*3600,returnPct:i===47?last:i===46?prior:0}));
  return f;
}
test('hourly evolution aligns 48 exact windows and detects reversal even during losses',()=>{
  const a=withHistory('SKR',-.07,-.70),b=withHistory('SOL',-.18,.04);
  const rows=evolutionRows({skr:a.observation(),sol:b.observation()},now);
  assert.equal(rows.length,48);assert.equal(rows[0].startAt,end-48*3600);assert.equal(rows.at(-1).endAt,end);
  assert.equal(rows.at(-2).leader,'SOL');assert.equal(rows.at(-1).leader,'SKR');
  const change=evolutionChange(rows);assert.ok(Math.abs(change.change-.85)<1e-12);assert.match(change.assessment,/reversal/);
});
test('optional malformed history is unavailable without breaking existing comparison',()=>{
  for(const mutate of [h=>h.pop(),h=>{h[0].startAt++},h=>{h[0].returnPct=Infinity},h=>{h[47].returnPct=9},h=>{h[0].returnPct=-101}]){
    const a=withHistory('SKR',1,2), b=withHistory('SOL',2,1);mutate(a.raw.market.event.hourlyReturns);const pair={skr:a.observation(),sol:b.observation()};assert.equal(pair.skr.hourlyReturns,null);assert.equal(evolutionRows(pair,now),null);assert.ok(comparisonRows(pair,now));
  }
});
test('gaps never bridge to an older available result and expired series cannot render',()=>{
  const a=withHistory('SKR',1,null), b=withHistory('SOL',2,1);const pair={skr:a.observation(),sol:b.observation()};const rows=evolutionRows(pair,now);assert.equal(rows.at(-2).difference,null);assert.equal(evolutionChange(rows).change,null);assert.equal(evolutionRows(pair,end+3600).length,48);assert.equal(evolutionRows(pair,end+7200),null);
});
test('ties, strengthening and weakening are distinguished from reversals',()=>{
  for(const [last,prior,expected] of [[2,1,/increased/],[1,2,/decreased/],[1,1,/unchanged/],[0,1,/equal/],[1,0,/tied/]]){
    const a=withHistory('SKR',last,prior),b=withHistory('SOL',0,0);const r=evolutionChange(evolutionRows({skr:a.observation(),sol:b.observation()},now));assert.match(r.assessment,expected);assert.doesNotMatch(r.assessment,/reversal/);
  }
});
