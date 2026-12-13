import { useState } from 'react'
import { Linking, Text, TouchableOpacity, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { presentSnapshot, visibleSnapshot } from '@/features/markets/data-access/presentation'
import { APPROVED_ASSETS, ASSET_KEYS, THIN_POOL_WARNING, type AssetKey, matchesAsset } from '@/features/markets/data-access/approved-assets'
import { volumeAssessment } from '@/features/markets/data-access/live-intelligence'
import { useSharedMarket } from './shared-market-session'

export function DipLensLiveMarketCard() {
  const c = useDipLensTheme()
  const { batch, selection, setMarket, observationNow, historical } = useSharedMarket()
  const selected = selection.market
  const asset = APPROVED_ASSETS[selected]
  const snapshot = batch?.observations[selected]?.snapshot ?? null
  const [details, setDetails] = useState(false)
  const [linkError, setLinkError] = useState(false)

  function selectAsset(key: AssetKey) {
    setMarket(key)
    setDetails(false)
    setLinkError(false)
  }

  async function openAttribution() {
    try { setLinkError(false); await Linking.openURL('https://www.coingecko.com/en/api') }
    catch { setLinkError(true) }
  }

  const current = snapshot && matchesAsset(snapshot, selected) ? visibleSnapshot(snapshot, observationNow) : null
  const p = current ? presentSnapshot(current) : null
  const metrics = p && current ? [
    ['24h pool trading volume (USD)', p.volume],
    ['24h USD volume / preceding 24h', p.relative],
    ['3h USD price return', p.momentum],
    ['Recovery from lowest 24h hourly close', p.recovery],
    ['Pool reserve', p.reserve],
  ] : []

  return (
    <DipLensCard elevated>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: c.muted, fontSize: 14, fontWeight: '600', letterSpacing: 1 }}>EVENT INTELLIGENCE</Text>
        <Ionicons name="pulse-outline" color={c.primary} size={24} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {ASSET_KEYS.map(key => (
          <TouchableOpacity key={key} accessibilityRole="button" accessibilityState={{ selected: selected === key }} onPress={() => selectAsset(key)} style={{ minWidth: 50, flexGrow: 1, padding: 10, borderRadius: 8, borderWidth: 1, borderColor: selected === key ? c.primary : c.border, backgroundColor: selected === key ? c.primary : 'transparent', alignItems: 'center' }}>
            <Text style={{ color: selected === key ? c.onPrimary : c.text, fontWeight: '700' }}>{key}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <Text style={{ color: c.text, fontSize: 22, fontWeight: '700' }}>{asset.name} · {selected}</Text>
      <Text style={{ color: c.muted, fontSize: 14 }}>{asset.description}</Text>
      {selected === 'JTO' ? <Text style={{ color: c.caution, fontSize: 14, lineHeight: 20 }}>{THIN_POOL_WARNING}</Text> : null}
      {!current ? <Text style={{ color: c.muted, fontSize: 14 }}>No current observation. Use Refresh Intelligence above.</Text> : null}
      {linkError ? <Text style={{ color: c.caution, fontSize: 14 }}>Attribution link could not be opened.</Text> : null}
      {p && current ? (
        <>
          <View style={{ gap: 5, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
            <Text style={{ color: c.muted, fontSize: 14 }}>PROVIDER DATA · COMPLETED-HOUR CLOSE</Text>
            {historical ? <Text style={{ color: c.caution, fontSize: 14 }}>Historical snapshot · {p.asOf}</Text> : null}
            <Text style={{ color: c.text, fontSize: 32, fontWeight: '700' }}>{p.price}</Text>
            <Text style={{ color: current.change24hPct < 0 ? c.negative : current.change24hPct > 0 ? c.positive : c.text, fontSize: 18, fontWeight: '600' }}>{p.change} / 24h</Text>
            <Text style={{ color: c.text, fontSize: 17, fontWeight: '700' }}>{p.event}</Text>
            <Text style={{ color: current.relativeVolume !== null && current.relativeVolume >= 2 ? c.caution : c.muted, fontSize: 15, fontWeight: '600' }}>{volumeAssessment(current.relativeVolume).replace('Elevated volume', 'Elevated USD trading volume').replace('Below 2× volume', 'Below 2× USD volume').replace('Volume baseline', 'USD volume baseline')}</Text>
            <Text style={{ color: c.muted, fontSize: 14, lineHeight: 21 }}>{p.rebound}</Text>
          </View>
          {metrics.map(([label, value]) => (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderColor: c.border, paddingBottom: 8 }}>
              <Text style={{ color: c.muted, fontSize: 14, flex: 1 }}>{label}</Text>
              <Text style={{ color: c.text, fontSize: 14, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{value}</Text>
            </View>
          ))}
          <Text style={{ color: c.muted, fontSize: 14 }}>24h price/volume window begins (UTC): {new Date((current.asOf - 86400) * 1000).toISOString()}
          </Text>
          <Text style={{ color: c.muted, fontSize: 14 }}>Observation ends (UTC): {p.asOf}</Text>
          <Text style={{ color: c.muted, fontSize: 14 }}>Snapshot request started (UTC): {p.retrievedAt}</Text>
          <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>Single-pool observations, not a market-wide quote. Catalyst unverified. No trade recommendation.</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: details }} onPress={() => setDetails(v => !v)}>
            <View style={{ borderWidth: 1, borderColor: c.border, borderRadius: 10, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: c.primary, fontWeight: '600', flex: 1 }}>{details ? 'Hide evidence details' : 'Explore supporting evidence'}</Text>
              <Ionicons name={details ? 'chevron-up' : 'chevron-down'} color={c.primary} size={18} />
            </View>
          </TouchableOpacity>
          {details ? (
            <View style={{ gap: 8 }}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: 15 }}>Evidence coverage and limitations</Text>
              {[...new Set([...current.flags, ...p.gaps])].map(flag => <Text key={flag} style={{ color: c.muted, fontSize: 14, lineHeight: 21 }}>{flag}</Text>)}
              <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>USD volume ratio: latest 24 completed hours divided by the preceding 24 hours. It measures dollar value, not swaps, wallets or token quantity. Experimental 2× threshold; not a prediction or trading signal.</Text>
            </View>
          ) : null}
          <TouchableOpacity accessibilityRole="link" onPress={() => void openAttribution()}>
            <Text style={{ color: c.primary, fontSize: 14, lineHeight: 20, textDecorationLine: 'underline' }}>{current.attribution}</Text>
          </TouchableOpacity>
        </>
      ) : null}
    </DipLensCard>
  )
}
