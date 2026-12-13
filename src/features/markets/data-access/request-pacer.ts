// Conservative per-process pacing; backend remains authoritative across devices and restarts.
export class AccessRequestError extends Error {
  readonly status: number
  readonly detail: string
  constructor(status: number, detail = 'Access or rate limit denied') { super(detail); this.status=status; this.detail=detail }
}
export class ObservationRequestError extends Error {
  readonly detail: string
  constructor(detail: string) { super(detail); this.detail=detail }
}
// Only fixed, application-owned codes are shown; never display upstream text or headers.
const stopCodes: Readonly<Record<string,string>> = Object.freeze({
  'quota-unavailable':'Quota or authorization unavailable', 'provider-disabled':'Market provider disabled',
  'access-unavailable':'Review access unavailable', 'provider-access-unavailable':'Provider authorization unavailable',
  'edge-unavailable':'Edge unavailable', 'provider-busy':'Provider busy; try later',
})
const observationCodes: Readonly<Record<string,string>> = Object.freeze({
  'latest-hour-missing':'Latest completed hour missing', 'latest-hour-no-trades':'No trades in latest completed hour',
  'insufficient-candles':'Insufficient completed hourly candles', 'missing-hourly-observations':'Missing hourly observations',
  'stale-candle':'Stale completed candle', 'malformed-candle':'Malformed candle', 'invalid-candle':'Invalid or duplicate candle',
  'analysis-unavailable':'Market analysis unavailable', 'hour-rollover':'Observation hour changed', 'market-validation':'Market validation failed',
})
export async function checkResponse(response: Response) {
  if (response.status === 401 || response.status === 403 || response.status === 429) throw new AccessRequestError(response.status, `Access or rate limit denied (HTTP ${response.status})`)
  if (!response.ok) {
    let code: unknown
    try { code = (await response.json())?.error } catch { /* no raw response details */ }
    if (response.status === 503 && typeof code === 'string' && Object.prototype.hasOwnProperty.call(stopCodes, code)) throw new AccessRequestError(503, stopCodes[code])
    if (response.status === 503 && typeof code === 'string' && Object.prototype.hasOwnProperty.call(observationCodes, code)) throw new ObservationRequestError(observationCodes[code])
    throw new ObservationRequestError(`Observation unavailable (HTTP ${response.status})`)
  }
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new ObservationRequestError('Invalid response format')
}
const WINDOW_MS = 61_000
export function abortableDelay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(Error('Canceled'));return}
    const stop=()=>{clearTimeout(timer);signal.removeEventListener('abort',stop);reject(Error('Canceled'))}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',stop);resolve()},ms)
    signal.addEventListener('abort',stop,{once:true})
  })
}
export function createRequestPacer(clock=()=>Date.now(), delay=abortableDelay) {
  let reservations: {at:number;cost:number}[]=[]
  let last=0
  return async (cost:1|2,signal:AbortSignal)=>{
    while(!signal.aborted){
      const now=clock()
      if(now<last)throw new AccessRequestError(503,'Device clock moved backwards')
      last=now
      reservations=reservations.filter(r=>now-r.at<WINDOW_MS)
      if(reservations.length<6 && reservations.reduce((sum,r)=>sum+r.cost,0)+cost<=12){
        reservations.push({at:now,cost});return
      }
      await delay(Math.max(1,reservations[0].at+WINDOW_MS-now),signal)
    }
    throw Error('Canceled')
  }
}
export const paceRequest = createRequestPacer()
