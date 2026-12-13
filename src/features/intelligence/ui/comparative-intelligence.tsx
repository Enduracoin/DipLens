import { useState } from 'react'
import { Linking, Text, TouchableOpacity, View } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { DipLensFooter } from '@/features/branding/ui/diplens-footer'
import { DipLensHeader } from '@/features/branding/ui/diplens-header'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
import { comparisonRows, evolutionRows, evolutionChange, HOURS, leadership, PERIODS, type EvolutionPoint, type Hours, type Period } from '../data-access/comparison'
import { APPROVED_ASSETS, ASSET_KEYS, THIN_POOL_WARNING, type AssetKey } from '@/features/markets/data-access/approved-assets'
import { useSharedMarket } from '@/features/markets/ui/shared-market-session'
import { participationMetrics } from '../data-access/participation-metrics'
import { comparisonAxis, returnBarWidth } from '../data-access/chart-metrics'

const utc = (n: number) => new Date(n * 1000).toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const signed = (n: number | null) => n === null ? 'Unavailable' : `${n > 0 ? '+' : ''}${Math.abs(n) > 0 && Math.abs(n) < .005 ? n.toPrecision(2) : n.toFixed(2)}%`
const pp = (n: number) => Math.abs(n) > 0 && Math.abs(n) < .005 ? Math.abs(n).toPrecision(2) : Math.abs(n).toFixed(2)
const count = (n: number | null) => n === null ? 'Unavailable' : n.toLocaleString('en-US')
const periodLabel = (p: Period) => p.startsWith('m') ? `${p.slice(1)} min` : `${p.slice(1)}h`

export function ComparativeIntelligence() {
  const c = useDipLensTheme()
  const { pair, selection, setLeft, setRight, observationNow, historical } = useSharedMarket()
  const { left, right } = selection
  const [mode, setMode] = useState<'performance' | 'matrix' | 'participation' | 'evolution'>('performance')
  const [hours, setHours] = useState<Hours>(24)
  const [period, setPeriod] = useState<Period>('h24')
  const [participationSide, setParticipationSide] = useState<'left' | 'right'>('left')
  const asset = participationSide === 'left' ? left : right
  const [details, setDetails] = useState(false)
  const [linkError, setLinkError] = useState(false)
  const rows = pair ? comparisonRows(pair, observationNow) : null
  const selected = rows?.find(r => r.hours === hours)
  const axis = comparisonAxis(rows ?? [])
  const axisLabel = axis.toLocaleString('en-US', { maximumSignificantDigits: 15 })
  const participation = rows && pair ? (participationSide === 'left' ? pair.skr : pair.sol).participation : null
  const activity = participation?.windows.find(w => w.period === period)
  const derived = participationMetrics(activity)
  const muted = { color: c.muted, fontSize: 14, lineHeight: 20 } as const
  const heading = { color: c.text, fontSize: 18, fontWeight: '700' } as const
  const metric = (label: string, value: string) => <View key={label} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10, paddingVertical: 5, borderBottomWidth: 1, borderColor: c.border }}><Text style={{ ...muted, flex: 1 }}>{label}</Text><Text style={{ color: c.text, fontWeight: '600', textAlign: 'right', flexShrink: 1 }}>{value}</Text></View>
  const choice = (label: string, selected: boolean, onPress: () => void, equalWidth = false) => (
    <TouchableOpacity
      key={label}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={{
        padding: 10,
        borderWidth: 1,
        borderRadius: 8,
        borderColor: selected ? c.primary : c.border,
        backgroundColor: selected ? c.primary : 'transparent',
        ...(equalWidth ? { flex: 1, minWidth: 0, minHeight: 48, justifyContent: 'center' as const } : {}),
      }}
    >
      <Text style={{ color: selected ? c.onPrimary : c.text, fontWeight: '600', fontSize: 14, ...(equalWidth ? { textAlign: 'center' as const } : {}) }}>{label}</Text>
    </TouchableOpacity>
  )
  const assetChoice = (key: AssetKey, selected: AssetKey, other: AssetKey, slot: string, onPress: (key: AssetKey) => void) => <TouchableOpacity key={key} accessibilityRole="button" accessibilityLabel={`${slot} comparison asset ${key}`} accessibilityState={{selected:key===selected, disabled:key===other}} disabled={key===other} onPress={()=>{onPress(key);setDetails(false);setLinkError(false)}} style={{padding:10,borderRadius:8,borderWidth:1,borderColor:key===selected?c.primary:c.border,backgroundColor:key===selected?c.primary:'transparent',opacity:key===other ? .4 : 1}}><Text style={{color:key===selected?c.onPrimary:c.text,fontWeight:'600'}}>{key}</Text></TouchableOpacity>
  return (
    <DipLensPage>
      <DipLensHeader />
      <Text accessibilityRole="header" style={{ ...heading, fontSize: 26 }}>Comparative Intelligence</Text>
      <Text style={muted}>Compare two distinct assets over identical completed-hour price windows. Explore trading participation separately.</Text>
      <DipLensCard elevated>
        <Text style={heading}>{left} / {right}</Text>
        <Text style={muted}>{APPROVED_ASSETS[left].description}{'\n'}{APPROVED_ASSETS[right].description}</Text>
        <Text style={muted}>First comparison asset</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ASSET_KEYS.map(k => assetChoice(k, left, right, 'First', setLeft))}</View>
        <Text style={muted}>Second comparison asset</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{ASSET_KEYS.map(k => assetChoice(k, right, left, 'Second', setRight))}</View>
        {left === 'JTO' || right === 'JTO' ? <Text style={{...muted, color:c.caution}}>{THIN_POOL_WARNING}</Text> : null}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {choice('Performance', mode === 'performance', () => setMode('performance'), true)}
            {choice('Leadership Matrix', mode === 'matrix', () => setMode('matrix'), true)}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {choice('Participation', mode === 'participation', () => setMode('participation'), true)}
            {choice('Leadership Evolution', mode === 'evolution', () => setMode('evolution'), true)}
          </View>
        </View>
        {rows && pair ? <>
          {historical ? <Text style={{ ...muted, color: c.caution }}>Historical snapshot · Window ended {utc(pair.skr.snapshot.asOf)}.</Text> : null}
          {mode !== 'participation' && mode !== 'evolution' ? <Text style={muted}>All price windows end: {utc(pair.skr.snapshot.asOf)}. Completed hourly closes; not live tick prices.</Text> : null}
          {mode === 'performance' && selected ? <>
            <Text style={heading}>Multi-Timeframe Performance</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{HOURS.map(h => choice(`${h}h`, hours === h, () => setHours(h)))}</View>
            {[{ name: left, value: selected.skr }, { name: right, value: selected.sol }].map(r => {
              const fraction = returnBarWidth(r.value, axis)
              const width = `${fraction ?? 0}%` as const
              return <View key={r.name} style={{ gap: 3 }}>
                <Text style={muted}>{r.name} · {signed(r.value)}</Text>
                <View style={{ flexDirection: 'row', height: 14 }}>
                  <View style={{ flex: 1, alignItems: 'flex-end', borderRightWidth: 1, borderColor: c.muted }}>{r.value !== null && r.value < 0 ? <View style={{ width, height: 14, backgroundColor: c.negative }} /> : null}</View>
                  <View style={{ flex: 1 }}>{r.value !== null && r.value > 0 ? <View style={{ width, height: 14, backgroundColor: c.positive }} /> : null}</View>
                </View>
              </View>
            })}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={muted}>−{axisLabel}%</Text>
              <Text style={muted}>0%</Text>
              <Text style={muted}>+{axisLabel}%</Text>
            </View>
            <Text style={muted}>USD closing-price returns. Same scale for both assets and all six durations in this refresh. Missing returns are unavailable, not zero.</Text>
            <Text style={heading}>{selected.leader === 'Unavailable' ? 'Relative result unavailable' : selected.leader === 'Tie' ? 'Equal at numerical precision' : `${selected.leader} leads by ${pp(selected.difference!)} percentage points`}</Text>
            <Text style={muted}>Window starts: {utc(selected.startAt)}{'\n'}Window ends: {utc(selected.endAt)}</Text>
            <Text style={heading}>Price return details</Text>
            {metric(`${left} ${hours}h USD price return`, signed(selected.skr))}
            {metric(`${right} ${hours}h USD price return`, signed(selected.sol))}
          </> : null}
          {mode === 'matrix' ? <>
            <Text style={heading}>Relative Leadership Matrix</Text>
            {rows.map(r => <View key={r.hours} style={{ gap: 3, borderBottomWidth: 1, borderColor: c.border, paddingBottom: 8 }}>
              <Text style={{ color: c.text, fontWeight: '700' }}>{r.hours}h · {r.leader === 'Unavailable' ? 'Unavailable' : r.leader === 'Tie' ? 'Tie' : `${r.leader} leads by ${pp(r.difference!)} percentage points`}</Text>
              <Text style={{ color: c.text, fontSize: 14 }}>{left} {signed(r.skr)} · {right} {signed(r.sol)}</Text>
              <Text style={muted}>{utc(r.startAt)} → {utc(r.endAt)}</Text>
            </View>)}
            <Text style={{ color: c.caution, fontSize: 14, lineHeight: 20 }}>{leadership(rows)}</Text>
          </> : null}
          {mode === 'evolution' ? <LeadershipEvolution left={left} right={right} points={evolutionRows(pair, observationNow)} /> : null}
          {mode === 'participation' ? <>
            <Text style={heading}>Trading Participation Intelligence</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>{choice(left, participationSide === 'left', () => setParticipationSide('left'))}{choice(right, participationSide === 'right', () => setParticipationSide('right'))}</View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{PERIODS.map(p => choice(periodLabel(p), period === p, () => setPeriod(p)))}</View>
            <Text style={muted}>{asset} · provider-reported rolling {periodLabel(period)} pool statistics. Exact window end and start are unknown; not synchronized with hourly price observations.</Text>
            <Text style={heading}>{asset} · Proportion of executed swaps</Text>
            <Text style={muted}>Selected rolling {periodLabel(period)} pool window · {count(activity?.tradeCount ?? null)} total executed swaps</Text>
            {derived.buySharePct !== null && derived.sellSharePct !== null ? <View accessible accessibilityLabel={`Buy executions ${derived.buySharePct.toFixed(2)} percent; sell executions ${derived.sellSharePct.toFixed(2)} percent of swaps`} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', height: 20, borderRadius: 5, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
                <View style={{ width: `${derived.buySharePct}%`, backgroundColor: c.positive }} />
                <View style={{ flex: 1, backgroundColor: c.negative }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={{ color: c.positive, fontSize: 14, flex: 1 }}>Buy: {count(activity?.buys ?? null)} ({derived.buySharePct.toFixed(2)}%)</Text>
                <Text style={{ color: c.negative, fontSize: 14, textAlign: 'right', flex: 1 }}>Sell: {count(activity?.sells ?? null)} ({derived.sellSharePct.toFixed(2)}%)</Text>
              </View>
            </View> : <Text style={muted}>Execution distribution unavailable: valid nonzero trade totals required.</Text>}
            <Text style={muted}>Execution counts, not dollar flows or token quantities.</Text>
            <Text style={heading}>Trading participation details</Text>
            {metric('Executed trades (swaps)', count(activity?.tradeCount ?? null))}
            {metric('Buy executions', count(activity?.buys ?? null))}
            {metric('Sell executions', count(activity?.sells ?? null))}
            {metric('Unique trading wallets', count(activity?.uniqueWallets ?? null))}
            {metric('USD trading volume', activity?.volumeUsd == null ? 'Unavailable' : `$${activity.volumeUsd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)}
            <Text style={heading}>Derived participation metrics</Text>
            <Text style={muted}>Same selected rolling {periodLabel(period)} pool window. Calculated from the reported totals above.</Text>
            {metric('Average USD value per executed swap', derived.averageUsdPerSwap === null ? 'Unavailable' : `$${derived.averageUsdPerSwap.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`)}
            {metric('Average swaps per participating wallet', derived.averageSwapsPerWallet === null ? 'Unavailable' : derived.averageSwapsPerWallet.toFixed(2))}
            {metric('Buy executions (% of swaps)', derived.buySharePct === null ? 'Unavailable' : `${derived.buySharePct.toFixed(2)}%`)}
            {metric('Sell executions (% of swaps)', derived.sellSharePct === null ? 'Unavailable' : `${derived.sellSharePct.toFixed(2)}%`)}
            <Text style={muted}>Execution shares count swaps, not dollar flows. Averages do not describe the distribution of individual swap sizes or wallet activity.</Text>
            {participation ? <Text style={muted}>Snapshot request started: {utc(participation.requestStartedAt)}. Provider observation time unknown.</Text> : null}
            <Text style={muted}>Wallets are not people. Multiple swaps can occur in one transaction. Buy/sell counts do not measure net dollar flow. No cross-asset participation comparison is made.</Text>
          </> : null}
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={() => setDetails(x => !x)}><Text style={{ color: c.primary, fontWeight: '600' }}>{details ? 'Hide metric explanations' : 'ⓘ Explain measurements and evidence'}</Text></TouchableOpacity>
          {details ? <View style={{ gap: 6 }}>
            <Text style={muted}>Price return = (ending USD close − starting USD close) ÷ starting USD close × 100. Percentage points (pp) are the difference between those returns before rounding. Outperformance can occur while both assets decline. Zero-volume endpoint closes are excluded from comparisons.</Text>
            <Text style={muted}>Trade count = provider-reported buys + sells. Unique wallets use the provider&apos;s distinct count, never the sum of buyers and sellers. USD volume is dollar value traded, not token quantity or count of trades. Missing data is not zero.</Text>
            <Text style={muted}>Average USD per swap = reported USD volume ÷ executed swaps. Average swaps per wallet = executed swaps ÷ distinct participating wallets. Buy and sell shares = corresponding execution count ÷ all swaps × 100. Zero denominators or inconsistent inputs are unavailable. These statistics describe the same rolling pool window, not net flows or individual people.</Text>
            <Text style={muted}>{left} snapshot request started: {utc(pair.skr.snapshot.retrievedAt)}. {right} snapshot request started: {utc(pair.sol.snapshot.retrievedAt)}. Pool identity and attribution validated; news, security and fundamentals not verified.</Text>
            <Text style={muted}>{left} pool: {pair.skr.snapshot.pool}{'\n'}{right} pool: {pair.sol.snapshot.pool}</Text>
          </View> : null}
          <TouchableOpacity accessibilityRole="link" onPress={() => { setLinkError(false); void Linking.openURL('https://www.coingecko.com/en/api').catch(() => setLinkError(true)) }}><Text style={{ color: c.primary, textDecorationLine: 'underline', fontSize: 14 }}>On-chain data provided by GeckoTerminal</Text></TouchableOpacity>
        </> : <Text style={muted}>No current aligned observations. Use Refresh Intelligence above.</Text>}
        {linkError ? <Text style={muted}>Attribution link unavailable.</Text> : null}
        <Text style={muted}>Selected pools only, not market-wide prices. For information only; no trading recommendation.</Text>
      </DipLensCard>
      <DipLensFooter />
    </DipLensPage>
  )
}


const signedPoints = (n: number | null) => n === null ? 'Unavailable' : `${n > 0 ? '+' : n < 0 ? '−' : ''}${pp(n)}`

function LeadershipEvolution({ points, left, right }: { points: EvolutionPoint[] | null; left: AssetKey; right: AssetKey }) {
  const c = useDipLensTheme()
  const [history, setHistory] = useState(24)
  const [width, setWidth] = useState(0)
  const [expanded, setExpanded] = useState(false)
  const muted = {color:c.muted,fontSize: 14,lineHeight: 20} as const
  const title = {color:c.text,fontSize:18,fontWeight:'700'} as const
  if (!points) return <><Text style={title}>Relative Leadership Evolution</Text><Text style={muted}>Hourly history unavailable. A compatible backend and a successful refresh are required.</Text></>
  const rows = points.slice(-history)
  const valid = rows.filter(r => r.difference !== null)
  const axis = Math.max(0.01, ...valid.map(r => Math.abs(r.difference!)))
  const label = axis.toLocaleString('en-US',{maximumSignificantDigits:5})
  const plotHeight = 144
  const pad = 4
  const x = (i: number) => pad + (width-2*pad)*i/(rows.length-1)
  const y = (v: number) => pad + (1-v/axis)*(plotHeight-2*pad)/2
  const latest = rows[rows.length-1], previous = rows[rows.length-2]
  const result = evolutionChange(rows)
  const legend = (p: EvolutionPoint) => `${p.leader}${p.difference === null ? '' : ` · ${pp(p.difference)} percentage points`}`
  return <>
    <Text style={title}>Relative Leadership Evolution</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{[12,24,48].map(h => <TouchableOpacity key={h} accessibilityRole="button" accessibilityState={{selected:history===h}} onPress={()=>setHistory(h)} style={{padding:10,borderWidth:1,borderRadius:8,borderColor:history===h?c.primary:c.border,backgroundColor:history===h?c.primary:'transparent'}}><Text style={{color:history===h?c.onPrimary:c.text,fontWeight:'600'}}>{h}h history</Text></TouchableOpacity>)}</View>
    <Text style={muted}>{left} minus {right} · Successive completed 1-hour USD price returns. Positive values mean {left} leads; negative values mean {right} leads.</Text>
    <Text style={{...muted,color:c.positive}}>+{label} percentage points · {left} leads</Text>
    {valid.length ? <View accessible accessibilityLabel={`Hourly relative return chart, ${valid.length} of ${rows.length} windows available. Latest differential ${signedPoints(latest.difference)} percentage points.`} onLayout={event=>setWidth(event.nativeEvent.layout.width)} style={{height:plotHeight,borderWidth:1,borderColor:c.border,position:'relative',overflow:'hidden'}}>
      <View style={{position:'absolute',left:0,right:0,top:plotHeight/2,height:1,backgroundColor:c.muted}} />
      {width>2*pad ? rows.map((r,i)=>{
        const v=r.difference, before=rows[i-1]?.difference
        if(v===null) return null
        const px=x(i), py=y(v)
        let segment=null
        if(i>0 && before!==null && before!==undefined){
          const ax=x(i-1), ay=y(before), dx=px-ax, dy=py-ay, length=Math.hypot(dx,dy)
          segment=<View style={{position:'absolute',left:(ax+px-length)/2,top:(ay+py)/2-1,width:length,height:2,backgroundColor:c.primary,transform:[{rotate:`${Math.atan2(dy,dx)}rad`}]}} />
        }
        return <View key={r.endAt} pointerEvents="none" style={{position:'absolute',left:0,right:0,top:0,bottom:0}}>{segment}<View style={{position:'absolute',left:px-2.5,top:py-2.5,width:5,height:5,borderRadius:3,backgroundColor:c.primary}} /></View>
      }):null}
      <View pointerEvents="none" style={{position:'absolute',top:plotHeight/2+2,left:4}}><Text style={{color:c.muted,fontSize:10}}>0</Text></View>
    </View>:<Text style={muted}>Chart unavailable: no aligned observed returns.</Text>}
    <Text style={{...muted,color:c.negative}}>−{label} percentage points · {right} leads</Text>
    <View style={{flexDirection:'row',justifyContent:'space-between',gap:8}}><Text style={{...muted,flex:1}}>{utc(rows[0].endAt)}</Text><Text style={{...muted,flex:1,textAlign:'right'}}>{utc(latest.endAt)}</Text></View>
    <Text style={muted}>Window ending times (UTC) · {valid.length}/{rows.length} available. Lines connect consecutive valid observations only; gaps are not interpolated. Chart scale applies to the selected history.</Text>
    <Text style={title}>{result.assessment}</Text>
    <Text style={muted}>Change in {left}-minus-{right} return differential between the latest two consecutive 1-hour windows</Text>
    <Text style={{color:c.text,fontSize:22,fontWeight:'700'}}>{signedPoints(result.change)}{result.change===null?'':' percentage points'}</Text>
    <Text style={muted}>Previous window: {utc(previous.startAt)} → {utc(previous.endAt)}{'\n'}{legend(previous)} · {left} {signed(previous.skr)} · {right} {signed(previous.sol)}</Text>
    <Text style={muted}>Latest window: {utc(latest.startAt)} → {utc(latest.endAt)}{'\n'}{legend(latest)} · {left} {signed(latest.skr)} · {right} {signed(latest.sol)}</Text>
    <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(x=>!x)}><Text style={{color:c.primary,fontWeight:'600'}}>{expanded?'Hide hourly observations':'Explore hourly observations'}</Text></TouchableOpacity>
    {expanded ? rows.map(r=><View key={r.endAt} style={{gap:3,borderBottomWidth:1,borderColor:c.border,paddingBottom:6}}><Text style={muted}>{utc(r.startAt)} → {utc(r.endAt)}</Text><Text style={{color:c.text}}>{left} {signed(r.skr)} · {right} {signed(r.sol)}</Text><Text style={muted}>{left} minus {right}: {signedPoints(r.difference)}{r.difference===null?'':' percentage points'}</Text></View>):null}
    <Text style={muted}>Differential = {left} return minus {right} return. Change = latest differential minus previous differential, calculated before rounding. Relative leadership may change while both prices fall. Actual capital flows and the exact intrahour reversal time are not established.</Text>
  </>
}
