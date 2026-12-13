import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {APPROVED_ASSETS,ASSET,ID,ROUTE,SOL_ASSET,SOL_ID,internalAsset,internalNews,OBJECT_NAME,SCHEMA,createService,edge} from '../src/service.mjs';
import fixture from './fixture.cjs';
import client from './client.cjs';
import presentation from './presentation.cjs';
const REVIEW="a".repeat(64);
const hour=Math.floor(fixture.nowSec/3600)*3600;
function make(t, opts={}){
 const dir=mkdtempSync(join(tmpdir(),'dip-cf-')),file=join(dir,'quota.db');let db=new DatabaseSync(file),now=hour+1,calls=0,syncFail=false;
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 const env={DIPLENS_REVIEW_CODE:REVIEW,PROVIDER_ENABLED:'true',CACHE_APPROVED:'false',COINGECKO_API_KEY:'fictional-secret-never-return',QUOTA_START:String(hour),QUOTA_END:String(hour+7200),QUOTA_CAP:'20',QUOTA_MINUTE_CAP:'12',...opts};
 const pool={data:{type:'pool',id:'solana_'+ASSET.pool,attributes:{address:ASSET.pool,reserve_in_usd:'12345.67'},relationships:{base_token:{data:{id:'solana_'+ASSET.mint}},quote_token:{data:{id:'solana_'+ASSET.otherMint}}}}};
 const candles={data:{type:'ohlcv_request_response',attributes:{ohlcv_list:fixture.sample().reverse()}},meta:{base:{address:ASSET.mint,coingecko_coin_id:'seeker'},quote:{address:ASSET.otherMint}}};
 function provision(){db.exec(SCHEMA);db.prepare('INSERT INTO quota VALUES(1,?,?,?,?,0,?,?,0)').run(Number(env.QUOTA_START),Number(env.QUOTA_END),Number(env.QUOTA_CAP),Number(env.QUOTA_MINUTE_CAP),Number(env.QUOTA_START),Math.floor(Number(env.QUOTA_START)/60));}
 const storage={sql:{exec:(sql,...params)=>({toArray:()=>db.prepare(sql).all(...params)})},sync:async()=>{if(syncFail)throw Error('storage sync failed');}};
 let mutate=()=>{};
 const transport=async(url,init)=>{calls++;assert.equal(new URL(url).origin,'https://pro-api.coingecko.com');assert.equal(init.headers['x-cg-pro-api-key'],env.COINGECKO_API_KEY);assert.equal(init.redirect,'manual');const v=await mutate(url);const selected=Object.values(APPROVED_ASSETS).find(a=>url.includes(a.pool));if(selected&&selected!==ASSET&&v===undefined){const p=structuredClone(pool),c=structuredClone(candles);p.data.id='solana_'+selected.pool;p.data.attributes.address=selected.pool;p.data.relationships.base_token.data.id='solana_'+selected.mint;c.meta.base={address:selected.mint,coingecko_coin_id:selected.coinId};return new Response(JSON.stringify(url.includes('/ohlcv/')?c:p),{headers:{'content-type':'application/json'}});}return v??new Response(JSON.stringify(url.includes('/ohlcv/')?candles:pool),{headers:{'content-type':'application/json'}});};
 const create=()=>{const run=createService(storage,env,{clock:()=>now,transport});return (id=ID)=>run(id);};
 return {env,pool,candles,provision,create,get calls(){return calls},get used(){return db.prepare('SELECT used FROM quota').get().used},setTime:n=>now=n,change:f=>mutate=f,failSync:()=>syncFail=true,reopen:()=>{db.close();db=new DatabaseSync(file)},drop:()=>db.exec('DROP TABLE quota')};
}
const identity={assetId:ID,pool:ASSET.pool,side:ASSET.side};
test('disabled config and absent ledger fail closed without upstream',async t=>{const f=make(t);assert.equal((await f.create()()).status,503);f.provision();f.env.PROVIDER_ENABLED='false';assert.equal((await f.create()()).status,503);assert.equal(f.calls,0);});
test('actual provider envelope decodes in patched mobile client; no reserve or credential',async t=>{const f=make(t);f.provision();const r=await f.create()();assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const raw=await r.text();assert.ok(!raw.includes(f.env.COINGECKO_API_KEY));const x=client.decodeSnapshot(JSON.parse(raw),identity,'provider-data',hour+1);assert.equal(x.close,92);assert.equal(x.reserveUsd,null);assert.ok(presentation.visibleSnapshot(x,hour+3600));assert.equal(presentation.visibleSnapshot(x,hour+7200),null);assert.equal(f.used,2);});
test('four concurrent requests share two upstream calls; no default cache',async t=>{const f=make(t);f.provision();const run=f.create();const r=await Promise.all(Array.from({length:4},()=>run()));assert.ok(r.every(x=>x.status===200));assert.equal(f.calls,2);assert.equal((await run()).status,200);assert.equal(f.calls,4);});
test('total quota survives real SQLite reopen and service recreation',async t=>{const f=make(t,{QUOTA_CAP:'2'});f.provision();assert.equal((await f.create()()).status,200);f.reopen();assert.equal((await f.create()()).status,503);assert.equal(f.used,2);assert.equal(f.calls,2);});
test('strict minute quota survives recreation; next minute allows fresh attempts',async t=>{const f=make(t,{QUOTA_MINUTE_CAP:'2'});f.provision();assert.equal((await f.create()()).status,200);assert.equal((await f.create()()).status,503);f.setTime(hour+60);assert.equal((await f.create()()).status,200);assert.equal(f.used,4);});
test('storage sync failure spends reservation and prevents transmission',async t=>{const f=make(t);f.provision();f.failSync();assert.equal((await f.create()()).status,503);assert.equal(f.calls,0);assert.equal(f.used,1);});
test('changed policy or deleted ledger never silently resets quota',async t=>{const f=make(t);f.provision();f.env.QUOTA_CAP='21';assert.equal((await f.create()()).status,503);f.env.QUOTA_CAP='20';f.drop();assert.equal((await f.create()()).status,503);assert.equal(f.calls,0);});
test('identity substitution stops before candle request',async t=>{const f=make(t);f.provision();f.pool.data.relationships.base_token.data.id='solana_'+ASSET.otherMint;assert.equal((await f.create()()).status,503);assert.equal(f.used,1);});
test('upstream failure/oversized payload does not retry or expose error body',async t=>{const f=make(t);f.provision();f.change(()=>new Response(f.env.COINGECKO_API_KEY,{status:429}));let r=await f.create()();assert.equal(r.status,429);assert.ok(!(await r.text()).includes(f.env.COINGECKO_API_KEY));assert.equal(f.calls,1);f.change(()=>new Response('x'.repeat(262145),{headers:{'content-type':'application/json'}}));r=await f.create()();assert.equal(r.status,503);assert.equal(f.calls,2);assert.equal(f.used,2);});
test('expiry during first fetch prevents second request',async t=>{const f=make(t,{QUOTA_END:String(hour+10)});f.provision();f.change(()=>{f.setTime(hour+10)});assert.equal((await f.create()()).status,503);assert.equal(f.calls,1);});
test('rollover during retrieval withholds outdated data',async t=>{const f=make(t);f.provision();f.change(url=>{if(url.includes('/ohlcv/'))f.setTime(hour+3600)});assert.equal((await f.create()()).status,503);assert.equal(f.calls,2);});
test('durable last reservation blocks clock reversal on restart',async t=>{const f=make(t);f.provision();f.setTime(hour+50);assert.equal((await f.create()()).status,200);f.reopen();f.setTime(hour+49);assert.equal((await f.create()()).status,503);assert.equal(f.calls,2);});
test('approved in-memory cache expires and never serves after authorization ends',async t=>{const f=make(t,{CACHE_APPROVED:'true',QUOTA_END:String(hour+100)});f.provision();const run=f.create();assert.equal((await run()).status,200);f.setTime(hour+99);assert.equal((await run()).status,200);assert.equal(f.calls,2);f.setTime(hour+100);assert.equal((await run()).status,503);assert.equal(f.calls,2);});
test('edge only forwards exact route, sanitizes headers, fixed singleton',async t=>{const f=make(t);let hits=0,rate=0;f.env.CLIENT_LIMIT={limit:async({key})=>{rate++;assert.equal(key,'192.0.2.1');return {success:true}}};f.env.QUOTA={getByName(name){assert.equal(name,OBJECT_NAME);return {fetch:async req=>{hits++;assert.ok([ID,SOL_ID].includes(internalAsset(req)));assert.equal(new URL(req.url).pathname,'/snapshot/'+internalAsset(req));assert.equal(req.headers.get('CF-Connecting-IP'),null);assert.equal(req.headers.get('authorization'),null);return new Response('ok')}}}};const req=(path,init={})=>new Request('https://example.invalid'+path,{headers:{'CF-Connecting-IP':'192.0.2.1',authorization:'Bearer '+REVIEW},...init});for(const p of ['/admin','/v1/snapshot/other',ROUTE+'?url=https://example.invalid'])assert.equal((await edge(req(p),f.env)).status,404);assert.equal((await edge(req(ROUTE,{method:'POST'}),f.env)).status,405);assert.equal((await edge(new Request('https://example.invalid'+ROUTE,{headers:{authorization:'Bearer '+REVIEW}}),f.env)).status,503);assert.equal((await edge(req(ROUTE),f.env)).status,200);assert.equal(rate,1);assert.equal(hits,1);f.env.CLIENT_LIMIT={limit:async()=>({success:false})};assert.equal((await edge(req(ROUTE),f.env)).status,429);assert.equal(hits,1);});

test('diagnostics distinguish failed storage sync and upstream status without exposing secret',async t=>{
 const logs=[];t.mock.method(console,'warn',line=>logs.push(JSON.parse(line)));
 const f=make(t);f.provision();f.failSync();assert.equal((await f.create()()).status,503);assert.equal(f.used,1);assert.equal(f.calls,0);
 assert.deepEqual(logs.pop(),{event:'diplens-diagnostic-v1',operation:'pool',stage:'storage-sync',httpStatus:null,timeout:false});
 const g=make(t);g.provision();g.change(()=>new Response(g.env.COINGECKO_API_KEY,{status:401}));const r=await g.create()();assert.equal(r.status,503);assert.equal(g.used,1);assert.equal(g.calls,1);assert.equal(await r.text(),'{"error":"provider-access-unavailable"}');
 assert.deepEqual(logs.pop(),{event:'diplens-diagnostic-v1',operation:'pool',stage:'provider-response',httpStatus:401,timeout:false});assert.equal(logs.length,0);
});

// A redirect is an upstream failure, not a new destination or a retry.
test('manual redirect mode rejects redirect statuses without forwarding credentials',async t=>{
 const logs=[];t.mock.method(console,'warn',line=>logs.push(JSON.parse(line)));
 for(const status of [301,302,303,307,308]){
  const f=make(t);f.provision();
  f.change(()=>new Response(f.env.COINGECKO_API_KEY,{status,headers:{location:'https://untrusted.invalid/redirect','content-type':'application/json'}}));
  const r=await f.create()();
  assert.equal(r.status,503);assert.equal(await r.text(),'{"error":"snapshot-unavailable"}');
  assert.equal(f.calls,1);assert.equal(f.used,1);
  assert.deepEqual(logs.pop(),{event:'diplens-diagnostic-v1',operation:'pool',stage:'provider-response',httpStatus:status,timeout:false});
 }
 assert.equal(logs.length,0);
});

// Both assets use the same SQLite record and separate response identities.
test('SKR and SOL share cumulative quota and decode only under matching identity',async t=>{
 const f=make(t,{QUOTA_CAP:'4'});f.provision();const run=f.create();
 const solIdentity={assetId:SOL_ID,pool:SOL_ASSET.pool,side:SOL_ASSET.side};
 for(const [id,expected,other] of [[ID,identity,solIdentity],[SOL_ID,solIdentity,identity]]){
  const r=await run(id);assert.equal(r.status,200);const v=await r.json();assert.equal(client.decodeSnapshot(v,expected,'provider-data',hour+1).assetId,id);assert.throws(()=>client.decodeSnapshot(v,other,'provider-data',hour+1));
 }
 assert.equal(f.used,4);assert.equal(f.calls,4);f.reopen();assert.equal((await f.create()(SOL_ID)).status,503);assert.equal(f.used,4);
});
test('mixed concurrent requests never coalesce across asset identities',async t=>{
 const f=make(t);f.provision();const run=f.create();let release;const gate=new Promise(r=>release=r);f.change(async()=>{await gate;});
 const a=run(ID),b=run(ID);const other=await run(SOL_ID);assert.equal(other.status,503);release();
 for(const r of await Promise.all([a,b])){assert.equal(r.status,200);assert.equal((await r.json()).market.assetId,ID);}
 assert.equal(f.calls,2);assert.equal(f.used,2);const sol=await run(SOL_ID);assert.equal(sol.status,200);assert.equal((await sol.json()).market.assetId,SOL_ID);assert.equal(f.used,4);
});
test('optional cache is identity bound even after switching assets',async t=>{
 const f=make(t,{CACHE_APPROVED:'true'});f.provision();const run=f.create();
 for(const id of [ID,ID,SOL_ID,SOL_ID,ID]){const r=await run(id);assert.equal(r.status,200);assert.equal((await r.json()).market.assetId,id);}
 assert.equal(f.used,6);assert.equal(f.calls,6);
});
test('unknown assets rejected in service, internal dispatch and public edge',async t=>{
 const f=make(t);f.provision();const run=f.create();assert.equal((await run('unknown')).status,404);assert.equal((await run(undefined+'')).status,404);
 for(const p of ['/snapshot','/snapshot/unknown','/snapshot/'+ID+'?x=1'])assert.equal(internalAsset(new Request('https://internal.invalid'+p)),null);
 let hits=0;f.env.CLIENT_LIMIT={limit:async()=>({success:true})};f.env.QUOTA={getByName(name){assert.equal(name,OBJECT_NAME);return {fetch:async r=>{hits++;assert.equal(internalAsset(r),SOL_ID);return run(internalAsset(r));}}}};
 const req=p=>new Request('https://example.invalid'+p,{headers:{'CF-Connecting-IP':'192.0.2.1',authorization:'Bearer '+REVIEW}});
 assert.equal((await edge(req('/v1/snapshot/unknown'),f.env)).status,404);assert.equal(f.used,0);assert.equal(hits,0);
 assert.equal((await edge(req('/v1/snapshot/'+SOL_ID),f.env)).status,200);assert.equal(hits,1);assert.equal(f.used,2);
 f.env.PROVIDER_ENABLED='false';assert.equal((await edge(req('/v1/snapshot/'+SOL_ID),f.env)).status,503);assert.equal(f.used,2);
});
test('wrong SOL pool identity fails before second upstream attempt',async t=>{
 const f=make(t);f.provision();f.change(()=>new Response(JSON.stringify(f.pool),{headers:{'content-type':'application/json'}}));assert.equal((await f.create()(SOL_ID)).status,503);assert.equal(f.used,1);assert.equal(f.calls,1);
});

test('six completed close-to-close windows have exact timestamps and no extra provider calls',async t=>{
 const f=make(t);f.provision();const r=await f.create()();assert.equal(r.status,200);const {market}=await r.json();const rows=fixture.sample();
 assert.equal(market.event.returns.length,6);
 for(const w of market.event.returns){assert.equal(w.endAt,hour);assert.equal(w.startAt,hour-w.hours*3600);assert.equal(w.returnPct,(rows[48][4]-rows[48-w.hours][4])/rows[48-w.hours][4]*100);}
 assert.equal(f.used,2);assert.equal(f.calls,2);
});
test('carried-forward endpoint is unavailable for its comparison window',async t=>{
 const f=make(t);f.provision();f.candles.data.attributes.ohlcv_list.find(x=>x[0]===hour-2*3600)[5]=0;
 const r=await f.create()();assert.equal(r.status,200);const w=(await r.json()).market.event.returns;assert.equal(w.find(x=>x.hours===1).returnPct,null);assert.ok(Number.isFinite(w.find(x=>x.hours===3).returnPct));
});
test('rolling participation retains explicit unknown end and never adds wallet counts',async t=>{
 const f=make(t);f.provision();Object.assign(f.pool.data.attributes,{transactions:{m5:{buys:3,sells:2,buyers:2,sellers:2},h1:{buys:7,sells:5,unique_traders:8},h6:{buys:0,sells:0,unique_traders:0},h24:{buys:1,sells:1,unique_traders:9}},volume_usd:{h1:'125.50',h6:'0',h24:'bad'}});
 const r=await f.create()();assert.equal(r.status,200);const p=(await r.json()).market.participation;assert.equal(p.observationEndsAt,null);assert.equal(p.requestStartedAt,hour+1);
 assert.equal(p.windows[0].tradeCount,5);assert.equal(p.windows[0].uniqueWallets,null);assert.equal(p.windows[1].tradeCount,null);assert.equal(p.windows[3].uniqueWallets,8);assert.equal(p.windows[3].volumeUsd,125.5);assert.equal(p.windows[4].tradeCount,0);assert.equal(p.windows[5].uniqueWallets,null);assert.equal(p.windows[5].volumeUsd,null);assert.equal(f.used,2);
});


test('hourly evolution exposes exactly 48 consecutive close-to-close returns from existing requests',async t=>{
 const f=make(t);f.provision();const r=await f.create()();assert.equal(r.status,200);const {market}=await r.json();const b=fixture.sample(),history=market.event.hourlyReturns;
 assert.equal(history.length,48);
 for(let i=0;i<48;i++){const w=history[i];assert.equal(w.startAt,hour-(48-i)*3600);assert.equal(w.endAt,w.startAt+3600);assert.equal(w.returnPct,(b[i+1][4]-b[i][4])/b[i][4]*100);}
 assert.equal(history.at(-1).returnPct,market.event.returns.find(w=>w.hours===1).returnPct);assert.equal(f.used,2);assert.equal(f.calls,2);
});
test('zero-volume historical close creates two explicit gaps and no fabricated return',async t=>{
 const f=make(t);f.provision();f.candles.data.attributes.ohlcv_list.find(x=>x[0]===hour-10*3600)[5]=0;
 const r=await f.create()();assert.equal(r.status,200);const history=(await r.json()).market.event.hourlyReturns;
 assert.equal(history.filter(w=>w.returnPct===null).length,2);
 assert.equal(history.find(w=>w.endAt===hour-9*3600).returnPct,null);assert.equal(history.find(w=>w.endAt===hour-8*3600).returnPct,null);
 assert.equal(f.used,2);
});

test('five pinned assets use correct identity, shared quota and exact routes',async t=>{
 const f=make(t,{QUOTA_CAP:'10'});f.provision();const run=f.create();
 for(const a of Object.values(APPROVED_ASSETS)){
  const id='solana:'+a.mint, expected={assetId:id,pool:a.pool,side:a.side};
  assert.equal(internalAsset(new Request('https://internal.invalid/snapshot/'+id)),id);
  const response=await run(id);assert.equal(response.status,200);const body=await response.json();
  assert.equal(body.market.assetId,id);assert.equal(body.market.pool,a.pool);assert.ok(client.decodeSnapshot(body,expected,'provider-data',hour+1));
 }
 assert.equal(f.calls,10);assert.equal(f.used,10);assert.equal((await run(ID)).status,503);assert.equal(f.calls,10);
});
test('expanded asset rejects substituted pool and candle identities',async t=>{
 const f=make(t);f.provision();const a=APPROVED_ASSETS.JUP;
 f.change(()=>new Response(JSON.stringify(f.pool),{headers:{'content-type':'application/json'}}));
 assert.equal((await f.create()('solana:'+a.mint)).status,503);assert.equal(f.calls,1);
 f.change(url=>url.includes('/ohlcv/')?new Response(JSON.stringify(f.candles),{headers:{'content-type':'application/json'}}):undefined);
 assert.equal((await f.create()('solana:'+a.mint)).status,503);assert.equal(f.calls,3);
});
test('edge routes all five pinned assets to the same singleton without changing quota policy',async t=>{
 const f=make(t);let hits=0;f.env.CLIENT_LIMIT={limit:async()=>({success:true})};f.env.QUOTA={getByName(name){assert.equal(name,OBJECT_NAME);return {fetch:async request=>{hits++;assert.ok(Object.values(APPROVED_ASSETS).some(a=>'solana:'+a.mint===internalAsset(request)));return new Response('ok')}}}};
 for(const a of Object.values(APPROVED_ASSETS)){const r=await edge(new Request('https://example.invalid/v1/snapshot/solana:'+a.mint,{headers:{'CF-Connecting-IP':'192.0.2.1',authorization:'Bearer '+REVIEW}}),f.env);assert.equal(r.status,200)}
 assert.equal(hits,5);
});

// News uses the same durable reservation record and global in-flight lock.
const fakeNews=(coinId='solana',overrides={})=>({title:'Example security incident',url:'https://publisher.example/news/1',source_name:'Example publisher',posted_at:new Date(hour*1000).toISOString(),type:'news',related_coin_ids:[coinId],...overrides});
const newsResponse=rows=>new Response(JSON.stringify(rows),{headers:{'content-type':'application/json'}});
test('news fails closed by default and cannot bypass provider flag or absent ledger',async t=>{
 const f=make(t);f.provision();const run=f.create();assert.equal((await run('news:SOL')).status,503);f.env.NEWS_ENABLED='true';f.env.PROVIDER_ENABLED='false';assert.equal((await run('news:SOL')).status,503);f.env.PROVIDER_ENABLED='true';f.drop();assert.equal((await run('news:SOL')).status,503);assert.equal(f.calls,0);
});
test('news uses canonical SOL ID rather than wrapped SOL and shares the market quota',async t=>{
 const f=make(t,{NEWS_ENABLED:'true',QUOTA_CAP:'3'});f.provision();const run=f.create();f.change(url=>{if(url.includes('/api/v3/news?')){const u=new URL(url);assert.equal(u.searchParams.get('coin_id'),'solana');assert.equal(u.searchParams.get('per_page'),'5');assert.equal(u.searchParams.get('type'),'news');return newsResponse([fakeNews()]);}});
 const r=await run('news:SOL');assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const b=await r.json();assert.equal(b.coinId,'solana');assert.equal(b.items.length,1);assert.equal(b.expiresAt,hour+7200);assert.equal(f.used,1);assert.equal((await run()).status,200);assert.equal(f.used,3);assert.equal((await run('news:SOL')).status,503);assert.equal(f.calls,3);
});
test('news never overlaps market retrieval; concurrent same news coalesces but never caches',async t=>{
 const f=make(t,{NEWS_ENABLED:'true',CACHE_APPROVED:'true'});f.provision();const run=f.create();let release;const gate=new Promise(r=>release=r);f.change(async url=>{if(url.includes('/news?')){await gate;return newsResponse([fakeNews()]);}});
 const a=run('news:SOL'),b=run('news:SOL');assert.equal((await run()).status,503);assert.equal((await run('news:JUP')).status,503);release();assert.ok((await Promise.all([a,b])).every(r=>r.status===200));assert.equal(f.used,1);assert.equal((await run('news:SOL')).status,200);assert.equal(f.used,2);
});
test('news removes wrong asset, unsafe URLs, future publications and exact duplicates; retains possible translations',async t=>{
 const f=make(t,{NEWS_ENABLED:'true'});f.provision();f.change(()=>newsResponse([fakeNews(),fakeNews('solana',{title:'示例',url:'https://publisher.example/news/2'}),fakeNews('bitcoin',{url:'https://publisher.example/news/3'}),fakeNews('solana',{url:'http://example.com'}),fakeNews()]));const r=await f.create()('news:SOL');assert.equal(r.status,200);const v=await r.json();assert.equal(v.received,5);assert.equal(v.omitted,3);assert.equal(v.items.length,2);assert.equal(v.items[1].title,'示例');assert.equal(f.used,1);
});
test('news future timestamp, invalid payload and rollover cannot publish; no automatic retries',async t=>{
 const f=make(t,{NEWS_ENABLED:'true'});f.provision();const run=f.create();f.change(()=>newsResponse([fakeNews('solana',{posted_at:new Date((hour+50)*1000).toISOString()})]));let r=await run('news:SOL');assert.equal(r.status,200);assert.equal((await r.json()).items.length,0);f.change(()=>newsResponse({bad:true}));assert.equal((await run('news:SOL')).status,503);f.change(()=>{f.setTime(hour+3600);return newsResponse([fakeNews()]);});assert.equal((await run('news:SOL')).status,503);assert.equal(f.calls,3);assert.equal(f.used,3);
});
test('news edge accepts only five explicit symbols, no extra query or forwarded headers, same singleton',async t=>{
 const f=make(t,{NEWS_ENABLED:'true'});f.provision();let hits=0;f.env.CLIENT_LIMIT={limit:async()=>({success:true})};f.env.QUOTA={getByName(name){assert.equal(name,OBJECT_NAME);return {fetch:async req=>{hits++;assert.equal(req.headers.get('authorization'),null);assert.equal(internalAsset(req),null);assert.equal(internalNews(req),'news:'+new URL(req.url).pathname.split('/').at(-1));return new Response('ok')}}}};
 const req=path=>new Request('https://example.invalid'+path,{headers:{'CF-Connecting-IP':'192.0.2.1',authorization:'Bearer '+REVIEW}});for(const key of ['SKR','SOL','JUP','RAY','JTO'])assert.equal((await edge(req('/v1/news/'+key),f.env)).status,200);for(const path of ['/v1/news/solana','/v1/news/SOL?coin_id=bitcoin','/v1/news/constructor','/v1/news/SOL/'])assert.equal((await edge(req(path),f.env)).status,404);f.env.NEWS_ENABLED='false';assert.equal((await edge(req('/v1/news/SOL'),f.env)).status,503);assert.equal(hits,5);assert.equal(f.used,0);
});
test('news retention expiry is 24h from retrieval when authorization lasts longer',async t=>{
 const f=make(t,{NEWS_ENABLED:'true',QUOTA_END:String(hour+172800)});f.provision();f.change(()=>newsResponse([fakeNews()]));const r=await f.create()('news:SOL');assert.equal(r.status,200);const b=await r.json();assert.equal(b.expiresAt,b.retrievedAt+86400);assert.equal(f.used,1);assert.equal(r.headers.get('cache-control'),'no-store');
});

test('review access fails closed for both route types before quota, with separate failed-auth limiter; valid credential never forwarded',async t=>{
 const f=make(t,{NEWS_ENABLED:'true'});f.provision();let rate=0,hits=0;f.env.CLIENT_LIMIT={limit:async()=>{rate++;return {success:true}}};f.env.QUOTA={getByName(){return {fetch:async req=>{hits++;assert.equal(req.headers.get('authorization'),null);return new Response('ok')}}}};
 const req=(path,auth)=>new Request('https://example.invalid'+path,{headers:{'CF-Connecting-IP':'192.0.2.1',...(auth?{authorization:auth}:{})}});
 for(const path of [ROUTE,'/v1/news/SOL']){for(const auth of [null,'Bearer '+ 'b'.repeat(64),'Bearer short'])assert.equal((await edge(req(path,auth),f.env)).status,401);}
 assert.equal(rate,6);assert.equal(hits,0);assert.equal(f.used,0);delete f.env.DIPLENS_REVIEW_CODE;assert.equal((await edge(req(ROUTE,'Bearer '+REVIEW),f.env)).status,503);f.env.DIPLENS_REVIEW_CODE=REVIEW;
 for(const path of [ROUTE,'/v1/news/SOL'])assert.equal((await edge(req(path,'Bearer '+REVIEW),f.env)).status,200);assert.equal(rate,8);assert.equal(hits,2);assert.equal(f.used,0);
 f.env.PROVIDER_ENABLED='false';assert.equal((await edge(req(ROUTE,null),f.env)).status,503);
});

test('short reviewer code, rate-limited failed authentication, and no forwarding',async t=>{
 const f=make(t,{DIPLENS_REVIEW_CODE:'0123456789abcdef',NEWS_ENABLED:'true'});f.provision();let hits=0;const keys=[];
 f.env.CLIENT_LIMIT={limit:async({key})=>{keys.push(key);return {success:keys.length!==2}}};
 f.env.QUOTA={getByName(){return {fetch:async r=>{hits++;assert.equal(r.headers.get('authorization'),null);return new Response('ok')}}}};
 const req=code=>new Request('https://example.invalid'+ROUTE,{headers:{'CF-Connecting-IP':'192.0.2.1',authorization:'Bearer '+code}});
 assert.equal((await edge(req('f'.repeat(16)),f.env)).status,401);assert.equal((await edge(req('f'.repeat(16)),f.env)).status,429);assert.equal((await edge(req('0123456789abcdef'),f.env)).status,200);
 assert.deepEqual(keys,['review-failed:192.0.2.1','review-failed:192.0.2.1','192.0.2.1']);assert.equal(hits,1);assert.equal(f.used,0);
});
test('missing and no-trade latest hour return fixed recoverable reasons and log sanitized stages',async t=>{
 const logs=[];const previous=console.warn;console.warn=(v)=>logs.push(JSON.parse(v));t.after(()=>console.warn=previous);
 for(const mode of ['missing','no-trades']){
  const f=make(t);f.provision();const list=f.candles.data.attributes.ohlcv_list;
  if(mode==='missing'){for(const x of list)x[0]-=3600;}else{list.find(x=>x[0]===hour-3600)[5]=0;}
  const r=await f.create()();assert.equal(r.status,503);const code=mode==='missing'?'latest-hour-missing':'latest-hour-no-trades';assert.deepEqual(await r.json(),{error:code});assert.equal(logs.at(-1).stage,code);assert.equal(f.used,2);assert.ok(!JSON.stringify(logs).includes(f.env.COINGECKO_API_KEY));
 }
});
test('explicit global quota denial remains fail-closed and cannot consume beyond cap',async t=>{
 const f=make(t,{QUOTA_CAP:'2'});f.provision();const run=f.create();assert.equal((await run()).status,200);const r=await run();assert.equal(r.status,503);assert.deepEqual(await r.json(),{error:'quota-unavailable'});assert.equal(f.used,2);assert.equal(f.calls,2);
});
