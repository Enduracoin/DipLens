import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type PropsWithChildren } from 'react'
import { AppState, Text, TouchableOpacity, View } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { createMMKV } from 'react-native-mmkv'
import { fetchScope, validateObservation, validateRetainedObservation } from '@/features/intelligence/data-access/comparison-client'
import { ASSET_KEYS, isAssetKey, normalizeWatchlist, refreshScope, type AssetKey } from '../data-access/approved-assets'
import { selectPair, validBatch, type ObservationBatch } from '../data-access/scoped-observations'
import { createMarketSession } from '../data-access/market-session'
import { fetchNews } from '../../news/data-access/news-client'
import { freshNews, type NewsBatch } from '../../news/data-access/news'
import { createIntelligenceRefresh } from '../data-access/intelligence-refresh'
import { hasReviewCode, reviewRevision, subscribeReview } from '../../access/data-access/review-access'
import { restoreReview, reviewExpired, removeReview } from '../../access/data-access/secure-review'
import { ReviewAccessCard } from '../../access/ui/review-access-card'
import { localTimestamp } from '../data-access/presentation'

import { providerNowSeconds as nowSeconds } from '../data-access/provider-clock'
const valid = (batch: ObservationBatch, now: number) => validBatch(batch, now, validateRetainedObservation)
const accept = (batch: ObservationBatch, now: number) => validBatch(batch, now, validateObservation)
const WATCHLIST_KEY = 'watchlist-v1'
type Store = ReturnType<typeof createMarketSession<ObservationBatch, readonly AssetKey[]>>
type NewsStore = ReturnType<typeof createIntelligenceRefresh<NewsBatch>>
type Selection = { market: AssetKey; left: AssetKey; right: AssetKey; watchlist: AssetKey[] }
type SessionContext = { hour: number; store: Store; newsStore: NewsStore; selection: Selection; setMarket: (key: AssetKey) => void; setLeft: (key: AssetKey) => void; setRight: (key: AssetKey) => void; toggleWatch: (key: AssetKey) => void; preferenceError: boolean; accessReady:boolean; accessSaved:boolean; accessError:boolean }
const Session = createContext<SessionContext | null>(null)

export function SharedMarketProvider({ children }: PropsWithChildren) {
  const [preferences] = useState(() => {
    try {
      const storage = createMMKV({ id: 'diplens-watchlist' })
      const raw = storage.getString(WATCHLIST_KEY)
      return { storage, watchlist: normalizeWatchlist(raw ? JSON.parse(raw) : ASSET_KEYS), error: false }
    } catch { return { storage: null, watchlist: [...ASSET_KEYS], error: true } }
  })
  const [selection, setSelection] = useState<Selection>({ market: 'SKR', left: 'SKR', right: 'SOL', watchlist: preferences.watchlist })
  const [preferenceError, setPreferenceError] = useState(preferences.error)
  const selectionRef = useRef(selection)
  const update = (next: Selection) => { selectionRef.current = next; setSelection(next) }
  const setMarket = (key: AssetKey) => { if (isAssetKey(key)) update({ ...selectionRef.current, market: key }) }
  const setLeft = (key: AssetKey) => { if (isAssetKey(key) && key !== selectionRef.current.right) update({ ...selectionRef.current, left: key }) }
  const setRight = (key: AssetKey) => { if (isAssetKey(key) && key !== selectionRef.current.left) update({ ...selectionRef.current, right: key }) }
  const toggleWatch = (key: AssetKey) => {
    if (!isAssetKey(key)) return
    const current = selectionRef.current
    const watchlist = normalizeWatchlist(current.watchlist.includes(key) ? current.watchlist.filter(k => k !== key) : [...current.watchlist, key])
    try {
      if (!preferences.storage) throw Error('Preferences unavailable')
      preferences.storage.set(WATCHLIST_KEY, JSON.stringify(watchlist))
      setPreferenceError(false)
    } catch { setPreferenceError(true) }
    update({ ...current, watchlist })
  }
  const [hour, setHour] = useState(() => Math.floor(nowSeconds() / 3600))
  const [store] = useState(() => createMarketSession<ObservationBatch, readonly AssetKey[]>(async (signal, scope, report) => {
    if (AppState.currentState !== 'active' || !scope) throw Error('Inactive app or missing scope')
    const batch = await fetchScope(scope, signal, report)
    if (AppState.currentState !== 'active') throw Error('Inactive app')
    return batch
  }, valid, nowSeconds, accept))
  const [newsStore] = useState(() => createIntelligenceRefresh<NewsBatch>(
    keys => store.refresh(keys), store.cancel, async (key,signal) => {
      if (AppState.currentState !== 'active' || !hasReviewCode()) throw Error('News unavailable')
      const result = await fetchNews(key, signal)
      if (AppState.currentState !== 'active') throw Error('News unavailable')
      return result
    }, b => freshNews(b,nowSeconds()), () => store.getSnapshot().blocked))
  const revision = useSyncExternalStore(subscribeReview,reviewRevision,reviewRevision)
  const coordinator = useSyncExternalStore(newsStore.subscribe,newsStore.getSnapshot,newsStore.getSnapshot)
  const [accessReady,setAccessReady] = useState(false)
  const [accessError,setAccessError] = useState(false)
  const attempted = useRef(-1)
  const expiryHandled = useRef(false)
  useEffect(()=>{
    let mounted=true
    void restoreReview().catch(()=>{if(mounted)setAccessError(true)}).finally(()=>{if(mounted)setAccessReady(true)})
    return ()=>{mounted=false}
  },[])
  useEffect(()=>subscribeReview(()=>newsStore.cancel()),[newsStore])
  useEffect(() => {
    const activate = (active:boolean) => {store.setActive(active);newsStore.setActive(active)}
    const sub = AppState.addEventListener('change', state => {
      setHour(Math.floor(nowSeconds() / 3600))
      activate(state === 'active')
    })
    activate(AppState.currentState === 'active')
    const timer = setInterval(() => {
      store.checkFreshness(); newsStore.checkFreshness(); setHour(Math.floor(nowSeconds() / 3600))
      if(hasReviewCode() && reviewExpired() && !expiryHandled.current){expiryHandled.current=true;newsStore.cancel();void removeReview().catch(()=>{})}
    }, 1000)
    return () => {sub.remove();clearInterval(timer);activate(false)}
  }, [store, newsStore])
  // Exactly one automatic foreground attempt per restored or newly entered credential.
  // Never retry on navigation, resume, failure or an hourly rollover.
  useEffect(()=>{
    if(!accessReady||!hasReviewCode()||reviewExpired()||!coordinator.active||coordinator.busy||attempted.current===revision)return
    attempted.current=revision
    const current=selectionRef.current
    void newsStore.refresh(refreshScope(current.market,current.left,current.right,current.watchlist))
  },[accessReady,revision,coordinator.active,coordinator.busy,newsStore])
  return <Session.Provider value={{ hour, store, newsStore, selection, setMarket, setLeft, setRight, toggleWatch, preferenceError, accessReady, accessSaved:hasReviewCode()&&!reviewExpired(), accessError }}>{children}</Session.Provider>
}

function useStore(context: SessionContext) {
  const { store, newsStore, selection } = context
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
  const newsState = useSyncExternalStore(newsStore.subscribe, newsStore.getSnapshot, newsStore.getSnapshot)
  const now = nowSeconds()
  const batch = state.active && AppState.currentState === 'active' && state.pair && state.lastSuccessfulRefresh !== null && now >= state.lastSuccessfulRefresh && valid(state.pair, now) ? state.pair : null
  const scope = refreshScope(selection.market, selection.left, selection.right, selection.watchlist)
  const newsFor = (key:AssetKey) => { const item=newsState.items[key]; return newsState.active && AppState.currentState === 'active' && item && freshNews(item,now) ? item : null }
  const news = newsFor(selection.market)
  return { ...context, ...state, newsState, news, newsFor, observationNow: now, historical: !!batch && batch.asOf < Math.floor(now / 3600) * 3600, newsHistorical: !!news && Math.floor(news.retrievedAt / 3600) < Math.floor(now / 3600), batch, pair: selectPair(batch, selection.left, selection.right), scope,
    status: state.active && state.pair && !batch ? 'Observations unavailable. Refresh manually.' : state.status,
    refresh: () => { if (context.accessSaved && !store.getSnapshot().busy) return newsStore.refresh(scope) },
    refreshNews: (key: AssetKey) => { if (context.accessSaved && !store.getSnapshot().busy) return newsStore.refreshNews(key) } }
}

export function useSharedMarket() {
  const context = useContext(Session)
  if (!context) throw Error('Shared market session is unavailable')
  return useStore(context)
}

function RefreshStatusContent({ context }: { context: SessionContext }) {
  const c = useDipLensTheme()
  const { batch, scope, lastSuccessfulRefresh, active, busy, status, results, refresh, newsState, newsFor, historical, accessReady, accessSaved, accessError } = useStore(context)
  const [expanded, setExpanded] = useState(false)
  const disabled = !active || !accessReady || !accessSaved || busy || newsState.busy
  const muted = { color: c.muted, fontSize: 14, lineHeight: 20 } as const
  const missing = !!batch && scope.some(key => !batch.keys.includes(key))
  const normal = status === 'All requested asset observations validated.' || status === 'Previous validated observations retained. Refresh manually for new data.'
  if(!accessReady)return <Text style={muted}>Loading saved access…</Text>
  if(!accessSaved)return <View style={{gap:8}}>{accessError?<Text style={muted}>Saved access unavailable. Enter your code again.</Text>:null}<ReviewAccessCard /></View>
  return <View style={{ gap: 6, paddingVertical: 2 }}>
    <Text style={{ color: c.text, fontSize: 14, fontWeight: '600' }}>{lastSuccessfulRefresh === null ? 'Not yet refreshed' : `Last refresh: ${localTimestamp(lastSuccessfulRefresh, true)}`}</Text>
    <Text accessibilityLiveRegion="polite" style={{ ...muted, color: missing || !batch ? c.caution : c.muted }}>{batch && normal ? `Validated: ${batch.keys.join(', ')} · ${scope.filter(k=>batch.keys.includes(k)).length}/${scope.length}` : status}</Text>
    {historical && batch ? <Text style={{ ...muted, color: c.caution }}>Historical snapshot · Window ended {localTimestamp(batch.asOf)}. Refresh manually for newer data.</Text> : null}
    {batch && !normal ? <Text style={muted}>Displayed validated assets: {batch.keys.join(', ')}</Text> : null}
    {missing ? <Text style={{ ...muted, color: c.caution }}>Some requested observations are unavailable. Refresh later for new data.</Text> : null}
    {!batch && lastSuccessfulRefresh !== null ? <Text style={{ ...muted, color: c.caution }}>Last successful refresh only — no current observations.</Text> : null}
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled, busy }} disabled={disabled} onPress={() => { if (AppState.currentState === 'active') void refresh() }} style={{ backgroundColor: c.primary, borderRadius: 10, padding: 12, alignItems: 'center', opacity: disabled ? .6 : 1 }}>
      <Text style={{ color: c.onPrimary, fontWeight: '700' }}>{busy ? 'Loading market data…' : newsState.busy ? 'Checking news…' : 'Refresh Intelligence'}</Text>
    </TouchableOpacity>
    <Text accessibilityLiveRegion="polite" style={muted}>{newsState.status} · News responses retained: {scope.filter(k=>newsFor(k)).length}/{scope.length}</Text>
    <Text style={muted}>Next: {scope.join(', ')} · up to {scope.length * 3} upstream attempts</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={{ minHeight: 48, justifyContent: 'center' }}>
      <Text style={{ color: c.primary, fontSize: 14, fontWeight: '600' }}>{expanded ? 'Hide refresh details −' : 'Refresh details +'}</Text>
    </TouchableOpacity>
    {expanded ? <View style={{ gap: 4, borderTopWidth: 1, borderColor: c.border, paddingTop: 6 }}>
      <Text style={muted}>{status}</Text>
      {scope.map(key => <Text key={key} style={muted}>{key}: {results[key] ?? 'Not requested in last attempt'} · {batch?.keys.includes(key) ? 'Market displayed' : 'Market unavailable'} · {newsState.results[key] ? `News: ${newsState.results[key]}` : 'News not requested in last attempt'} · {newsFor(key) ? `${newsFor(key)!.items.length} headlines retained` : 'No news response retained'}</Text>)}
      {batch ? <Text style={muted}>Completed price windows end: {new Date(batch.asOf * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC ({localTimestamp(batch.asOf)}). Rolling participation observation time unknown.</Text> : null}
      <Text style={muted}>Intelligence loads once per authorized launch. Switching tabs or selections does not fetch data. Observations remain in memory and expire after 24 hours from retrieval, on session termination, or at authorization end, whichever comes first.</Text>
    </View> : null}
  </View>
}

// Headers outside the primary tab layout do not create their own session.
export function SharedRefreshStatus() {
  const context = useContext(Session)
  return context ? <RefreshStatusContent context={context} /> : null
}
