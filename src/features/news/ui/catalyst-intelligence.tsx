import { useState } from 'react'
import { AppState, Linking, Text, TouchableOpacity, View } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { APPROVED_ASSETS, ASSET_KEYS } from '@/features/markets/data-access/approved-assets'
import { localTimestamp, signedPct } from '@/features/markets/data-access/presentation'
import { useSharedMarket } from '@/features/markets/ui/shared-market-session'
import { articleUrl, headlineEvidence, headlineInquiry, publicationRelation, headlineBrief, relatedSupportedAssets } from '../data-access/news'

export function CatalystIntelligence() {
  const c=useDipLensTheme()
  const { selection, setMarket, batch, news, newsState, busy, active, refreshNews, historical, newsHistorical, accessSaved }=useSharedMarket()
  const [linkError,setLinkError]=useState(false)
  const key=selection.market, current=news?.asset===key?news:null
  const market=batch?.observations[key]?.snapshot??null
  const brief=current?headlineBrief(current.items,key,market?.asOf??null):null
  const disabled=!active||!accessSaved||busy||newsState.busy
  const muted={color:c.muted,fontSize:14,lineHeight:20} as const
  async function open(url:string) {try{setLinkError(false);await Linking.openURL(articleUrl(url))}catch{setLinkError(true)}}
  return <DipLensCard elevated>
    <Text accessibilityRole="header" style={{color:c.text,fontSize:18,fontWeight:'700'}}>Catalyst Intelligence</Text>
    <Text style={muted}>Investigate potential drivers using publisher headlines and market evidence.</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{ASSET_KEYS.map(asset=><TouchableOpacity key={asset} accessibilityRole="button" accessibilityState={{selected:asset===key}} onPress={()=>setMarket(asset)} style={{flexGrow:1,borderWidth:1,borderColor:c.border,borderRadius:8,padding:9,minHeight:48,justifyContent:'center',alignItems:'center',backgroundColor:asset===key?c.primary:'transparent'}}><Text style={{color:asset===key?c.onPrimary:c.text,fontWeight:'600'}}>{asset}</Text></TouchableOpacity>)}</View>
    <Text style={{color:c.text,fontSize:16,fontWeight:'700'}}>{APPROVED_ASSETS[key].name} · {key}</Text>
    {market?<><Text style={{color:market.change24hPct>0?c.positive:market.change24hPct<0?c.negative:c.text,fontWeight:'700',fontSize:20}}>{signedPct(market.change24hPct)} / 24h</Text><Text style={muted}>{historical?'Historical selected-pool window ended':'Selected-pool window ends'} {localTimestamp(market.asOf)}.</Text></>:<Text style={muted}>No current market observation. News can be inspected separately.</Text>}
    <TouchableOpacity accessibilityRole="button" accessibilityState={{disabled,busy:newsState.busy}} disabled={disabled} onPress={()=>{if(AppState.currentState==='active')void refreshNews(key)}} style={{backgroundColor:c.primary,borderRadius:10,padding:12,alignItems:'center',opacity:disabled ? .6 : 1}}><Text style={{color:c.onPrimary,fontWeight:'700'}}>{newsState.busy?'Retrieving news…':`Refresh ${key} news`}</Text></TouchableOpacity>
    <Text style={muted}>Up to 1 upstream attempt · Also included in Refresh Intelligence · No retries</Text>
    {newsState.failed.includes(key)?<Text accessibilityLiveRegion="polite" style={{...muted,color:c.caution}}>Latest news request for this asset unavailable. Previous valid news retained.</Text>:null}
    {current?<>
      {newsHistorical?<Text style={{...muted,color:c.caution}}>Historical news snapshot — refresh manually for newer headlines.</Text>:null}
      <Text style={muted}>Retrieved {localTimestamp(current.retrievedAt,true)} · {current.items.length}/{current.received} returned items shown.</Text>
      {current.omitted>0?<Text style={muted}>{current.omitted} duplicate or unusable records omitted.</Text>:null}
      {!current.items.length?<Text style={{...muted,color:c.caution}}>No validated headlines returned. This does not establish that no relevant events occurred.</Text>:null}
      {brief&&current.items.length>0?<View style={{borderWidth:1,borderColor:c.border,borderRadius:10,padding:10,gap:5}}>
        <Text style={{color:c.text,fontWeight:'700'}}>Quick-glance headline assessment</Text>
        <Text style={muted}>Topics: {brief.topics.map(([topic,count])=>`${topic} (${count})`).join(' · ')}</Text>
        <Text style={muted}>{brief.mentions}/{current.items.length} mention the asset name or symbol; other associations are provider tags.</Text>
        {market?<Text style={muted}>{current.items.length-brief.within-brief.after} at or before window start · {brief.within} within · {brief.after} after close.</Text>:null}
        {brief.possibleDuplicates>0?<Text style={muted}>{brief.possibleDuplicates} records flagged as possible overlapping coverage.</Text>:null}
        <Text style={muted}>Counts describe headlines, not distinct events or verified impacts.</Text>
      </View>:null}
      {current.items.map(item=>{const e=headlineEvidence(item,key,current.items);return <View key={item.url} style={{borderTopWidth:1,borderColor:c.border,paddingTop:10,gap:4}}>
        <Text style={{color:c.primary,fontSize: 14,fontWeight:'700'}}>{e.topic} · Headline keyword classification</Text>
        <Text style={{color:c.text,fontWeight:'600',fontSize:16,lineHeight:23}}>{item.title}</Text>
        <Text style={muted}>{item.source} · {localTimestamp(item.postedAt,true)}</Text>
        <Text style={muted}>{e.association}</Text>
        <Text style={muted}>Supported asset tags: {relatedSupportedAssets(item).join(', ')}</Text>
        <Text style={muted}>{publicationRelation(item.postedAt,market?.asOf??null)}</Text>
        <Text style={muted}>What to verify: {headlineInquiry(item.title)}</Text>
        {e.possibleDuplicate?<Text style={{...muted,color:c.caution}}>Possible duplicate coverage: same publisher and publication time.</Text>:null}
        {e.nonLatin?<Text style={muted}>Contains non-Latin script; language and translation not verified.</Text>:null}
        <TouchableOpacity accessibilityRole="link" onPress={()=>void open(item.url)} style={{paddingVertical:8}}><Text style={{color:c.primary,fontWeight:'600'}}>Open original article · {new URL(item.url).hostname}</Text></TouchableOpacity>
      </View>})}
    </>:<Text style={muted}>No current validated news for {key}. Refresh manually when news access is enabled.</Text>}
    {linkError?<Text style={{...muted,color:c.caution}}>Link could not be opened.</Text>:null}
    <View style={{borderTopWidth:1,borderColor:c.border,paddingTop:8,gap:5}}>
      <Text style={{color:c.text,fontWeight:'700'}}>Impact assessment: unverified</Text>
      <Text style={muted}>Headlines and publication times are not independently verified. Publication time is not event time. No article-body analysis, directional prediction or causal attribution.</Text>
      <TouchableOpacity accessibilityRole="link" onPress={()=>void open('https://www.coingecko.com/en/api/news')}><Text style={{color:c.primary,fontSize: 14}}>News data provided by CoinGecko · Original publishers identified above</Text></TouchableOpacity>
      <Text style={muted}>News observations remain in memory for up to 24 hours from retrieval, until session termination or authorization end. External links open outside DipLens.</Text>
    </View>
  </DipLensCard>
}
