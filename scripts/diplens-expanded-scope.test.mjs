import test from 'node:test'
import assert from 'node:assert/strict'
import { APPROVED_ASSETS, ASSET_KEYS, normalizeWatchlist, refreshScope, matchesAsset } from '../src/features/markets/data-access/approved-assets.ts'
import { collectScope, validBatch, selectPair } from '../src/features/markets/data-access/scoped-observations.ts'
import { createMarketSession } from '../src/features/markets/data-access/market-session.ts'
import { HOURS, fresh, retained, comparisonRows, leadership, evolutionRows, evolutionChange } from '../src/features/intelligence/data-access/comparison.ts'
const end=1797055200, now=end+2
const signal=()=>new AbortController().signal
const make=(key,value=ASSET_KEYS.indexOf(key))=>({snapshot:{...APPROVED_ASSETS[key].identity,mode:'provider-data',asOf:end,retrievedAt:end+1,authorizationExpiresAt:end+7200},returns:HOURS.map(hours=>({hours,startAt:end-hours*3600,endAt:end,returnPct:value})),hourlyReturns:Array.from({length:48},(_,i)=>({startAt:end-(48-i)*3600,endAt:end-(47-i)*3600,returnPct:value})),participation:null})
const validate=(o,key,n)=>matchesAsset(o.snapshot,key)&&fresh(o.snapshot,n)
const validateRetained=(o,key,n)=>matchesAsset(o.snapshot,key)&&retained(o.snapshot,n)
const collect=(keys,load=async key=>make(key),s=signal(),clock=()=>now)=>collectScope(keys,load,s,clock,validate)

test('preferences accept only approved symbols; scope deduplicates and caps requests',()=>{
 assert.deepEqual(normalizeWatchlist(['JTO','SKR','JTO','__proto__',null,'RAY']),['SKR','RAY','JTO']);assert.deepEqual(normalizeWatchlist({SKR:true}),[])
 assert.deepEqual(refreshScope('SKR','SKR','SOL',[]),['SKR','SOL'])
 assert.deepEqual(refreshScope('JUP','RAY','SOL',['JUP','SKR','JTO','RAY']),['JUP','RAY','SOL','SKR','JTO'])
 assert.throws(()=>refreshScope('SKR','JUP','JUP',[]));assert.throws(()=>refreshScope('SKR','SKR','SOL',['BAD']))
})
test('five assets fetched once each, sequentially, and validated as one batch',async()=>{
 let active=0;const calls=[];const batch=await collect(ASSET_KEYS,async key=>{assert.equal(active++,0);calls.push(key);await Promise.resolve();active--;return make(key)})
 assert.deepEqual(calls,ASSET_KEYS);assert.ok(validBatch(batch,now,validate));assert.equal(batch.asOf,end);assert.equal(Object.keys(batch.observations).length,5)
})
test('all twenty ordered comparison pairs show actual leader and signed differential',async()=>{
 const batch=await collect(ASSET_KEYS)
 for(const left of ASSET_KEYS)for(const right of ASSET_KEYS){
  if(left===right){assert.equal(selectPair(batch,left,right),null);continue}
  const pair=selectPair(batch,left,right),rows=comparisonRows(pair,now),history=evolutionRows(pair,now)
  const delta=ASSET_KEYS.indexOf(left)-ASSET_KEYS.indexOf(right),leader=delta>0?left:right
  assert.equal(rows[0].leader,leader);assert.equal(rows[0].difference,delta);assert.match(leadership(rows),new RegExp(leader));assert.equal(history[47].leader,leader);assert.match(evolutionChange(history).assessment,new RegExp(leader))
 }
})
test('missing selected observation does not substitute a different asset',async()=>{
 const batch=await collect(['SKR','SOL']);assert.equal(selectPair(batch,'JUP','SOL'),null);assert.ok(selectPair(batch,'SOL','SKR'));assert.equal(batch.observations.JTO,undefined)
})
test('reject duplicate, unknown, oversized and undersized scopes before any load',async()=>{
 for(const keys of [['SKR'],['SKR','SKR'],['SKR','BAD'],[...ASSET_KEYS,'BAD']]){let calls=0;await assert.rejects(collect(keys,async k=>{calls++;return make(k)}));assert.equal(calls,0)}
})
test('failed second asset does not block later assets; no retry or invalid publication',async()=>{
 const calls=[];const batch=await collect(ASSET_KEYS,async key=>{calls.push(key);if(key==='SOL')throw Error('unavailable');return make(key)});assert.deepEqual(calls,ASSET_KEYS);assert.deepEqual(batch.keys,['SKR','JUP','RAY','JTO']);assert.ok(validBatch(batch,now,validate));assert.equal(selectPair(batch,'SKR','SOL'),null);assert.ok(selectPair(batch,'SKR','JUP'))
})
test('wrong identity, authorization mismatch and wrong hour exclude only affected asset; rollover stops requests',async()=>{
 for(const mutate of [o=>({...o,snapshot:{...o.snapshot,pool:'wrong'}}),o=>({...o,snapshot:{...o.snapshot,authorizationExpiresAt:end+8000}}),o=>({...o,snapshot:{...o.snapshot,asOf:end-3600}})]){
  const calls=[];const b=await collect(ASSET_KEYS,async key=>{calls.push(key);const o=make(key);return key==='SOL'?mutate(o):o});assert.deepEqual(calls,ASSET_KEYS);assert.equal(b.observations.SOL,undefined);assert.equal(b.keys.length,4);assert.ok(validBatch(b,now,validate))
 }
 let time=now,calls=0;await assert.rejects(collect(ASSET_KEYS,async key=>{calls++;time=end+3600;return make(key)},signal(),()=>time));assert.equal(calls,1)
})
test('cancellation prevents later upstream asset requests',async()=>{
 const ctrl=new AbortController(),calls=[];await assert.rejects(collect(ASSET_KEYS,async key=>{calls.push(key);ctrl.abort();return make(key)},ctrl.signal));assert.deepEqual(calls,['SKR'])
})
test('partial expanded refresh replaces old batch without mixing, total failure preserves it until expiry',async()=>{
 let time=now, failAll=false;const store=createMarketSession((s,keys,report)=>collectScope(keys,async key=>{if(failAll||key==='JTO')throw Error('unavailable');return make(key)},s,()=>time,validate,report),(b,n)=>validBatch(b,n,validateRetained),()=>time,(b,n)=>validBatch(b,n,validate))
 store.setActive(true);await store.refresh(['SKR','SOL']);const old=store.getSnapshot().pair;time++;await store.refresh(ASSET_KEYS)
 const partial=store.getSnapshot().pair;assert.notEqual(partial,old);assert.deepEqual(partial.keys,['SKR','SOL','JUP','RAY']);assert.equal(store.getSnapshot().lastSuccessfulRefresh,time);assert.match(store.getSnapshot().status,/Partial/);assert.ok(selectPair(partial,'SKR','RAY'));assert.equal(partial.observations.JTO,undefined)
 failAll=true;time++;await store.refresh(ASSET_KEYS);assert.equal(store.getSnapshot().pair,partial);assert.equal(store.getSnapshot().lastSuccessfulRefresh,time-1);assert.match(store.getSnapshot().status,/unavailable/)
 time=end+3600;store.checkFreshness();assert.equal(store.getSnapshot().pair,partial);time=end+7200;store.checkFreshness();assert.equal(store.getSnapshot().pair,null)
})
test('successful new scope replaces old scope without merging; selection changes alone cannot fetch',async()=>{
 let calls=0;const store=createMarketSession((s,keys)=>collect(keys,async key=>{calls++;return make(key)},s),(b,n)=>validBatch(b,n,validate),()=>now)
 store.setActive(true);await store.refresh(['SKR','SOL']);assert.equal(calls,2);refreshScope('RAY','JUP','JTO',[]);assert.equal(calls,2);await store.refresh(['JUP','RAY','JTO']);assert.equal(calls,5);assert.deepEqual(store.getSnapshot().pair.keys,['JUP','RAY','JTO']);assert.equal(store.getSnapshot().pair.observations.SKR,undefined)
})
test('only one validated asset is publishable, never creates a comparison', async()=>{
 const results={};const b=await collectScope(ASSET_KEYS,async key=>{if(key!=='SKR')throw Error('unavailable');return make(key)},signal(),()=>now,validate,(key,status)=>results[key]=status)
 assert.deepEqual(b.keys,['SKR']);assert.ok(validBatch(b,now,validate));assert.equal(selectPair(b,'SKR','SOL'),null);assert.equal(results.SKR,'Validated');assert.equal(results.SOL,'Request or observation unavailable');assert.equal(Object.keys(results).length,5)
})
test('blocking access or quota error stops later market requests',async()=>{
 for(const status of [401,403,429,503]){const calls=[];await assert.rejects(collect(ASSET_KEYS,async key=>{calls.push(key);if(key==='SOL')throw Object.assign(Error('denied'),{status,detail:'Denied'});return make(key)}));assert.deepEqual(calls,['SKR','SOL'])}
})
test('mixed hour or authorization cannot form a comparison even if caller bypasses batch validation',async()=>{
 const b=await collect(ASSET_KEYS);b.observations.SOL.snapshot.asOf-=3600;assert.equal(selectPair(b,'SKR','SOL'),null);assert.ok(!validBatch(b,now,validate));assert.ok(selectPair(b,'SKR','JUP'))
})
