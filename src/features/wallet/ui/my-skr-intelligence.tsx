import { address, type Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQuery } from '@tanstack/react-query'
import { Text, TouchableOpacity, View } from 'react-native'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { useSharedMarket } from '@/features/markets/ui/shared-market-session'
import { localTimestamp, signedPct } from '@/features/markets/data-access/presentation'
import { mainnetRpc } from '../data-access/mainnet-rpc'
import { formatSkr, parseSkrHoldings, SKR_MINT } from '../data-access/skr-holdings'
function Holdings({owner}:{owner:Address}){
  const c=useDipLensTheme()
  const {batch,selection,setMarket,toggleWatch,newsFor}=useSharedMarket()
  const q=useQuery({queryKey:['diplens-skr-holdings',owner],queryFn:async({signal})=>{
    const result=await mainnetRpc.getTokenAccountsByOwner(owner,{mint:address(SKR_MINT)},{encoding:'jsonParsed',commitment:'confirmed'}).send({abortSignal:signal})
    return parseSkrHoldings(result.value,owner)
  },retry:false,refetchOnWindowFocus:false,refetchOnReconnect:false,staleTime:60_000,gcTime:0})
  const s=batch?.observations.SKR?.snapshot, news=newsFor('SKR'), h=q.data
  const muted={color:c.muted,fontSize:14,lineHeight:20} as const
  return <DipLensCard>
    <Text accessibilityRole="header" style={{color:c.text,fontWeight:'700',fontSize:20}}>My SKR Intelligence</Text>
    <Text style={muted}>Connected wallet · Official SKR mint · Read-only</Text>
    <Text style={{color:c.text,fontWeight:'700',fontSize:26}}>{h ? `${formatSkr(h.total,h.decimals)} SKR` : q.isError?'Balance unavailable':'Checking holdings…'}</Text>
    {h?<Text style={muted}>{h.accounts} wallet-owned token accounts{h.frozen>0n?` · ${formatSkr(h.frozen,h.decimals)} frozen`:''}. Excludes staked or escrowed positions. {q.isError?'Last known balance; refresh failed.':`Checked ${localTimestamp(Math.floor(q.dataUpdatedAt/1000),true)}`}</Text>:null}
    {s?<Text style={{color:c.text,fontSize:16,fontWeight:'600'}}>SKR {signedPct(s.change24hPct)} / 24h · {localTimestamp(s.asOf)}</Text>:<Text style={muted}>Market observation not available yet.</Text>}
    <Text style={muted}>{news?`${news.items.length} validated SKR headlines · ${localTimestamp(news.retrievedAt,true)}`:'SKR news not yet available.'}</Text>
    <View style={{gap:8}}>
      {!selection.watchlist.includes('SKR')?<TouchableOpacity accessibilityRole="button" onPress={()=>toggleWatch('SKR')} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:c.primary,fontWeight:'600',fontSize:15}}>Add SKR to my Watchlist +</Text></TouchableOpacity>:<Text style={muted}>SKR is in your Watchlist.</Text>}
      <TouchableOpacity accessibilityRole="button" onPress={()=>setMarket('SKR')} style={{minHeight:48,justifyContent:'center'}}><Text style={{color:c.primary,fontWeight:'600',fontSize:15}}>Select SKR in market and catalyst intelligence ↓</Text></TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" disabled={q.isFetching} onPress={()=>void q.refetch()} style={{minHeight:48,justifyContent:'center',opacity:q.isFetching ? .5 : 1}}><Text style={{color:c.primary,fontSize:14}}>{q.isFetching?'Checking SKR balance…':'Refresh wallet-held SKR'}</Text></TouchableOpacity>
    </View>
    <Text style={muted}>Market and news: CoinGecko / GeckoTerminal. Wallet balance: Solana RPC. No transactions, no trading recommendations.</Text>
  </DipLensCard>
}
export function MySkrIntelligence(){const {account}=useMobileWallet();const {cluster}=useAppCluster();return account&&cluster.id==='solana:mainnet'?<Holdings key={account.address} owner={account.address}/>:null}
