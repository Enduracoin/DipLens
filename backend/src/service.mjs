import {NEWS_IDS,newsPath,newsEnvelope} from './news-contract.mjs';
import {paths,validatedPool,marketSnapshot} from './market-contract.mjs';
export const ASSET=Object.freeze({mint:'SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3',pool:'VY1ZQXjqBwvuWgVfTfhqanJe96GGoQrX7xZZDrWPGiT',otherMint:'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',side:'base',coinId:'seeker'});
export const ID='solana:'+ASSET.mint;
export const ROUTE='/v1/snapshot/'+ID;
export const SOL_ASSET=Object.freeze({mint:'So11111111111111111111111111111111111111112',pool:'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE',otherMint:ASSET.otherMint,side:'base',coinId:'wrapped-solana'});
export const SOL_ID='solana:'+SOL_ASSET.mint;
export const JUP_ASSET=Object.freeze({mint:'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',pool:'Et6HnPjetV8AzmxNAfzKJ6ax5VM82ZB7phY465Ns5iZW',otherMint:ASSET.otherMint,side:'base',coinId:'jupiter-exchange-solana'});
export const RAY_ASSET=Object.freeze({mint:'4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',pool:'6UmmUiYoBjSrhakAobJw8BvkmJtDVxaeBtbt7rxWo1mg',otherMint:ASSET.otherMint,side:'base',coinId:'raydium'});
export const JTO_ASSET=Object.freeze({mint:'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',pool:'AwBhvNXf5X5hNbC1jAqrJ7Stx5xLuG97xDjJ9PNy1h65',otherMint:ASSET.otherMint,side:'base',coinId:'jito-governance-token'});
export const APPROVED_ASSETS=Object.freeze({SKR:ASSET,SOL:SOL_ASSET,JUP:JUP_ASSET,RAY:RAY_ASSET,JTO:JTO_ASSET});
const registry=new Map(Object.values(APPROVED_ASSETS).map(a=>['solana:'+a.mint,a]));
export function internalAsset(request){
  const u=new URL(request.url),prefix='/snapshot/';
  if(request.method!=='GET'||u.origin!=='https://internal.invalid'||u.search||request.body||!u.pathname.startsWith(prefix))return null;
  const id=u.pathname.slice(prefix.length);return registry.has(id)?id:null;
}
export function internalNews(request){
  const u=new URL(request.url),prefix='/news/';
  if(request.method!=='GET'||u.origin!=='https://internal.invalid'||u.search||request.body||!u.pathname.startsWith(prefix))return null;
  const key=u.pathname.slice(prefix.length);return Object.hasOwn(NEWS_IDS,key)?'news:'+key:null;
}
export const OBJECT_NAME='diplens-analyst-2026-singleton';
const ORIGIN='https://pro-api.coingecko.com';
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'};
function json(status,data){return new Response(JSON.stringify(data),{status,headers});}
function err(status,code){return json(status,{error:code});}
// Fixed labels and bounded metadata only; never log credentials, paths, bodies or exceptions.
function diagnostic(operation,stage,status=null,timeout=false){
  console.warn(JSON.stringify({event:'diplens-diagnostic-v1',operation,stage,httpStatus:Number.isInteger(status)&&status>=100&&status<=599?status:null,timeout:timeout===true}));
}
class Blocked extends Error {constructor(code,status=503){super(code);this.code=code;this.status=status;}}
class ObservationUnavailable extends Error {constructor(code){super(code);this.code=code;}}
function integer(v){if(typeof v!=='string'||!/^\d{1,12}$/.test(v)||!Number.isSafeInteger(Number(v)))throw new Blocked('quota-unavailable');return Number(v);}
export function policy(env){
  if(env.PROVIDER_ENABLED!=='true'||!['true','false'].includes(env.CACHE_APPROVED)||typeof env.COINGECKO_API_KEY!=='string'||!env.COINGECKO_API_KEY.trim()||/[\r\n]/.test(env.COINGECKO_API_KEY))throw new Blocked('provider-disabled');
  const start=integer(env.QUOTA_START),end=integer(env.QUOTA_END),cap=integer(env.QUOTA_CAP),minuteCap=integer(env.QUOTA_MINUTE_CAP);
  if(start<49*3600||end<=start||cap<2||cap>100000||minuteCap<2||minuteCap>60)throw new Blocked('quota-unavailable');
  return {start,end,cap,minuteCap,cache:env.CACHE_APPROVED==='true'};
}
export const SCHEMA=`CREATE TABLE quota (singleton INTEGER PRIMARY KEY CHECK(singleton=1), start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, cap INTEGER NOT NULL, minute_cap INTEGER NOT NULL, used INTEGER NOT NULL CHECK(used>=0 AND used<=cap), last_at INTEGER NOT NULL, minute_bucket INTEGER NOT NULL, minute_used INTEGER NOT NULL CHECK(minute_used>=0 AND minute_used<=minute_cap)) STRICT`;
// No provisioning/reset is exposed by the application. SQL is executed only by the owner via Data Studio.
export const RESERVE=`UPDATE quota SET used=used+1,last_at=?,minute_used=CASE WHEN minute_bucket=? THEN minute_used+1 ELSE 1 END,minute_bucket=? WHERE singleton=1 AND start_at=? AND end_at=? AND cap=? AND minute_cap=? AND used<cap AND ?>=last_at AND ?>=start_at AND ?<end_at AND (minute_bucket<? OR (minute_bucket=? AND minute_used<minute_cap)) RETURNING used`;
function active(p,now){if(!Number.isSafeInteger(now)||now<p.start||now>=p.end)throw new Blocked('quota-unavailable');return now;}
export function createService(storage,env,{clock=()=>Math.floor(Date.now()/1000),transport=(...args)=>fetch(...args)}={}){
  let last=0, flight=null, cached=null;
  function time(p){const n=active(p,clock());if(n<last)throw new Blocked('quota-unavailable');last=n;return n;}
  function checkLedger(p,n){
    const rows=storage.sql.exec('SELECT * FROM quota WHERE singleton=1').toArray();const r=rows[0];
    if(rows.length!==1||r.start_at!==p.start||r.end_at!==p.end||r.cap!==p.cap||r.minute_cap!==p.minuteCap||!Number.isSafeInteger(r.used)||r.used<0||r.used>p.cap||!Number.isSafeInteger(r.last_at)||r.last_at<p.start||r.last_at>n||!Number.isSafeInteger(r.minute_bucket)||r.minute_bucket!==Math.floor(r.last_at/60)||!Number.isSafeInteger(r.minute_used)||r.minute_used<0||r.minute_used>p.minuteCap)throw new Blocked('quota-unavailable');
  }
  async function reserve(p,mark){
    mark('reserve-sql');const n=time(p),m=Math.floor(n/60);const rows=storage.sql.exec(RESERVE,n,m,m,p.start,p.end,p.cap,p.minuteCap,n,n,n,m,m).toArray();if(rows.length!==1)throw new Blocked('quota-unavailable');
    mark('storage-sync');try{await storage.sync();}catch{throw new Blocked('quota-unavailable');}mark('post-sync-time');time(p);
  }
  async function get(p,path,operation){
    let stage='reserve-sql',status=null,ctrl=null,timer=null;
    try{
      await reserve(p,value=>{stage=value;});
      stage='request-setup';ctrl=new AbortController();timer=setTimeout(()=>ctrl.abort(),3000);
      // Never follow redirects. Manual is supported on the current Workers compatibility date;
      // the non-2xx response check below rejects redirects without forwarding credentials.
      stage='provider-fetch';const response=await transport(ORIGIN+path,{method:'GET',headers:{accept:'application/json','x-cg-pro-api-key':env.COINGECKO_API_KEY},redirect:'manual',signal:ctrl.signal});
      status=response.status;stage='provider-response';
      if(status===429)throw new Blocked('rate-limited',429);
      if(status===401||status===403)throw new Blocked('provider-access-unavailable');
      if(!response.ok||!response.body||!response.headers.get('content-type')?.toLowerCase().includes('application/json'))throw Error('provider response');
      stage='body-read';const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
      try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>262144){await reader.cancel();throw Error('body too large');}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{reader.releaseLock();}
      stage='json-parse';return JSON.parse(text);
    }catch(error){diagnostic(operation,stage,status,ctrl?.signal.aborted);if(stage==='reserve-sql'||stage==='storage-sync'||stage==='post-sync-time')throw new Blocked('quota-unavailable');throw error;}
    finally{if(timer!==null)clearTimeout(timer);}
  }
  async function retrieve(p,n,asset){
    const q=paths(asset,n),pool=await get(p,q.pool,'pool');
    try{validatedPool(asset,pool);}catch(error){diagnostic('pool','identity-validation');throw error;}
    const candles=await get(p,q.candles,'candles');let market;
    try{market=marketSnapshot(asset,pool,candles,n);market.reserveUsd=null;}catch(error){diagnostic('snapshot','market-validation');throw new ObservationUnavailable('market-validation');}
    const finished=time(p);
    if(Math.floor(finished/3600)!==Math.floor(n/3600)){diagnostic('snapshot','hour-rollover');throw new ObservationUnavailable('hour-rollover');}
    if(market.event.status!=='ok'){
      const stages={'Latest completed hour missing':'latest-hour-missing','No trades in latest completed hour':'latest-hour-no-trades','Need 49 completed hourly candles':'insufficient-candles','Missing hourly observations':'missing-hourly-observations','Stale completed candle':'stale-candle','Malformed candle':'malformed-candle','Invalid or duplicate candle':'invalid-candle'};
      const stage=Object.hasOwn(stages,market.event.reason)?stages[market.event.reason]:'analysis-unavailable';
      diagnostic('snapshot',stage);throw new ObservationUnavailable(stage);
    }
    return {version:2,authorizationExpiresAt:p.end,market,news:{status:'unavailable',reason:'News not enabled',items:[]},mode:'provider-data',tradeRecommendation:'none'};
  }
  return async function snapshot(id){
    const asset=registry.get(id),newsKey=typeof id==='string'&&id.startsWith('news:')?id.slice(5):null;
    const isNews=newsKey!==null&&Object.hasOwn(NEWS_IDS,newsKey);
    if(!asset&&!isNews)return err(404,'unknown-route');
    if(isNews&&env.NEWS_ENABLED!=='true')return err(503,'news-unavailable');
    try{
      const p=policy(env),n=time(p),hour=Math.floor(n/3600);try{checkLedger(p,n);}catch{diagnostic('quota','ledger-unavailable');throw new Blocked('quota-unavailable');}
      if(cached&&(cached.value.market.event.asOf!==hour*3600||!p.cache||cached.value.authorizationExpiresAt!==p.end)){clearTimeout(cached.timer);cached=null;}
      if(!isNews&&cached&&cached.id===id)return json(200,cached.value);
      // Exactly one concurrent upstream workflow; never overlap across hour rollover.
      if(flight&&(flight.hour!==hour||flight.id!==id))return err(503,'provider-busy');
      if(!flight){const work=isNews?(async()=>{const raw=await get(p,newsPath(newsKey),'news');const finished=time(p);if(Math.floor(finished/3600)!==hour)throw Error('rollover');return newsEnvelope(raw,newsKey,finished,p.end);})():retrieve(p,n,asset);flight={hour,id,work};}
      const current=flight;
      try{
        const value=await current.work,finished=time(p);if(Math.floor(finished/3600)!==hour)throw Error('rollover');
        try{checkLedger(p,finished);}catch{diagnostic('quota','ledger-unavailable');throw new Blocked('quota-unavailable');}
        if(!isNews&&p.cache&&(!cached||cached.id!==id)){if(cached)clearTimeout(cached.timer);const item={id,value,timer:null};item.timer=setTimeout(()=>{if(cached===item)cached=null;},(Math.min(p.end,(hour+1)*3600)-finished)*1000);item.timer.unref?.();cached=item;}
        return json(200,value);
      }finally{if(flight===current)flight=null;}
    }catch(error){if(cached){clearTimeout(cached.timer);cached=null;}return error instanceof Blocked?err(error.status,error.code):error instanceof ObservationUnavailable?err(503,error.code):err(503,isNews?'news-unavailable':'snapshot-unavailable');}
  };
}
export function validReviewCode(code){return typeof code==='string'&&/^(?:[0-9a-f]{16}|[0-9a-f]{64})$/.test(code);}
export function reviewAuthorized(header,code){
  if(!validReviewCode(code)||typeof header!=="string"||header.length!==code.length+7||!/^Bearer [0-9a-f]+$/.test(header))return false;
  let mismatch=0; for(let i=0;i<code.length;i++)mismatch|=header.charCodeAt(i+7)^code.charCodeAt(i);
  return mismatch===0;
}
export async function edge(request,env){
  try{
    const u=new URL(request.url);
    if(request.method!=='GET')return err(405,'method-not-allowed');
    const prefix='/v1/snapshot/';
    const id=u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):null;
    const newsKey=u.pathname.startsWith('/v1/news/')?u.pathname.slice('/v1/news/'.length):null;
    const isNews=newsKey!==null&&Object.hasOwn(NEWS_IDS,newsKey);
    if((!registry.has(id)&&!isNews)||u.search||request.body)return err(404,'unknown-route');
    if(u.protocol!=='https:')return err(403,'https-required');
    if(isNews&&env.NEWS_ENABLED!=='true')return err(503,'news-unavailable');
    policy(env);
    if (!validReviewCode(env.DIPLENS_REVIEW_CODE)) return err(503,"access-unavailable");
    const supplied=request.headers.get("authorization");

    // Cloudflare-supplied edge IP; never forwarded to DO or persisted by this code.
    const ip=request.headers.get('CF-Connecting-IP');if(!ip||ip.length>64||!env.CLIENT_LIMIT)return err(503,'edge-unavailable');
    if(!reviewAuthorized(supplied,env.DIPLENS_REVIEW_CODE)){
      const attempt=await env.CLIENT_LIMIT.limit({key:'review-failed:'+ip});
      return attempt.success===true?err(401,'review-access-required'):err(429,'rate-limited');
    }
    const result=await env.CLIENT_LIMIT.limit({key:ip});if(result.success!==true)return err(429,'rate-limited');
    const stub=env.QUOTA.getByName(OBJECT_NAME);
    return await stub.fetch(new Request('https://internal.invalid/'+(isNews?'news/'+newsKey:'snapshot/'+id)));
  }catch(error){return error instanceof Blocked?err(error.status,error.code):err(503,'edge-unavailable');}
}
