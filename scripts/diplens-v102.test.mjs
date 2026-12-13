import test from 'node:test'
import assert from 'node:assert/strict'
import { checkResponse, AccessRequestError, ObservationRequestError } from '../src/features/markets/data-access/request-pacer.ts'
import { createIntelligenceRefresh } from '../src/features/markets/data-access/intelligence-refresh.ts'
import { createMarketSession } from '../src/features/markets/data-access/market-session.ts'
import { collectScope,validBatch,selectPair } from '../src/features/markets/data-access/scoped-observations.ts'
import { APPROVED_ASSETS, ASSET_KEYS, matchesAsset } from '../src/features/markets/data-access/approved-assets.ts'
import { fresh,retained } from '../src/features/intelligence/data-access/comparison.ts'
import { performanceOverview } from '../src/features/markets/data-access/performance-overview.ts'
const asOf=1797055200, now=asOf+2, end=asOf+7200
const snapshot=key=>({snapshot:{...APPROVED_ASSETS[key].identity,mode:'provider-data',asOf,retrievedAt:now,authorizationExpiresAt:end,change24hPct:1},returns:[{hours:24,startAt:asOf-86400,endAt:asOf,returnPct:1}],participation:null})
const validate=(o,k,n)=>matchesAsset(o.snapshot,k)&&fresh(o.snapshot,n)
const keep=(b,n)=>validBatch(b,n,(o,k,t)=>matchesAsset(o.snapshot,k)&&retained(o.snapshot,t))
const accept=(b,n)=>validBatch(b,n,validate)
const response=(code,status=503)=>new Response(JSON.stringify({error:code}),{status,headers:{'content-type':'application/json'}})
test('recoverable second-asset backend rejection produces four aligned market rows and checks five news feeds',async()=>{
 const calls=[];const m=createMarketSession((signal,keys,report)=>collectScope(keys,async key=>{calls.push(key);if(key==='SOL')await checkResponse(response('latest-hour-missing'));return snapshot(key)},signal,()=>now,validate,report),keep,()=>now,accept)
 const news=createIntelligenceRefresh(keys=>m.refresh(keys),m.cancel,async key=>{calls.push('news:'+key);return {key,items:[]}},()=>true,()=>m.getSnapshot().blocked)
 m.setActive(true);news.setActive(true);await news.refresh(ASSET_KEYS)
 assert.deepEqual(calls,[...ASSET_KEYS,...ASSET_KEYS.map(k=>'news:'+k)])
 assert.equal(performanceOverview(m.getSnapshot().pair,ASSET_KEYS,now).available,4)
 assert.equal(m.getSnapshot().results.SOL,'Latest completed hour missing');assert.match(m.getSnapshot().status,/Partial/)
 assert.equal(selectPair(m.getSnapshot().pair,'SKR','SOL'),null);assert.ok(selectPair(m.getSnapshot().pair,'SKR','JUP'));assert.equal(Object.keys(news.getSnapshot().items).length,5)
})
test('all market assets unavailable still retrieves independent news; no fabricated observations',async()=>{
 const m=createMarketSession((signal,keys,report)=>collectScope(keys,async()=>{throw Error('unavailable')},signal,()=>now,validate,report),keep,()=>now,accept)
 const news=createIntelligenceRefresh(keys=>m.refresh(keys),m.cancel,async key=>({key}),()=>true,()=>m.getSnapshot().blocked)
 m.setActive(true);news.setActive(true);assert.equal(await news.refresh(ASSET_KEYS),false);assert.equal(m.getSnapshot().pair,null);assert.equal(Object.keys(news.getSnapshot().items).length,5)
})
test('global backend denial stops both market and news, including 503 quota errors',async()=>{
 for(const [code,status] of [['quota-unavailable',503],['provider-disabled',503],['provider-access-unavailable',503],['provider-busy',503],['review-access-required',401],['rate-limited',429]]){
  const calls=[];const m=createMarketSession((signal,keys,report)=>collectScope(keys,async key=>{calls.push(key);await checkResponse(response(code,status));return snapshot(key)},signal,()=>now,validate,report),keep,()=>now,accept)
  const news=createIntelligenceRefresh(keys=>m.refresh(keys),m.cancel,async key=>{calls.push('news:'+key);return {key}},()=>true,()=>m.getSnapshot().blocked)
  m.setActive(true);news.setActive(true);assert.equal(await news.refresh(ASSET_KEYS),false);assert.deepEqual(calls,['SKR']);assert.equal(m.getSnapshot().blocked,true);assert.match(news.getSnapshot().status,/stopped/)
 }
})
test('unknown provider error body and prototype-like code never display raw data',async()=>{
 for(const code of ['private-credential-never-display','__proto__','constructor'])await assert.rejects(checkResponse(response(code)),e=>e instanceof ObservationRequestError&&e.detail==='Observation unavailable (HTTP 503)')
 await assert.rejects(checkResponse(response('quota-unavailable')),e=>e instanceof AccessRequestError&&e.status===503)
})
