import type { Comparison } from '../../intelligence/data-access/comparison'

export type MarketSessionState<T = Comparison> = Readonly<{
  pair: T | null
  lastSuccessfulRefresh: number | null
  busy: boolean
  active: boolean
  status: string
  blocked: boolean
  results: Readonly<Record<string,string>>
}>

// Session-only coordinator. The owner of this store is the tab layout, not a screen.
// No provider data is persisted. The clock and validation are injected for testability.
export function createMarketSession<T = Comparison, S = undefined>(
  load: (signal: AbortSignal, scope: S | undefined, report: (key: string, result: string) => void) => Promise<T>,
  valid: (pair: T, now: number) => boolean,
  clock: () => number,
  accept: (pair: T, now: number) => boolean = valid,
) {
  let state: MarketSessionState<T> = { pair: null, lastSuccessfulRefresh: null, busy: false, active: false, status: 'Awaiting authorized intelligence retrieval.', blocked: false, results: {} }
  const listeners = new Set<() => void>()
  let pending: AbortController | null = null
  const publish = (change: Partial<MarketSessionState<T>>) => {
    state = { ...state, ...change }
    for (const notify of listeners) notify()
  }
  const checkFreshness = () => {
    const now = clock()
    if (state.pair && (state.lastSuccessfulRefresh === null || now < state.lastSuccessfulRefresh || !valid(state.pair, now))) {
      publish({ pair: null, status: 'Observations expired. Refresh manually.' })
    }
  }
  const setActive = (active: boolean) => {
    if (active === state.active) return
    if (!active) {
      pending?.abort()
      checkFreshness()
      publish({ active: false, status: state.pair ? 'Previous observations retained in memory. Refresh paused.' : 'Refresh paused. No current observations.' })
    } else {
      checkFreshness()
      publish({ active: true, status: state.pair ? 'Previous validated observations retained. Refresh manually for new data.' : 'No current observations available.' })
    }
  }
  const refresh = async (scope?: S) => {
    if (!state.active || pending) return false
    const ctrl = new AbortController()
    pending = ctrl
    checkFreshness()
    publish({ busy: true, blocked: false, results: {}, status: state.pair ? 'Refreshing selected assets… Showing previous observations until validation completes.' : 'Retrieving selected assets…' })
    try {
      const pair = await load(ctrl.signal, scope, (key, result) => {
        if (!ctrl.signal.aborted && state.active) publish({ results: { ...state.results, [key]: result } })
      })
      if (ctrl.signal.aborted || !state.active) return false
      const now = clock()
      if (!accept(pair, now) || !valid(pair, now)) throw Error('Observations unavailable')
      const failures = Object.values(state.results).some(result => result !== 'Validated')
      publish({ pair, lastSuccessfulRefresh: now, status: failures ? 'Partial market coverage. Available observations validated; unavailable assets excluded.' : 'All requested asset observations validated.' })
      return true
    } catch (error) {
      if (!ctrl.signal.aborted && state.active) {
        checkFreshness()
        const accessDenied=error instanceof Error && 'status' in error && error.status===401
        const throttled=error instanceof Error && 'status' in error && error.status===429
        const blocked=error instanceof Error && 'status' in error && [401,403,429,503].includes(Number(error.status))
        publish({ blocked, status: accessDenied ? 'Review code rejected. Clear saved access in Settings and enter the current code.' : throttled ? 'Rate limit reached. Try again manually later.' : blocked ? 'Provider access, quota or service unavailable. Remaining requests stopped.' : state.pair ? 'New market observations unavailable. Showing previous validated observations; timestamp unchanged.' : 'New market observations unavailable. No current observations displayed. Try again manually later.' })
      }
      return false
    } finally {
      if (pending === ctrl) {
        pending = null
        publish({ busy: false })
      }
    }
  }
  return {
    getSnapshot: () => state,
    subscribe: (notify: () => void) => { listeners.add(notify); return () => { listeners.delete(notify) } },
    refresh, setActive, checkFreshness,
    cancel: () => pending?.abort(),
  }
}
