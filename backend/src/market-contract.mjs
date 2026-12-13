import {analyzeHourly} from "./market-event.mjs";
const MARKET_ATTRIBUTION = { label: 'On-chain data provided by GeckoTerminal', url: 'https://www.coingecko.com/en/api' };
const H = 3600;
const base58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
function checkAsset(a) {
  if (!a || !base58.test(a.pool) || !base58.test(a.mint) || !['base','quote'].includes(a.side) ||
      !base58.test(a.otherMint) || a.mint === a.otherMint ||
      (a.coinId !== null && (typeof a.coinId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(a.coinId)))) throw Error('Invalid asset configuration');
}
function checkTime(now) { if (!Number.isSafeInteger(now) || now < 49*H) throw Error('Invalid clock'); }
function paths(a, now) {
  checkAsset(a); checkTime(now);
  const p = `/api/v3/onchain/networks/solana/pools/${a.pool}`;
  const q = new URLSearchParams({aggregate:'1',limit:'49',currency:'usd',token:a.side,include_empty_intervals:'true',before_timestamp:String(Math.floor(now/H)*H-1)});
  return { pool:p, candles:p+'/ohlcv/hour?'+q, news:a.coinId===null?null:'/api/v3/news?'+new URLSearchParams({coin_id:a.coinId,type:'news',language:'en',per_page:'20',page:'1'}) };
}
function validatedPool(a,p) {
  checkAsset(a);
  const d=p?.data, r=d?.relationships, b=d?.attributes;
  const base=a.side==='base'?a.mint:a.otherMint, quote=a.side==='quote'?a.mint:a.otherMint;
  if(d?.type!=='pool'||d.id!=='solana_'+a.pool||b?.address!==a.pool||r?.base_token?.data?.id!=='solana_'+base||r?.quote_token?.data?.id!=='solana_'+quote) throw Error('Pool identity mismatch');
  // Do not coerce null, empty strings, negative values or infinity into reserve estimates.
  const s=b.reserve_in_usd;
  const n=typeof s==='string'&&/^\d+(\.\d+)?$/.test(s)?Number(s):NaN;
  return { reserveUsd: Number.isFinite(n)&&n>=0?n:null };
}
// Pool metadata rolling statistics have no verified provider observation timestamp.
// Never align them with candle windows, or infer distinct wallets from buyers+sellers.
function participation(p,now) {
  const a=p.data.attributes;
  const count=v=>Number.isSafeInteger(v)&&v>=0?v:null;
  return {basis:'provider-rolling',requestStartedAt:now,observationEndsAt:null,windows:['m5','m15','m30','h1','h6','h24'].map(period=>{
    const t=a.transactions?.[period], buys=count(t?.buys), sells=count(t?.sells);
    const total=buys!==null&&sells!==null&&Number.isSafeInteger(buys+sells)?buys+sells:null;
    const unique=count(t?.unique_traders), raw=a.volume_usd?.[period];
    const usd=typeof raw==='string'&&/^\d+(\.\d+)?$/.test(raw)?Number(raw):NaN;
    return {period,buys,sells,tradeCount:total,uniqueWallets:unique!==null&&(total===null||unique<=total)?unique:null,volumeUsd:Number.isFinite(usd)&&usd>=0?usd:null};
  })};
}
function marketSnapshot(a,p,c,now) {
  checkTime(now);
  const pool=validatedPool(a,p);
  const base=a.side==='base'?a.mint:a.otherMint, quote=a.side==='quote'?a.mint:a.otherMint;
  if(c?.data?.type!=='ohlcv_request_response'||c?.meta?.base?.address!==base||c?.meta?.quote?.address!==quote||
    (a.coinId!==null&&c.meta[a.side]?.coingecko_coin_id!==a.coinId)) throw Error('Candle token identity mismatch');
  // The OHLCV response does not echo the pool address/currency/timeframe: these rely on
  // the pinned request, TLS and validated pool response. No independent proof of provider data.
  let event=analyzeHourly(c.data?.attributes?.ohlcv_list,now);
  if(event.status==='ok'&&event.asOf!==Math.floor(now/H)*H) event={status:'unavailable',reason:'Latest completed hour missing',tradeRecommendation:'none'};
  if(event.status==='ok'&&event.flags.includes('Zero-volume intervals; price may be carried forward')) {
    // Conservative: do not describe a stale carried-forward price as a fresh sharp move.
    const rows=c.data.attributes.ohlcv_list;
    const last=rows.find(x=>x[0]===event.asOf-H);
    if(last?.[5]===0) event={status:'unavailable',reason:'No trades in latest completed hour',tradeRecommendation:'none'};
  }
  return { assetId:'solana:'+a.mint, pool:a.pool, side:a.side, currency:'USD', attribution:{...MARKET_ATTRIBUTION},
    retrievedAt:now, participation:participation(p,now), reserveUsd:pool.reserveUsd, reserveTimestamp:'provider observation time unknown', event,
    coverage:{ liquidityChange:'unavailable', networkSecurity:'not checked', fundamentals:'not checked', catalyst:'unverified' } };
}

export {paths,validatedPool,marketSnapshot};
