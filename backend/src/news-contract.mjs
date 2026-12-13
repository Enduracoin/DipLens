// Fixed provider IDs. The market pool's wrapped SOL identifier is not the news ID.
export const NEWS_IDS=Object.freeze({SKR:'seeker',SOL:'solana',JUP:'jupiter-exchange-solana',RAY:'raydium',JTO:'jito-governance-token'});
export const NEWS_LIMIT=5;
const clean=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(x)?x.trim():null;
export function safeArticleUrl(value){
  if(!clean(value,2048)||!/^https:\/\//i.test(value)||/\s|\\/.test(value))return null;
  try{const u=new URL(value),h=u.hostname.toLowerCase();if(u.protocol!=='https:'||u.username||u.password||u.port||!h.includes('.')||h.endsWith('.')||h.endsWith('.local')||h.endsWith('.localhost')||h.endsWith('.internal')||/^[\d.]+$/.test(h)||h.startsWith('['))return null;u.hash='';return u.href;}catch{return null;}
}
export function newsPath(symbol){if(!Object.hasOwn(NEWS_IDS,symbol))throw Error('unknown news asset');return '/api/v3/news?'+new URLSearchParams({coin_id:NEWS_IDS[symbol],language:'en',type:'news',per_page:String(NEWS_LIMIT),page:'1'});}
export function newsEnvelope(payload,symbol,now,end){
  const coinId=NEWS_IDS[symbol];if(!Object.hasOwn(NEWS_IDS,symbol)||!Number.isSafeInteger(now)||!Number.isSafeInteger(end)||now>=end)throw Error('invalid news scope');
  const input=Array.isArray(payload)?payload:payload?.data;if(!Array.isArray(input)||input.length>NEWS_LIMIT)throw Error('invalid news envelope');
  const items=[],urls=new Set(),titles=new Set();let omitted=0;
  for(const a of input){
    const title=clean(a?.title,600),source=clean(a?.source_name,120),url=safeArticleUrl(a?.url),stamp=a?.posted_at;
    const postedAt=typeof stamp==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(stamp)?Math.floor(Date.parse(stamp)/1000):NaN;
    const ids=a?.related_coin_ids;
    if(!title||!source||!url||!Number.isSafeInteger(postedAt)||postedAt<=0||postedAt>now||!Array.isArray(ids)||ids.length>100||!ids.every(x=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,119}$/.test(x))||!ids.includes(coinId)||a.type!=='news'){omitted++;continue;}
    const titleKey=source.toLowerCase()+'\n'+title.toLowerCase().replace(/\s+/g,' ');
    if(urls.has(url)||titles.has(titleKey)){omitted++;continue;}
    urls.add(url);titles.add(titleKey);items.push({title,source,url,postedAt,relatedCoinIds:[...new Set(ids)]});
  }
  items.sort((a,b)=>b.postedAt-a.postedAt);
  return {version:1,asset:symbol,coinId,retrievedAt:now,authorizationExpiresAt:end,expiresAt:Math.min(end,now+86400),received:input.length,omitted,items};
}
