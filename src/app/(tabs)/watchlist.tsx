import { Linking, Text, TouchableOpacity, View } from 'react-native'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
import { DipLensHeader } from '@/features/branding/ui/diplens-header'
import { DipLensFooter } from '@/features/branding/ui/diplens-footer'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { APPROVED_ASSETS, ASSET_KEYS, THIN_POOL_WARNING } from '@/features/markets/data-access/approved-assets'
import { localTimestamp, presentSnapshot } from '@/features/markets/data-access/presentation'
import { useSharedMarket } from '@/features/markets/ui/shared-market-session'
import { useState } from 'react'

export default function Watchlist() {
  const c = useDipLensTheme()
  const { batch, selection, toggleWatch, preferenceError, historical, newsFor, newsState } = useSharedMarket()
  const [linkError, setLinkError] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const muted = { color: c.muted, fontSize: 14, lineHeight: 20 } as const
  return <DipLensPage>
    <DipLensHeader />
    <Text accessibilityRole="header" style={{color:c.text,fontSize:26,fontWeight:'700'}}>Watchlist</Text>
    <Text style={muted}>Your selected assets at a glance. Only watchlist preferences are saved; market observations remain in memory.</Text>
    <DipLensCard>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{expanded:editOpen || selection.watchlist.length === 0}} onPress={()=>setEditOpen(value=>!value)} disabled={selection.watchlist.length === 0} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap',minHeight:48}}>
        <Text style={{color:c.text,fontWeight:'700'}}>Watched assets · {selection.watchlist.length}/5</Text>
        <Text style={{color:c.primary,fontWeight:'600'}}>{selection.watchlist.length === 0 ? 'Choose assets' : editOpen ? 'Done' : 'Edit'}</Text>
      </TouchableOpacity>
      {editOpen || selection.watchlist.length === 0 ? ASSET_KEYS.map(key => {
        const checked = selection.watchlist.includes(key)
        return <TouchableOpacity key={key} accessibilityRole="checkbox" accessibilityLabel={`Watch ${APPROVED_ASSETS[key].name}, ${key}`} accessibilityState={{checked}} onPress={()=>{setEditOpen(true);toggleWatch(key)}} style={{padding:12,borderWidth:1,borderRadius:8,borderColor:checked?c.primary:c.border,flexDirection:'row',justifyContent:'space-between',gap:8}}><Text style={{color:c.text,fontWeight:'600'}}>{APPROVED_ASSETS[key].name} · {key}</Text><Text style={{color:checked?c.primary:c.muted}}>{checked?'Watching ✓':'Add +'}</Text></TouchableOpacity>
      }) : <Text style={muted}>{selection.watchlist.join(' · ')}</Text>}
      {preferenceError ? <Text accessibilityLiveRegion="polite" style={{color:c.caution}}>Local preferences could not be read or saved. Selections may last only for this session.</Text> : null}
    </DipLensCard>
    {selection.watchlist.length === 0 ? <Text style={muted}>No assets watched. Add assets above; selections do not fetch automatically.</Text> : null}
    {selection.watchlist.map(key=>{
      const o=batch?.observations[key], p=o?presentSnapshot(o.snapshot):null, news=newsFor(key)
      return <DipLensCard key={key}>
        <View style={{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
          <Text style={{color:c.text,fontSize:17,fontWeight:'700'}}>{key} · {APPROVED_ASSETS[key].name}</Text>
          {p && o ? <Text style={{color:o.snapshot.change24hPct<0?c.negative:o.snapshot.change24hPct>0?c.positive:c.text,fontWeight:'700',fontVariant:['tabular-nums']}}>{p.change} / 24h</Text> : null}
        </View>
        {p && o ? <View style={{gap:4}}><Text style={{color:c.text,fontSize:23,fontWeight:'700',fontVariant:['tabular-nums']}}>{p.price}</Text><Text style={muted}>{p.volume} USD volume / 24h · {p.relative} relative volume</Text><Text style={{...muted, color:historical?c.caution:c.muted}}>{historical?'Historical close:':'Completed close:'} {localTimestamp(o.snapshot.asOf)}</Text></View> : <Text style={muted}>No current observation. Refresh manually.</Text>}
        <Text style={muted}>{news ? `${news.items.length} validated headlines · ${localTimestamp(news.retrievedAt,true)}` : newsState.failed.includes(key) ? 'News unavailable' : 'News not yet available'}{news && newsState.failed.includes(key) ? ' · Latest check failed' : ''}</Text>
        <Text style={muted}>{APPROVED_ASSETS[key].description}</Text>
        {key==='JTO'?<Text style={{...muted,color:c.caution}}>{THIN_POOL_WARNING}</Text>:null}
      </DipLensCard>
    })}
    <TouchableOpacity accessibilityRole="link" onPress={()=>{setLinkError(false);void Linking.openURL('https://www.coingecko.com/en/api').catch(()=>setLinkError(true))}}><Text style={{color:c.primary,textDecorationLine:'underline',fontSize: 14}}>On-chain data provided by GeckoTerminal</Text></TouchableOpacity>
    {linkError?<Text style={muted}>Attribution link unavailable.</Text>:null}
    <Text style={muted}>Single selected pools, not market-wide quotes. No trade recommendations. For informational purposes only.</Text>
    <DipLensFooter />
  </DipLensPage>
}
