import test from 'node:test'
import assert from 'node:assert/strict'
import { retained, fresh, comparisonRows, HOURS } from '../src/features/intelligence/data-access/comparison.ts'
import { visibleSnapshot } from '../src/features/markets/data-access/presentation.ts'
import { performanceOverview } from '../src/features/markets/data-access/performance-overview.ts'
import { validBatch, collectScope, selectPair } from '../src/features/markets/data-access/scoped-observations.ts'
import { APPROVED_ASSETS, matchesAsset } from '../src/features/markets/data-access/approved-assets.ts'
import { createMarketSession } from '../src/features/markets/data-access/market-session.ts'
import { decodeNews, freshNews } from '../src/features/news/data-access/news.ts'
const end=1797123600, retrievedAt=end+3500, authorizationExpiresAt=end+172800
const obs=key=>({snapshot:{...APPROVED_ASSETS[key].identity,mode:'provider-data',asOf:end,retrievedAt,authorizationExpiresAt,change24hPct:1},returns:HOURS.map(hours=>({hours,startAt:end-hours*3600,endAt:end,returnPct:1})),participation:null})
const batch={keys:['SKR','SOL'],asOf:end,authorizationExpiresAt,observations:{SKR:obs('SKR'),SOL:obs('SOL')}}
const valid=(b,n)=>validBatch(b,n,(o,k,t)=>matchesAsset(o.snapshot,k)&&retained(o.snapshot,t))
const accept=(b,n)=>validBatch(b,n,(o,k,t)=>matchesAsset(o.snapshot,k)&&fresh(o.snapshot,t))
const news={version:1,asset:'SOL',coinId:'solana',retrievedAt,authorizationExpiresAt,expiresAt:retrievedAt+86400,received:0,omitted:0,items:[]}
test('market display retention across rollover and exact 24h cutoff from retrieval',()=>{
 for(const now of [end+3600,retrievedAt+86399]){assert.ok(valid(batch,now));assert.ok(visibleSnapshot(batch.observations.SKR.snapshot,now));assert.equal(performanceOverview(batch,batch.keys,now).available,2);assert.ok(comparisonRows(selectPair(batch,'SKR','SOL'),now));assert.ok(!accept(batch,now))}
 const now=retrievedAt+86400;assert.ok(!valid(batch,now));assert.equal(visibleSnapshot(batch.observations.SKR.snapshot,now),null);assert.equal(performanceOverview(batch,batch.keys,now).available,0);assert.equal(comparisonRows(selectPair(batch,'SKR','SOL'),now),null)
})
test('earlier authorization expiry and future retrieval block display',()=>{
 const s={...batch.observations.SKR.snapshot,authorizationExpiresAt:end+3600};assert.ok(retained(s,end+3599));assert.ok(!retained(s,end+3600));assert.equal(visibleSnapshot(s,end+3600),null);assert.ok(!retained(s,retrievedAt-1))
})
test('browser-like background and resume across rollover retain old complete batch without network',async()=>{
 let now=retrievedAt+1,calls=0;const store=createMarketSession(async()=>{calls++;return batch},valid,()=>now,accept);store.setActive(true);await store.refresh();store.setActive(false);now=end+3600;store.setActive(true);assert.equal(store.getSnapshot().pair,batch);assert.equal(calls,1);const nextStore=createMarketSession(async()=>batch,valid,()=>now,accept);assert.equal(nextStore.getSnapshot().pair,null)
})
test('historical data cannot be admitted as a newly retrieved batch; failed refresh retains prior',async()=>{
 let now=retrievedAt+1,calls=0;const store=createMarketSession(async()=>{calls++;return batch},valid,()=>now,accept);store.setActive(true);await store.refresh();now=end+3600;await store.refresh();assert.equal(calls,2);assert.equal(store.getSnapshot().pair,batch);assert.equal(store.getSnapshot().lastSuccessfulRefresh,retrievedAt+1);assert.match(store.getSnapshot().status,/unavailable/);let loads=0;await assert.rejects(collectScope(batch.keys,async k=>{loads++;return obs(k)},new AbortController().signal,()=>now,(o,k,t)=>matchesAsset(o.snapshot,k)&&fresh(o.snapshot,t)));assert.equal(loads,2)
})
test('news is retained across rollover until 24h or earlier authorization, not accepted as fresh then',()=>{
 const b=decodeNews(news,'SOL',retrievedAt+1);assert.ok(freshNews(b,end+3600));assert.ok(freshNews(b,retrievedAt+86399));assert.ok(!freshNews(b,retrievedAt+86400));assert.throws(()=>decodeNews(news,'SOL',end+3600));const short={...news,authorizationExpiresAt:end+7200,expiresAt:end+7200};assert.ok(freshNews(decodeNews(short,'SOL',retrievedAt+1),end+7199));assert.ok(!freshNews(short,end+7200));const legacy={...news,expiresAt:end+3600};assert.ok(!freshNews(decodeNews(legacy,'SOL',retrievedAt+1),end+3600))
})
test('news store retains prior headlines across background then clears at expiry',async()=>{
 let now=retrievedAt+1,calls=0;const store=createMarketSession(async()=>{calls++;return news},freshNews,()=>now,(b,n)=>freshNews(b,n)&&Math.floor(b.retrievedAt/3600)===Math.floor(n/3600));store.setActive(true);await store.refresh();store.setActive(false);now=end+3600;store.setActive(true);assert.equal(store.getSnapshot().pair,news);assert.equal(calls,1);now=retrievedAt+86400;store.checkFreshness();assert.equal(store.getSnapshot().pair,null)
})
