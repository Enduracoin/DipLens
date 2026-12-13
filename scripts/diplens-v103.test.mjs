import test from 'node:test'
import assert from 'node:assert/strict'
import { providerNowSeconds, PROVIDER_CLOCK_MARGIN_SECONDS } from '../src/features/markets/data-access/provider-clock.ts'
import { fetchScope, validateObservation, validateRetainedObservation } from '../src/features/intelligence/data-access/comparison-client.ts'
import { fetchNews } from '../src/features/news/data-access/news-client.ts'
import { decodeSnapshot } from '../src/features/markets/data-access/client.ts'
import { decodeNews, freshNews, NEWS_IDS } from '../src/features/news/data-access/news.ts'
import { APPROVED_ASSETS, ASSET_KEYS } from '../src/features/markets/data-access/approved-assets.ts'
import { REVIEW_END, setReviewCode, clearReviewCode } from '../src/features/access/data-access/review-access.ts'
import { HOURS, retained, comparisonRows } from '../src/features/intelligence/data-access/comparison.ts'
import { selectPair, validBatch } from '../src/features/markets/data-access/scoped-observations.ts'
import { performanceOverview } from '../src/features/markets/data-access/performance-overview.ts'
import { visibleSnapshot } from '../src/features/markets/data-access/presentation.ts'
import { createMarketSession } from '../src/features/markets/data-access/market-session.ts'
import { createIntelligenceRefresh } from '../src/features/markets/data-access/intelligence-refresh.ts'
import { ObservationRequestError } from '../src/features/markets/data-access/request-pacer.ts'
const hour=1797184800, local=hour+120, retrieved=local+1
function market(key,ts=retrieved,auth=REVIEW_END,asOf=hour){return {version:2,mode:'provider-data',tradeRecommendation:'none',authorizationExpiresAt:auth,market:{...APPROVED_ASSETS[key].identity,currency:'USD',retrievedAt:ts,reserveUsd:null,attribution:{label:'On-chain data provided by GeckoTerminal',url:'https://www.coingecko.com/en/api'},event:{status:'ok',asOf,tradeRecommendation:'none',close:1,change24hPct:1,volume24hUsd:10,relativeVolume:1,change3hPct:1,bounceFrom24hClosingLowPct:1,rebound:'not-observed',flags:[],returns:HOURS.map(hours=>({hours,startAt:asOf-hours*3600,endAt:asOf,returnPct:1}))}}}}
function news(key,ts=retrieved,auth=REVIEW_END){return {version:1,asset:key,coinId:NEWS_IDS[key],retrievedAt:ts,authorizationExpiresAt:auth,expiresAt:Math.min(ts+86400,auth),received:0,omitted:0,items:[]}}
test('one-second server lead reproduces original decoder rejection; conservative clock accepts unchanged timestamps',()=>{
 assert.equal(PROVIDER_CLOCK_MARGIN_SECONDS,2);assert.equal(providerNowSeconds(local*1000),local+2)
 assert.throws(()=>decodeSnapshot(market('SKR'),APPROVED_ASSETS.SKR.identity,'provider-data',local),/ahead/)
 assert.throws(()=>decodeNews(news('SKR'),'SKR',local),/ahead/)
 const n=providerNowSeconds(local*1000),s=decodeSnapshot(market('SKR'),APPROVED_ASSETS.SKR.identity,'provider-data',n),b=decodeNews(news('SKR'),'SKR',n)
 assert.equal(s.retrievedAt,retrieved);assert.equal(b.retrievedAt,retrieved);assert.ok(visibleSnapshot(s,n));assert.ok(retained(s,n));assert.ok(freshNews(b,n))
})
test('material future timestamps, stale hours and expired authorization remain rejected',()=>{
 const n=providerNowSeconds(local*1000)
 assert.throws(()=>decodeSnapshot(market('SKR',local+3),APPROVED_ASSETS.SKR.identity,'provider-data',n),/ahead/)
 assert.throws(()=>decodeNews(news('SKR',local+3),'SKR',n),/ahead/)
 assert.throws(()=>decodeSnapshot(market('SKR',hour-1,REVIEW_END,hour-3600),APPROVED_ASSETS.SKR.identity,'provider-data',n),/hour differs/)
 assert.throws(()=>decodeNews(news('SKR',hour-1),'SKR',n),/hour differs/)
 assert.throws(()=>decodeSnapshot(market('SKR',retrieved,n),APPROVED_ASSETS.SKR.identity,'provider-data',n),/expired/)
 assert.throws(()=>decodeNews(news('SKR',retrieved,n),'SKR',n),/retention/)
})
test('two-second validation margin shortens, never extends, 24h and authorization expiry',()=>{
 const n=providerNowSeconds(local*1000),s=decodeSnapshot(market('SKR'),APPROVED_ASSETS.SKR.identity,'provider-data',n),b=decodeNews(news('SKR'),'SKR',n)
 for(const t of [retrieved+86400-2,retrieved+86400]){const v=providerNowSeconds(t*1000);assert.equal(visibleSnapshot(s,v),null);assert.ok(!freshNews(b,v));assert.ok(!retained(s,v))}
 const expiry=local+60,ss=decodeSnapshot(market('SKR',retrieved,expiry),APPROVED_ASSETS.SKR.identity,'provider-data',n),bb=decodeNews(news('SKR',retrieved,expiry),'SKR',n)
 assert.ok(retained(ss,providerNowSeconds((expiry-3)*1000)));assert.ok(!retained(ss,providerNowSeconds((expiry-2)*1000)));assert.ok(!freshNews(bb,providerNowSeconds((expiry-2)*1000)))
})
test('actual market/news HTTP clients, shared batch and display all accept five aligned assets with a one-second server lead',async t=>{
 let wallMs=local*1000,calls=[];const oldNow=Date.now,oldFetch=globalThis.fetch;Date.now=()=>wallMs;setReviewCode('0123456789abcdef');t.after(()=>{Date.now=oldNow;globalThis.fetch=oldFetch;clearReviewCode()})
 globalThis.fetch=async (url,init)=>{assert.equal(new URL(url).origin,'https://diplens-market-candidate.enduracoin.workers.dev');assert.equal(init.headers.authorization,'Bearer 0123456789abcdef');const path=new URL(url).pathname,ts=Math.floor(wallMs/1000)+1;calls.push(path);let body;if(path.startsWith('/v1/snapshot/')){const key=ASSET_KEYS.find(k=>path.endsWith(APPROVED_ASSETS[k].identity.assetId));body=market(key,ts)}else{body=news(path.split('/').at(-1),ts)};if(calls.length===6)wallMs+=61001;else wallMs+=5;return new Response(JSON.stringify(body),{headers:{'content-type':'application/json'}})}
 const keep=(b,n)=>validBatch(b,n,validateRetainedObservation),accept=(b,n)=>validBatch(b,n,validateObservation)
 const m=createMarketSession((signal,keys,report)=>fetchScope(keys,signal,report),keep,providerNowSeconds,accept)
 const coordinator=createIntelligenceRefresh(keys=>m.refresh(keys),m.cancel,fetchNews,b=>freshNews(b,providerNowSeconds()),()=>m.getSnapshot().blocked)
 m.setActive(true);coordinator.setActive(true);assert.equal(await coordinator.refresh(ASSET_KEYS),true)
 assert.equal(calls.length,10);assert.equal(performanceOverview(m.getSnapshot().pair,ASSET_KEYS,providerNowSeconds()).available,5);assert.equal(Object.keys(coordinator.getSnapshot().items).length,5);assert.ok(comparisonRows(selectPair(m.getSnapshot().pair,'SKR','SOL'),providerNowSeconds()));assert.equal(coordinator.getSnapshot().failed.length,0)
})
test('news failure result and previous retained empty response are distinct',async()=>{
 let fail=false;const c=createIntelligenceRefresh(async()=>true,()=>{},async k=>{if(fail)throw new ObservationRequestError('News timestamp ahead of validation clock');return news(k)},()=>true);c.setActive(true);await c.refreshNews('SKR');assert.equal(c.getSnapshot().results.SKR,'Validated');assert.equal(c.getSnapshot().items.SKR.items.length,0);fail=true;await c.refreshNews('SKR');assert.equal(c.getSnapshot().results.SKR,'News timestamp ahead of validation clock');assert.equal(c.getSnapshot().items.SKR.items.length,0)
})
