import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequestPacer, AccessRequestError, abortableDelay } from '../src/features/markets/data-access/request-pacer.ts'
import { createIntelligenceRefresh } from '../src/features/markets/data-access/intelligence-refresh.ts'
import { normalizeReviewCode, validReviewCode, setReviewCode, clearReviewCode, reviewRevision, subscribeReview } from '../src/features/access/data-access/review-access.ts'
import { SKR_MINT, parseSkrHoldings, formatSkr } from '../src/features/wallet/data-access/skr-holdings.ts'
const keys=['SKR','SOL','JUP','RAY','JTO']
test('16-hex reviewer code accepts groups and uppercase; legacy 64 supported; listeners update only on change',()=>{
 clearReviewCode();const start=reviewRevision();let changes=0;const off=subscribeReview(()=>changes++);const code=normalizeReviewCode('ABCD 0123-4567 89AB');assert.equal(code,'abcd0123456789ab');assert.ok(validReviewCode(code));assert.ok(!validReviewCode('a'.repeat(15)));assert.ok(setReviewCode(code));assert.ok(setReviewCode(code));assert.equal(reviewRevision(),start+1);clearReviewCode();assert.equal(changes,2);off()
})
test('five market requests and one news request fit a window; remaining news waits without retries',async()=>{
 let now=1000, waits=[];const pace=createRequestPacer(()=>now,async(ms)=>{waits.push(ms);now+=ms});const signal=new AbortController().signal
 for(let i=0;i<5;i++)await pace(2,signal);await pace(1,signal);assert.deepEqual(waits,[]);for(let i=0;i<4;i++)await pace(1,signal);assert.deepEqual(waits,[61000]);
})
test('pacer respects cancellation and backwards clock',async()=>{let now=100;const pace=createRequestPacer(()=>now);const c=new AbortController();await pace(2,c.signal);now=99;await assert.rejects(pace(1,c.signal));c.abort();await assert.rejects(pace(1,c.signal));await assert.rejects(abortableDelay(500,c.signal))})
test('market first, five independent news observations; navigation reads without retrieval',async()=>{
 const calls=[];const s=createIntelligenceRefresh(async k=>{calls.push(['market',...k]);return true},()=>{},async k=>{calls.push(k);return {k}},()=>true);s.setActive(true);assert.equal(await s.refresh(keys),true);assert.deepEqual(calls,[['market',...keys],...keys]);assert.deepEqual(Object.keys(s.getSnapshot().items),keys);s.setActive(false);s.setActive(true);assert.equal(calls.length,6)
})
test('independent news failure retains old value and continues other assets; expiry removes just expired item',async()=>{
 let round=0,expired=false;const s=createIntelligenceRefresh(async()=>true,()=>{},async k=>{if(round&&k==='SOL')throw Error('unavailable');return {k,round}},n=>!(expired&&n.k==='SKR'));s.setActive(true);await s.refresh(keys);round++;assert.equal(await s.refresh(keys),false);assert.equal(s.getSnapshot().items.SOL.round,0);assert.equal(s.getSnapshot().items.JUP.round,1);assert.deepEqual(s.getSnapshot().failed,['SOL']);expired=true;s.checkFreshness();assert.ok(!s.getSnapshot().items.SKR);assert.ok(s.getSnapshot().items.SOL)
})
test('recoverable failed market continues news and concurrent controls do not duplicate',async()=>{let resolve,calls=0;const s=createIntelligenceRefresh(()=>new Promise(r=>resolve=r),()=>{},async()=>{calls++;return {}},()=>true);s.setActive(true);const a=s.refresh(keys);assert.equal(await s.refreshNews('SOL'),false);resolve(false);assert.equal(await a,false);assert.equal(calls,5)})
test('background cancels pending news without publishing and no automatic resume',async()=>{let resolve,calls=0;const s=createIntelligenceRefresh(async()=>true,()=>{},()=>{calls++;return new Promise(r=>resolve=r)},()=>true);s.setActive(true);const job=s.refresh(keys);await Promise.resolve();s.setActive(false);s.setActive(true);resolve({});assert.equal(await job,false);assert.equal(calls,1);assert.deepEqual(s.getSnapshot().items,{})})
test('authentication or rate denial stops remaining news',async()=>{for(const code of [401,429]){let calls=0;const s=createIntelligenceRefresh(async()=>true,()=>{},async()=>{calls++;throw new AccessRequestError(code)},()=>true);s.setActive(true);assert.equal(await s.refresh(keys),false);assert.equal(calls,1)}})
const owner='owner',row=(id,amount,state='initialized')=>({pubkey:id,account:{executable:false,owner:'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',data:{program:'spl-token',parsed:{type:'account',info:{owner,mint:SKR_MINT,state,isNative:false,tokenAmount:{amount,decimals:6}}}}}})
test('SKR holdings use exact mint and integer amounts, frozen separately, no accounts zero',()=>{const h=parseSkrHoldings([row('a','1000001'),row('b','2000000','frozen')],owner);assert.equal(h.total,3000001n);assert.equal(h.frozen,2000000n);assert.equal(formatSkr(h.total,h.decimals),'3.000001');assert.equal(parseSkrHoldings([],owner).total,0n)})
test('reject duplicate, wrong owner/mint/program, inconsistent decimals and malformed balances',()=>{const r=row('a','1');assert.throws(()=>parseSkrHoldings([r,r],owner));assert.throws(()=>parseSkrHoldings([r],'other'));for(const mutate of [x=>x.account.owner='unknown',x=>x.account.data.parsed.info.mint='wrong',x=>x.account.data.parsed.info.tokenAmount.amount='-1',x=>x.account.data.parsed.info.tokenAmount.decimals=99]){const v=structuredClone(r);mutate(v);assert.throws(()=>parseSkrHoldings([v],owner))}})
