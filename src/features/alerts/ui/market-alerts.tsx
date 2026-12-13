import { useState } from 'react'
import { Linking, Text, TouchableOpacity, View } from 'react-native'
import { useRouter } from 'expo-router'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
import { DipLensHeader } from '@/features/branding/ui/diplens-header'
import { DipLensFooter } from '@/features/branding/ui/diplens-footer'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { APPROVED_ASSETS, ASSET_KEYS, THIN_POOL_WARNING } from '@/features/markets/data-access/approved-assets'
import { formatUsd, localTimestamp, signedPct } from '@/features/markets/data-access/presentation'
import { validateRetainedObservation } from '@/features/intelligence/data-access/comparison-client'
import { useSharedMarket } from '@/features/markets/ui/shared-market-session'
import { filterAlerts } from '../data-access/alert-preferences'
import { useAlertPreferences } from '../data-access/use-alert-preferences'
import { deriveMarketAlerts } from '../data-access/market-alerts'

const titles = { decline: 'Significant decline', rise: 'Significant rise', volume: 'Elevated USD trading volume', recovery: 'Preliminary recovery' } as const

export function MarketAlerts() {
  const c = useDipLensTheme()
  const router = useRouter()
  const { batch, observationNow, selection, setMarket } = useSharedMarket()
  const { preferences, setPreferences, storageError } = useAlertPreferences()
  const { watchedOnly } = preferences
  const [linkError, setLinkError] = useState(false)
  const report = deriveMarketAlerts(batch, ASSET_KEYS, observationNow, validateRetainedObservation)
  const alerts = filterAlerts(report.alerts, preferences, selection.watchlist)
  const muted = { color: c.muted, fontSize: 14, lineHeight: 20 } as const
  return <DipLensPage>
    <DipLensHeader />
    <Text accessibilityRole="header" style={{color:c.text,fontSize:26,fontWeight:'700'}}>Market Event Alerts</Text>
    <Text style={muted}>Rule-based observations from your last market refresh. In-app only; no push notifications or background monitoring.</Text>
    <DipLensCard elevated>
      <Text style={{color:c.text,fontSize:18,fontWeight:'700'}}>{report.asOf===null?'No validated observations':`${alerts.length} rule matches`}</Text>
      {report.asOf!==null?<Text style={{...muted,color:report.historical?c.caution:c.muted}}>{report.historical?'Historical snapshot · ':'Completed-hour window · '}{localTimestamp(report.asOf)}</Text>:null}
      <Text style={muted}>Asset coverage {report.observed}/{report.total} · 24h return coverage {report.priceCoverage}/{report.total} · Relative volume coverage {report.volumeCoverage}/{report.total}</Text>
      <TouchableOpacity accessibilityRole="checkbox" accessibilityState={{checked:watchedOnly}} onPress={()=>setPreferences({...preferences,watchedOnly:!watchedOnly})} style={{padding:10,borderWidth:1,borderColor:c.border,borderRadius:8}}><Text style={{color:c.primary,fontWeight:'600'}}>{watchedOnly?'✓ ':'○ '}Show watched assets only</Text></TouchableOpacity>
      {report.asOf===null?<Text style={muted}>Refresh Intelligence to evaluate the rules.</Text>:!alerts.length?<Text style={muted}>{watchedOnly&&selection.watchlist.length===0?'No watched assets selected.': 'No enabled rule matches in the displayed scope. Missing observations are not evidence of normal market activity.'}</Text>:null}
      {storageError?<Text style={{...muted,color:c.caution}}>Alert preferences could not be saved.</Text>:null}
      <Text style={muted}>Enabled rules: {preferences.kinds.length ? preferences.kinds.map(k=>titles[k]).join(', ') : 'None'}. Change in Settings.</Text>
      <Text style={muted}>Rules: 24h price move of at least 8%; 24h USD volume at least 2× preceding 24h; preliminary recovery after a qualifying decline using the existing validated recovery rule. Multiple rules can match one asset.</Text>
    </DipLensCard>
    {alerts.map(a=><DipLensCard key={`${a.asset}-${a.kind}`}>
      <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',gap:8,flexWrap:'wrap'}}><Text style={{color:c.text,fontSize:17,fontWeight:'700'}}>{a.asset} · {APPROVED_ASSETS[a.asset].name}</Text><Text style={{color:c.caution,fontWeight:'700'}}>{a.kind==='volume'?`${a.value.toFixed(2)}×`:signedPct(a.value)}</Text></View>
      <Text style={{color:c.text,fontWeight:'600'}}>{titles[a.kind]}</Text>
      <Text style={muted}>{a.kind==='volume'?`24h pool volume ${a.volumeUsd===null?'Unavailable':formatUsd(a.volumeUsd)} · compared with preceding 24h.`:a.kind==='recovery'?'Recovery from the lowest 24h hourly close. Sustained reversal unconfirmed.':'24h completed close-to-close return.'}</Text>
      <Text style={muted}>{APPROVED_ASSETS[a.asset].description}</Text>
      {a.asset==='JTO'?<Text style={{...muted,color:c.caution}}>{THIN_POOL_WARNING}</Text>:null}
      <TouchableOpacity accessibilityRole="button" onPress={()=>{setMarket(a.asset);router.navigate('/')}} style={{paddingVertical:8}}><Text style={{color:c.primary,fontWeight:'600'}}>View {a.asset} market evidence</Text></TouchableOpacity>
    </DipLensCard>)}
    <TouchableOpacity accessibilityRole="link" onPress={()=>{setLinkError(false);void Linking.openURL('https://www.coingecko.com/en/api').catch(()=>setLinkError(true))}}><Text style={{color:c.primary,textDecorationLine:'underline',fontSize: 14}}>On-chain data provided by GeckoTerminal (CoinGecko)</Text></TouchableOpacity>
    {linkError?<Text style={muted}>Attribution link unavailable.</Text>:null}
    <Text style={muted}>Selected pools only. Rule matches are not distinct verified events, trade signals, predictions or investment recommendations.</Text>
    <DipLensFooter />
  </DipLensPage>
}
