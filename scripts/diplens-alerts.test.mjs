import test from 'node:test'
import assert from 'node:assert/strict'
import { deriveMarketAlerts } from '../src/features/alerts/data-access/market-alerts.ts'
import { ASSET_KEYS, APPROVED_ASSETS, matchesAsset } from '../src/features/markets/data-access/approved-assets.ts'
import { retained } from '../src/features/intelligence/data-access/comparison.ts'
const asOf=1797123600, retrievedAt=asOf+30, authorizationExpiresAt=asOf+172800, now=retrievedAt+1
const validate=(o,key,t)=>matchesAsset(o.snapshot,key)&&retained(o.snapshot,t)
const obs=(key,change=0,relativeVolume=1,extra={})=>({snapshot:{...APPROVED_ASSETS[key].identity,mode:'provider-data',asOf,retrievedAt,authorizationExpiresAt,change24hPct:change,relativeVolume,volume24hUsd:1000,change3hPct:2,bounceFrom24hClosingLowPct:3,rebound:'not-observed',...extra},returns:[{hours:24,startAt:asOf-86400,endAt:asOf,returnPct:change}]})
const make=(observations={SKR:obs('SKR'),SOL:obs('SOL')})=>({keys:Object.keys(observations),asOf,authorizationExpiresAt,observations})
const report=(b,t=now)=>deriveMarketAlerts(b,ASSET_KEYS,t,validate)
test('alerts evaluate exact inclusive price and volume thresholds and keep separate rule matches',()=>{
 const r=report(make({SKR:obs('SKR',-8,2,{rebound:'observed'}),SOL:obs('SOL',8,1.999),JTO:obs('JTO',0,40)}));assert.deepEqual(r.alerts.map(a=>[a.asset,a.kind,a.value]),[['SKR','decline',-8],['SKR','recovery',3],['SKR','volume',2],['SOL','rise',8],['JTO','volume',40]]);assert.equal(r.observed,3);assert.equal(r.priceCoverage,3);assert.equal(r.volumeCoverage,3);assert.equal(r.alerts.at(-1).volumeUsd,1000)
})
test('no matching conditions is distinct from no data or partial coverage',()=>{
 const r=report(make());assert.equal(r.alerts.length,0);assert.equal(r.priceCoverage,2);assert.equal(r.total,5);assert.equal(report(null).asOf,null);assert.equal(report(null).observed,0)
})
test('unknown or malformed volume does not trigger and retains price coverage',()=>{
 for(const v of [null,NaN,Infinity,-1]){const r=report(make({SKR:obs('SKR',8,v),SOL:obs('SOL',0,1)}));assert.equal(r.volumeCoverage,1);assert.equal(r.priceCoverage,2);assert.deepEqual(r.alerts.map(a=>a.kind),['rise'])}
 const r=report(make({SKR:obs('SKR',8,2,{volume24hUsd:NaN}),SOL:obs('SOL')}));assert.equal(r.volumeCoverage,1);assert.deepEqual(r.alerts.map(a=>a.kind),['rise'])
})
test('missing, duplicated or inconsistent 24h windows do not trigger price rules',()=>{
 for(const change of [o=>o.returns[0].returnPct=null,o=>o.returns.push(o.returns[0]),o=>o.returns[0].startAt++,o=>o.returns[0].returnPct=-9]){const b=make({SKR:obs('SKR',-8,2,{rebound:'observed'}),SOL:obs('SOL')});change(b.observations.SKR);const r=report(b);assert.equal(r.priceCoverage,1);assert.deepEqual(r.alerts.map(a=>a.kind),['volume'])}
})
test('recovery requires backend observed flag, qualifying decline and supporting metrics',()=>{
 for(const extra of [{rebound:'not-observed'},{rebound:'observed',change3hPct:1.99},{rebound:'observed',bounceFrom24hClosingLowPct:2.99}]) assert.deepEqual(report(make({SKR:obs('SKR',-8,1,extra),SOL:obs('SOL')})).alerts.map(a=>a.kind),['decline']);assert.equal(report(make({SKR:obs('SKR',-7.99,1,{rebound:'observed'}),SOL:obs('SOL')})).alerts.length,0)
})
test('historical alerts remain labeled until exact 24h cutoff, earlier authorization or clock rollback',()=>{
 const b=make({SKR:obs('SKR',8,2),SOL:obs('SOL')});assert.equal(report(b).historical,false);assert.equal(report(b,asOf+3600).historical,true);assert.equal(report(b,retrievedAt+86399).alerts.length,2);assert.equal(report(b,retrievedAt+86400).asOf,null);assert.equal(report(b,retrievedAt-1).asOf,null);const short=asOf+3600;b.authorizationExpiresAt=short;for(const o of Object.values(b.observations))o.snapshot.authorizationExpiresAt=short;assert.equal(report(b,short).asOf,null)
})
test('wrong identity, synthetic, mixed hour or duplicate scope fail closed for entire batch',()=>{
 for(const change of [b=>b.observations.SKR.snapshot.assetId=APPROVED_ASSETS.SOL.identity.assetId,b=>b.observations.SKR.snapshot.mode='synthetic',b=>b.observations.SKR.snapshot.asOf-=3600,b=>b.keys.push('SKR'),b=>delete b.observations.SOL]){const b=make({SKR:obs('SKR',8,2),SOL:obs('SOL')});change(b);assert.equal(report(b).asOf,null);assert.equal(report(b).alerts.length,0)}
})
test('re-evaluation is deterministic without mutation or accumulated history',()=>{
 const b=make({SKR:obs('SKR',8,2),SOL:obs('SOL')});const before=JSON.stringify(b);assert.deepEqual(report(b),report(b));assert.equal(JSON.stringify(b),before);assert.equal(report(make()).alerts.length,0)
})
test('single validated market observation can produce alerts; absent assets remain unavailable',()=>{const r=report(make({SKR:obs('SKR',8,2)}));assert.equal(r.observed,1);assert.equal(r.total,5);assert.deepEqual(r.alerts.map(a=>a.kind),['rise','volume'])})
