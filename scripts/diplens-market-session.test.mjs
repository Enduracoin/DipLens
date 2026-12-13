import test from 'node:test'
import assert from 'node:assert/strict'
import { createMarketSession } from '../src/features/markets/data-access/market-session.ts'
import { comparisonRows, HOURS, collectComparison, fresh } from '../src/features/intelligence/data-access/comparison.ts'
const end = 1797055200
const make = (key) => ({ snapshot: {mode:'provider-data',assetId:key,pool:key+'pool',side:'base',asOf:end,retrievedAt:end+1,authorizationExpiresAt:end+7200}, returns:HOURS.map(hours=>({hours,startAt:end-hours*3600,endAt:end,returnPct:1})), participation:null })
const pair = {skr:make('SKR'),sol:make('SOL')}
const valid = (p,n) => p.skr.snapshot.assetId==='SKR' && p.sol.snapshot.assetId==='SOL' && comparisonRows(p,n)!==null
function setup(load) { let now=end+2; const store=createMarketSession(load,valid,()=>now,(p,n)=>valid(p,n)&&fresh(p.skr.snapshot,n)&&fresh(p.sol.snapshot,n)); store.setActive(true); return {store, time:n=>{now=n}} }
function deferred(){let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}}
test('one pair shared across subscriptions; unsubscribe and navigation do not fetch or invalidate',async()=>{
  let calls=0, events=0; const {store}=setup(async()=>{calls++;return pair})
  const off=store.subscribe(()=>events++); await store.refresh(); const first=store.getSnapshot();off();const off2=store.subscribe(()=>events++);assert.equal(store.getSnapshot(),first);off2();assert.equal(calls,1);assert.equal(first.lastSuccessfulRefresh,end+2);assert.ok(events>0)
})
test('concurrent refresh controls issue only one pair request',async()=>{
  const d=deferred();let calls=0;const {store}=setup(()=>{calls++;return d.promise}); const a=store.refresh();await store.refresh();assert.equal(calls,1);assert.equal(store.getSnapshot().busy,true);d.resolve(pair);await a;assert.equal(store.getSnapshot().busy,false)
})
test('failed refresh retains valid observations and does not advance success timestamp',async()=>{
  let calls=0;const {store,time}=setup(async()=>{if(calls++)throw Error('unavailable');return pair});await store.refresh();time(end+10);await store.refresh();assert.equal(store.getSnapshot().pair,pair);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+2);assert.match(store.getSnapshot().status,/unavailable/)
})
test('authorization expiry and clock rollback invalidate without network calls',async()=>{
  for(const invalidTime of [end+7200,end]){let calls=0;const {store,time}=setup(async()=>{calls++;return pair});await store.refresh();time(invalidTime);store.checkFreshness();assert.equal(store.getSnapshot().pair,null);assert.equal(calls,1);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+2)}
})
test('background abort blocks second asset, preserves lock until settle, no automatic refresh on resume',async()=>{
  const d=deferred(),calls=[];const {store}=setup(signal=>collectComparison(async key=>{calls.push(key);return d.promise},signal,()=>end+2));const job=store.refresh();store.setActive(false);store.setActive(true);await store.refresh();assert.deepEqual(calls,['SKR']);d.resolve(pair.skr);await job;assert.equal(store.getSnapshot().pair,null);assert.equal(store.getSnapshot().lastSuccessfulRefresh,null);assert.equal(store.getSnapshot().busy,false);assert.deepEqual(calls,['SKR'])
})
test('successful observations retained on background; no fetch when inactive',async()=>{
  let calls=0;const {store}=setup(async()=>{calls++;return pair});await store.refresh();store.setActive(false);await store.refresh();assert.equal(store.getSnapshot().pair,pair);store.setActive(true);assert.equal(calls,1);assert.equal(store.getSnapshot().pair,pair)
})
test('rejects mismatched asset identity and expired pair before publishing',async()=>{
  for(const p of [{skr:pair.sol,sol:pair.skr},{skr:{...pair.skr,snapshot:{...pair.skr.snapshot,authorizationExpiresAt:end+2}},sol:pair.sol}]){const {store}=setup(async()=>p);await store.refresh();assert.equal(store.getSnapshot().pair,null);assert.equal(store.getSnapshot().lastSuccessfulRefresh,null)}
})

test('successful refresh atomically replaces previous pair only after validation',async()=>{
  let calls=0; const d=deferred(); const next={...pair,skr:{...pair.skr}};const {store,time}=setup(async()=>{if(calls++)return d.promise;return pair});await store.refresh();time(end+10);const job=store.refresh();assert.equal(store.getSnapshot().pair,pair);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+2);d.resolve(next);await job;assert.equal(store.getSnapshot().pair,next);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+10)
})
test('background resume after expiry removes retained observations without fetching',async()=>{
  let calls=0;const {store,time}=setup(async()=>{calls++;return pair});await store.refresh();store.setActive(false);time(end+7200);store.setActive(true);assert.equal(store.getSnapshot().pair,null);assert.equal(calls,1);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+2)
})
test('failed refresh after expiry cannot restore expired observations',async()=>{
  let calls=0;const d=deferred();const {store,time}=setup(async()=>{if(calls++)return d.promise;return pair});await store.refresh();const job=store.refresh();time(end+7200);d.resolve(pair);await job;assert.equal(store.getSnapshot().pair,null);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+2)
})
test('background interruption preserves a prior valid pair without publishing aborted replacement',async()=>{
  let calls=0;const d=deferred();const {store}=setup(async()=>{if(calls++)return d.promise;return pair});await store.refresh();const job=store.refresh();store.setActive(false);store.setActive(true);d.resolve({...pair});await job;assert.equal(store.getSnapshot().pair,pair);assert.equal(store.getSnapshot().lastSuccessfulRefresh,end+2);assert.equal(store.getSnapshot().busy,false)
})
