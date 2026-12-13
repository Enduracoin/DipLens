import { AccessRequestError, ObservationRequestError, checkResponse, paceRequest } from '../../markets/data-access/request-pacer.ts'
import { REVIEW_END, REVIEW_ORIGIN, reviewHeaders } from '../../access/data-access/review-access.ts'
import { APPROVED_ASSETS, matchesAsset, type AssetKey } from '../../markets/data-access/approved-assets.ts'
import { decodeSnapshot } from '../../markets/data-access/client.ts'
import { collectComparison, decodeComparisonFields, fresh, retained, type Comparison, type Observation } from './comparison.ts'

import { collectScope } from '../../markets/data-access/scoped-observations.ts'

const ORIGIN = REVIEW_ORIGIN
import { providerNowSeconds as nowSeconds } from '../../markets/data-access/provider-clock.ts'

async function retrieve(key: AssetKey, parent: AbortSignal): Promise<Observation> {
  if (parent.aborted) throw Error('Canceled')
  if (nowSeconds() >= REVIEW_END) throw new AccessRequestError(503,'Authorization expired')
  await paceRequest(2, parent)
  if (parent.aborted) throw Error('Canceled')
  if (nowSeconds() >= REVIEW_END) throw new AccessRequestError(503,'Authorization expired')
  const identity = APPROVED_ASSETS[key].identity
  const ctrl = new AbortController()
  const abort = () => ctrl.abort()
  parent.addEventListener('abort', abort)
  const timer = setTimeout(abort, 15000)
  try {
    const response = await fetch(`${ORIGIN}/v1/snapshot/${identity.assetId}`, {
      method: 'GET', headers: reviewHeaders(`${ORIGIN}/v1/snapshot/${identity.assetId}`), redirect: 'error', signal: ctrl.signal,
    })
    await checkResponse(response)
    const raw = await response.text()
    if (raw.length > 65536) throw new ObservationRequestError('Response exceeds size limit')
    if (ctrl.signal.aborted || parent.aborted) throw Error('Canceled')
    try {
      const data: unknown = JSON.parse(raw)
      const snapshot = decodeSnapshot(data, identity, 'provider-data', nowSeconds())
      if (snapshot.authorizationExpiresAt !== REVIEW_END) throw Error('Authorization expiry mismatch')
      return decodeComparisonFields(data, snapshot)
    } catch (error) {
      // The decoder uses static messages. Do not include raw exceptions or payloads.
      const known = ['Unexpected identity or mode','Market observations unavailable','Invalid observation interval','Invalid validation clock','Market timestamp ahead of validation clock','Market authorization expired','Market observation hour differs','Missing attribution','Invalid price','Invalid metric','Invalid nonnegative metric','Invalid percentage','Invalid timestamp','Invalid evidence flags','Invalid rebound','Mismatched observation','Return windows unavailable','Duplicate or missing return window','Invalid time alignment','Invalid return','Inconsistent return','Authorization expiry mismatch']
      const detail = error instanceof Error && known.includes(error.message) ? error.message : 'Malformed market response'
      throw new ObservationRequestError(detail)
    }
  } catch (error) {
    if (parent.aborted) throw Error('Canceled')
    if (ctrl.signal.aborted) throw new ObservationRequestError('Market request timed out')
    if (error instanceof AccessRequestError || error instanceof ObservationRequestError) throw error
    throw new ObservationRequestError('Market network request failed')
  } finally {
    clearTimeout(timer)
    parent.removeEventListener('abort', abort)
  }
}

// Sequential requests preserve the backend's one-active-asset workflow. No retries.
export async function fetchComparison(signal: AbortSignal): Promise<Comparison> {
  return collectComparison(retrieve, signal, nowSeconds)
}

export const validateObservation = (o: Observation, key: AssetKey, now: number) => matchesAsset(o.snapshot, key) && fresh(o.snapshot, now)
export const validateRetainedObservation = (o: Observation, key: AssetKey, now: number) => matchesAsset(o.snapshot, key) && retained(o.snapshot, now)
export function fetchScope(keys: readonly AssetKey[], signal: AbortSignal, report?: (key: AssetKey, result: string) => void) {
  return collectScope(keys, retrieve, signal, nowSeconds, validateObservation, report)
}
