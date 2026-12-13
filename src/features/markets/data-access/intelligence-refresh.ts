import type { AssetKey } from './approved-assets'
import { AccessRequestError, ObservationRequestError } from './request-pacer.ts'
export type NewsState<T> = Readonly<{busy:boolean;active:boolean;status:string;items:Readonly<Partial<Record<AssetKey,T>>>;failed:readonly AssetKey[];results:Readonly<Partial<Record<AssetKey,string>>>}>
// Single coordinator for full and news-only refreshes. Valid market batch is published first.
export function createIntelligenceRefresh<T>(market:(keys:readonly AssetKey[])=>Promise<boolean>, cancelMarket:()=>void, loadNews:(key:AssetKey,signal:AbortSignal)=>Promise<T>, valid:(item:T)=>boolean, marketBlocked:()=>boolean=()=>false) {
  let state:NewsState<T>={busy:false,active:false,status:'Not yet retrieved',items:{},failed:[],results:{}}
  let pending:AbortController|null=null
  const listeners=new Set<()=>void>()
  function publish(p:Partial<NewsState<T>>) {state={...state,...p};for(const notify of listeners)notify()}
  function checkFreshness(){const items={...state.items};let changed=false;for(const key of Object.keys(items) as AssetKey[]){const item=items[key];if(item&&!valid(item)){delete items[key];changed=true}}if(changed)publish({items})}
  function cancel(){pending?.abort();cancelMarket()}
  async function run(keys:readonly AssetKey[],includeMarket:boolean){
    if(!state.active||pending||!keys.length)return false
    const ctrl=new AbortController();pending=ctrl
    checkFreshness();publish({busy:true,failed:[],results:{},status:includeMarket?'Loading market intelligence…':'Loading news…'})
    try{
      const marketOk = !includeMarket || await market(keys)
      if(includeMarket && marketBlocked()){if(!ctrl.signal.aborted)publish({status:'Market access, quota or service unavailable; remaining requests stopped.'});return false}
      if(ctrl.signal.aborted||!state.active)return false
      for(const key of keys){
        if(ctrl.signal.aborted||!state.active)return false
        publish({status:`Checking ${key} news (${keys.indexOf(key)+1}/${keys.length}) — quota-aware pacing may take over a minute.`})
        try{
          const value=await loadNews(key,ctrl.signal)
          if(ctrl.signal.aborted||!state.active)return false
          if(!valid(value))throw new ObservationRequestError('Expired news')
          publish({items:{...state.items,[key]:value},results:{...state.results,[key]:'Validated'}})
        }catch(e){
          if(ctrl.signal.aborted||!state.active)return false
          publish({failed:[...state.failed,key],results:{...state.results,[key]:e instanceof ObservationRequestError||e instanceof AccessRequestError?e.detail:'News retrieval failed'}})
          if(e instanceof Error && 'status' in e && [401,403,429,503].includes(Number(e.status))){publish({status:'News access or rate limit denied. Remaining requests canceled.'});return false}
        }
      }
      publish({status:state.failed.length?'News partially unavailable; previous valid headlines retained.':'News checked for all requested assets.'});return marketOk && state.failed.length===0
    }catch{if(!ctrl.signal.aborted)publish({status:'Intelligence unavailable. Try again manually later.'});return false}finally{if(pending===ctrl){pending=null;publish({busy:false,...(ctrl.signal.aborted?{status:'Refresh interrupted; retained valid observations.'}:{})})}}
  }
  return {getSnapshot:()=>state,subscribe:(notify:()=>void)=>{listeners.add(notify);return()=>{listeners.delete(notify)}},checkFreshness,cancel,
    setActive:(active:boolean)=>{if(!active)cancel();if(active!==state.active)publish({active});checkFreshness()},
    refresh:(keys:readonly AssetKey[])=>run(keys,true),refreshNews:(key:AssetKey)=>run([key],false)}
}
