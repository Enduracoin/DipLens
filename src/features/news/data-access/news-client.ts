import { AccessRequestError, ObservationRequestError, checkResponse, paceRequest } from '../../markets/data-access/request-pacer.ts'
import { REVIEW_END, REVIEW_ORIGIN, reviewHeaders } from '../../access/data-access/review-access.ts'
import type { AssetKey } from '../../markets/data-access/approved-assets.ts'
import { decodeNews, NEWS_IDS } from './news.ts'
import { providerNowSeconds } from '../../markets/data-access/provider-clock.ts'
const ORIGIN=REVIEW_ORIGIN
export async function fetchNews(asset:AssetKey,signal:AbortSignal) {
  if(signal.aborted||!Object.prototype.hasOwnProperty.call(NEWS_IDS,asset))throw Error('News unavailable')
  await paceRequest(1,signal)
  if(signal.aborted)throw Error('Canceled')
  if(providerNowSeconds()>=REVIEW_END)throw new AccessRequestError(503,'Authorization expired')
  const ctrl=new AbortController(),abort=()=>ctrl.abort()
  signal.addEventListener('abort',abort)
  const timer=setTimeout(abort,15000)
  try {
    const response=await fetch(`${ORIGIN}/v1/news/${asset}`,{method:'GET',headers:reviewHeaders(`${ORIGIN}/v1/news/${asset}`),redirect:'error',signal:ctrl.signal})
    await checkResponse(response)
    const text=await response.text()
    if(signal.aborted||ctrl.signal.aborted)throw Error('Canceled')
    if(text.length>65536)throw new ObservationRequestError('News response exceeds size limit')
    try {
      const batch=decodeNews(JSON.parse(text),asset,providerNowSeconds())
      if(batch.authorizationExpiresAt!==REVIEW_END)throw Error('News authorization expiry mismatch')
      return batch
    } catch(error) {
      const known=['Invalid news','Invalid news identity','Invalid news integer','Invalid news text','Invalid news coverage','Invalid news item','Invalid article link','Invalid validation clock','News timestamp ahead of validation clock','Expired or invalid news retention','News observation hour differs','News authorization expiry mismatch']
      throw new ObservationRequestError(error instanceof Error && known.includes(error.message)?error.message:'Malformed news response')
    }
  } catch(error) {
    if(signal.aborted)throw Error('Canceled')
    if(ctrl.signal.aborted)throw new ObservationRequestError('News request timed out')
    if(error instanceof AccessRequestError||error instanceof ObservationRequestError)throw error
    throw new ObservationRequestError('News network request failed')
  } finally {clearTimeout(timer);signal.removeEventListener('abort',abort)}
}
