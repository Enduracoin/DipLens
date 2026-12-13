import type { AssetKey } from '../../markets/data-access/approved-assets'
export const NEWS_IDS: Readonly<Record<AssetKey, string>> = Object.freeze({SKR:'seeker',SOL:'solana',JUP:'jupiter-exchange-solana',RAY:'raydium',JTO:'jito-governance-token'})
export type NewsItem = Readonly<{title:string; source:string; url:string; postedAt:number; relatedCoinIds:readonly string[]}>
export type NewsBatch = Readonly<{version:1; asset:AssetKey; coinId:string; retrievedAt:number; authorizationExpiresAt:number; expiresAt:number; received:number; omitted:number; items:readonly NewsItem[]}>
const object = (x:unknown):Record<string,unknown> => {if(!x || typeof x!=='object'||Array.isArray(x))throw Error('Invalid news');return x as Record<string,unknown>}
const integer = (x:unknown):number => {if(typeof x!=='number'||!Number.isSafeInteger(x)||x<0)throw Error('Invalid news integer');return x}
const string = (x:unknown,max:number):string => {if(typeof x!=='string'||!x.trim()||x.length>max||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(x))throw Error('Invalid news text');return x.trim()}
export function articleUrl(x:unknown):string {
  const value=string(x,2048)
  if(!/^https:\/\//i.test(value)||/\s|\\/.test(value))throw Error('Invalid article link')
  const u=new URL(value),h=u.hostname.toLowerCase()
  if(u.protocol!=='https:'||u.username||u.password||u.port||!h.includes('.')||h.endsWith('.')||h.endsWith('.local')||h.endsWith('.localhost')||h.endsWith('.internal')||/^[\d.]+$/.test(h)||h.startsWith('['))throw Error('Invalid article link')
  u.hash='';return u.href
}
export function freshNews(b:NewsBatch,now:number):boolean {
  return Number.isSafeInteger(now)&&now>=b.retrievedAt&&now<b.expiresAt&&now<b.authorizationExpiresAt&&(b.expiresAt===Math.min(b.authorizationExpiresAt,b.retrievedAt+86400)||b.expiresAt===Math.min(b.authorizationExpiresAt,(Math.floor(b.retrievedAt/3600)+1)*3600))
}
export function decodeNews(payload:unknown,asset:AssetKey,now:number):NewsBatch {
  const p=object(payload),coinId=NEWS_IDS[asset]
  if(!Object.prototype.hasOwnProperty.call(NEWS_IDS,asset)||p.version!==1||p.asset!==asset||p.coinId!==coinId||!Array.isArray(p.items)||p.items.length>5)throw Error('Invalid news identity')
  const retrievedAt=integer(p.retrievedAt),authorizationExpiresAt=integer(p.authorizationExpiresAt),expiresAt=integer(p.expiresAt),received=integer(p.received),omitted=integer(p.omitted)
  if(received>5||omitted+p.items.length!==received)throw Error('Invalid news coverage')
  const seen=new Set<string>()
  const items=p.items.map((raw:unknown):NewsItem=>{
    const a=object(raw),title=string(a.title,600),source=string(a.source,120),url=articleUrl(a.url),postedAt=integer(a.postedAt)
    if(!postedAt||postedAt>retrievedAt||seen.has(url)||!Array.isArray(a.relatedCoinIds)||a.relatedCoinIds.length>100||!a.relatedCoinIds.every((x:unknown)=>typeof x==='string'&&/^[a-z0-9][a-z0-9._-]{0,119}$/.test(x))||!a.relatedCoinIds.includes(coinId))throw Error('Invalid news item')
    seen.add(url);return {title,source,url,postedAt,relatedCoinIds:[...new Set<string>(a.relatedCoinIds)]}
  }).sort((a,b)=>b.postedAt-a.postedAt)
  const b:NewsBatch={version:1,asset,coinId,retrievedAt,authorizationExpiresAt,expiresAt,received,omitted,items}
  if(!Number.isSafeInteger(now))throw Error('Invalid validation clock')
  if(retrievedAt>now)throw Error('News timestamp ahead of validation clock')
  if(!freshNews(b,now))throw Error('Expired or invalid news retention')
  if(Math.floor(now/3600)!==Math.floor(b.retrievedAt/3600))throw Error('News observation hour differs')
  return b
}
const mentions:Record<AssetKey,RegExp>={SKR:/\b(?:seeker|skr)\b/i,SOL:/\b(?:solana|sol)\b/i,JUP:/\b(?:jupiter|jup)\b/i,RAY:/\b(?:raydium|ray)\b/i,JTO:/\b(?:jito|jto)\b/i}
export function headlineTopic(title:string):string {
  if(/\b(?:hack(?:ed|ing|s)?|exploit(?:ed|s)?|attack(?:er|s|ed)?|stolen|breach|vulnerabilit(?:y|ies)|theft)\b/i.test(title))return 'Security'
  if(/\b(?:regulation|regulatory|lawsuit|sec|court|ban|legislation|licen[cs]e|enforcement)\b/i.test(title))return 'Regulation / legal'
  if(/\b(?:governance|vote|proposal|referendum|voting)\b/i.test(title))return 'Governance'
  if(/\b(?:burn(?:ed|s|ing)?|buy[- ]and[- ]burn|buyback(?:s)?|unlock(?:s|ed|ing)?|tokenomics|emissions?|vesting|token supply|circulating supply|mint(?:ed|ing)? tokens?)\b/i.test(title))return 'Tokenomics'
  if(/\b(?:funding|fundrais(?:e|ing)|revenue|treasury|earnings|raises? \$|financing)\b/i.test(title))return 'Financial'
  if(/\b(?:partnership(?:s)?|partners? with|integration(?:s)?|integrates? with|collaboration)\b/i.test(title))return 'Partnership / integration'
  if(/\b(?:adoption|device sales|phone sales|user growth|active users|new users|downloads|payments)\b/i.test(title))return 'Adoption'
  if(/\b(?:upgrade(?:s|d)?|mainnet|outage|network|validator|congestion|downtime)\b/i.test(title))return 'Network / infrastructure'
  if(/\b(?:launch(?:es|ed)?|listing|new feature|rollout|release(?:s|d)?|first day with)\b/i.test(title))return 'Product'
  if(/\b(?:price|market|rebound|rally|selloff|inflation|rates|etf|liquidity)\b/i.test(title))return 'Market context'
  return 'Unclassified'
}
const inquiry: Readonly<Record<string,string>> = Object.freeze({
  'Security':'Check incident scope, affected assets and official security updates.',
  'Regulation / legal':'Check jurisdiction, effective dates and whether a rule or action is final.',
  'Governance':'Check proposal status, voting outcome and implementation dates.',
  'Tokenomics':'Check supply changes, amounts, schedule and whether the action occurred.',
  'Financial':'Check reported amounts, funding source and original disclosures.',
  'Partnership / integration':'Check counterparties, scope and whether the integration is live.',
  'Adoption':'Check measurement period, methodology and reported usage or sales.',
  'Network / infrastructure':'Check affected network, operational status and incident duration.',
  'Product':'Check release status, supported users and actual availability.',
  'Market context':'Check market scope and asset-specific evidence.',
  'Unclassified':'Read the source for context before assessing relevance.'
})
export function headlineInquiry(title:string):string {return inquiry[headlineTopic(title)] ?? inquiry.Unclassified}
export function publicationRelation(postedAt:number,asOf:number|null):string {
  if(asOf===null)return 'No aligned market window available'
  if(postedAt>asOf)return 'Published after the market window closed'
  if(postedAt<=asOf-86400)return 'Published at or before the market window began'
  return 'Published within the 24h market window'
}
export function headlineEvidence(item:NewsItem,asset:AssetKey,items:readonly NewsItem[]) {
  return {topic:headlineTopic(item.title),association:mentions[asset].test(item.title)?'Asset name/symbol appears in headline':'Provider-tagged association only',possibleDuplicate:items.some(other=>other.url!==item.url&&other.source.toLowerCase()===item.source.toLowerCase()&&other.postedAt===item.postedAt),nonLatin:/[\p{Script=Han}\p{Script=Cyrillic}\p{Script=Arabic}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(item.title)}
}
export function relatedSupportedAssets(item:NewsItem):AssetKey[] {
  return (Object.keys(NEWS_IDS) as AssetKey[]).filter(key=>item.relatedCoinIds.includes(NEWS_IDS[key]))
}
export function headlineBrief(items:readonly NewsItem[],asset:AssetKey,asOf:number|null) {
  const topics=new Map<string,number>()
  let mentions=0,within=0,after=0,possibleDuplicates=0
  for(const item of items){
    const e=headlineEvidence(item,asset,items)
    topics.set(e.topic,(topics.get(e.topic)??0)+1)
    if(e.association==='Asset name/symbol appears in headline')mentions++
    if(e.possibleDuplicate)possibleDuplicates++
    if(asOf!==null){if(item.postedAt>asOf)after++;else if(item.postedAt>asOf-86400)within++}
  }
  return {topics:[...topics.entries()].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])),mentions,within,after,possibleDuplicates}
}
