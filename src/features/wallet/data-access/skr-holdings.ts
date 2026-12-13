// Parse the official SKR mint only. Do not trust symbol strings or floating-point uiAmount.
export const SKR_MINT='SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3'
const PROGRAMS:Record<string,string>={ 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA':'spl-token', 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb':'spl-token-2022' }
function obj(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid account');return v as Record<string,unknown>}
export function parseSkrHoldings(value:unknown,owner:string){
  if(!Array.isArray(value)||value.length>500)throw Error('Invalid accounts')
  let total=0n, frozen=0n, decimals:number|null=null
  const seen=new Set<string>()
  for(const row of value){
    const r=obj(row), a=obj(r.account), data=obj(a.data), parsed=obj(data.parsed), info=obj(parsed.info), amount=obj(info.tokenAmount)
    if(typeof r.pubkey!=='string'||!r.pubkey||seen.has(r.pubkey)||a.executable!==false||typeof a.owner!=='string'||!Object.prototype.hasOwnProperty.call(PROGRAMS,a.owner)||data.program!==PROGRAMS[a.owner]||parsed.type!=='account'||info.owner!==owner||info.mint!==SKR_MINT||info.isNative!==false||!['initialized','frozen'].includes(String(info.state)))throw Error('Unverified token account')
    const digits=typeof amount.decimals==='bigint'&&amount.decimals>=0n&&amount.decimals<=18n?Number(amount.decimals):amount.decimals
    if(typeof amount.amount!=='string'||!/^\d{1,20}$/.test(amount.amount)||BigInt(amount.amount)>18446744073709551615n||typeof digits!=='number'||!Number.isInteger(digits)||digits<0||digits>18||(decimals!==null&&decimals!==digits))throw Error('Invalid amount')
    seen.add(r.pubkey);decimals=digits;total+=BigInt(amount.amount);if(info.state==='frozen')frozen+=BigInt(amount.amount)
  }
  return {total,frozen,decimals:decimals??0,accounts:seen.size}
}
export function formatSkr(raw:bigint,decimals:number){const scale=10n**BigInt(decimals);const fraction=(raw%scale).toString().padStart(decimals,'0').replace(/0+$/,'');return `${(raw/scale).toLocaleString('en-US')}${fraction?'.'+fraction:''}`}
