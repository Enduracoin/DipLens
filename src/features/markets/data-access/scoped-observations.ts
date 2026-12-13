import type { AssetKey } from './approved-assets'
import type { Observation, Comparison } from '../../intelligence/data-access/comparison'

export type ObservationBatch = Readonly<{
  keys: readonly AssetKey[]
  observations: Readonly<Partial<Record<AssetKey, Observation>>>
  asOf: number
  authorizationExpiresAt: number
}>
const allowed = (key: AssetKey) => ['SKR','SOL','JUP','RAY','JTO'].includes(key)
type Validate = (observation: Observation, key: AssetKey, now: number) => boolean

export function validBatch(batch: ObservationBatch, now: number, validate: Validate): boolean {
  return batch.keys.length >= 1 && batch.keys.length <= 5 && new Set(batch.keys).size === batch.keys.length &&
    Object.keys(batch.observations).length === batch.keys.length && batch.keys.every(key => {
      if (!allowed(key)) return false
      const o = batch.observations[key]
      return !!o && validate(o, key, now) && o.snapshot.asOf === batch.asOf && o.snapshot.authorizationExpiresAt === batch.authorizationExpiresAt
    })
}

// One aligned, nonempty subset per refresh. Never merge separate refreshes or hours.
// Fatal access/quota failures and cancellation still fail closed.
export async function collectScope(keys: readonly AssetKey[], load: (key: AssetKey, signal: AbortSignal) => Promise<Observation>, signal: AbortSignal, clock: () => number, validate: Validate, report: (key: AssetKey, result: string) => void = () => {}): Promise<ObservationBatch> {
  const scope = [...keys]
  if (scope.length < 2 || scope.length > 5 || new Set(scope).size !== scope.length || !scope.every(allowed)) throw Error('Invalid scope')
  const observations: Partial<Record<AssetKey, Observation>> = {}
  const started = clock(), asOf = Math.floor(started / 3600) * 3600
  let last = started, expires: number | null = null
  const check = () => {
    const now = clock()
    if (signal.aborted || now < last || Math.floor(now / 3600) * 3600 !== asOf || (expires !== null && now >= expires)) throw Error('Canceled, expired or changed observation window')
    last = now
    return now
  }
  for (const key of scope) {
    check()
    report(key, 'Retrieving…')
    let o: Observation
    try { o = await load(key, signal) }
    catch (error) {
      check()
      const denied = error instanceof Error && 'status' in error && [401, 403, 429, 503].includes(Number(error.status))
      const detail = error instanceof Error && 'detail' in error && typeof error.detail === 'string' ? error.detail : 'Request or observation unavailable'
      report(key, detail)
      if (denied) throw error
      continue
    }
    const now = check()
    if (!validate(o, key, now) || o.snapshot.asOf !== asOf || (expires !== null && o.snapshot.authorizationExpiresAt !== expires)) {
      report(key, 'Observation identity, time or authorization rejected')
      continue
    }
    expires = o.snapshot.authorizationExpiresAt
    observations[key] = o
    report(key, 'Validated')
  }
  const validKeys = scope.filter(key => !!observations[key])
  if (expires === null || validKeys.length === 0) throw Error('No validated market observations')
  const batch = { keys: validKeys, observations, asOf, authorizationExpiresAt: expires }
  if (!validBatch(batch, check(), validate)) throw Error('Unavailable')
  return batch
}

export function selectPair(batch: ObservationBatch | null, left: AssetKey, right: AssetKey): Comparison | null {
  if (!batch || left === right || !batch.keys.includes(left) || !batch.keys.includes(right)) return null
  const skr = batch.observations[left], sol = batch.observations[right]
  return skr && sol && skr.snapshot.asOf === batch.asOf && sol.snapshot.asOf === batch.asOf && skr.snapshot.authorizationExpiresAt === batch.authorizationExpiresAt && sol.snapshot.authorizationExpiresAt === batch.authorizationExpiresAt ? { skr, sol, left, right } : null
}
