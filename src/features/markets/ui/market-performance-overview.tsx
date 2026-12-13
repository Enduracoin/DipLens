import { Text, View } from 'react-native'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { APPROVED_ASSETS, ASSET_KEYS } from '../data-access/approved-assets'
import { formatOverviewReturn, overviewBarWidth, performanceOverview } from '../data-access/performance-overview'
import { useSharedMarket } from './shared-market-session'
import { localTimestamp } from '../data-access/presentation'

export function MarketPerformanceOverview() {
  const c = useDipLensTheme()
  const { batch, observationNow, historical } = useSharedMarket()
  const { rows, available, axis, asOf } = performanceOverview(batch, ASSET_KEYS, observationNow)
  const muted = { color: c.muted, fontSize: 14, lineHeight: 20 } as const
  const axisLabel = axis >= 1000 ? axis.toExponential(1) : axis.toLocaleString('en-US', { maximumSignificantDigits: 3 })
  return (
    <DipLensCard elevated>
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 18, fontWeight: '700' }}>Market Performance Overview</Text>
      <Text style={muted}>24-hour selected-pool USD price performance</Text>
      {historical && available > 0 ? <Text style={{ ...muted, color: c.caution }}>Historical snapshot — newer observations may be available.</Text> : null}
      <View style={{ gap: 8 }}>
        {rows.map(({ key, value }) => {
          const fraction = overviewBarWidth(value, axis)
          const width = `${fraction ?? 0}%` as const
          const color = value === null ? c.muted : value > 0 ? c.positive : value < 0 ? c.negative : c.text
          return (
            <View key={key} accessible accessibilityLabel={`${APPROVED_ASSETS[key].name}, ${key}, ${formatOverviewReturn(value)} over 24 hours`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 28 }}>
              <Text style={{ color: c.text, fontWeight: '600', minWidth: 40 }}>{key}</Text>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flex: 1, flexDirection: 'row', height: 16 }}>
                <View style={{ flex: 1, alignItems: 'flex-end', justifyContent: 'center', borderRightWidth: available ? 1 : 0, borderColor: c.muted }}>
                  {value !== null && value < 0 && fraction !== null ? <View style={{ width, height: 14, backgroundColor: c.negative, borderTopLeftRadius: 2, borderBottomLeftRadius: 2 }} /> : null}
                </View>
                <View style={{ flex: 1, justifyContent: 'center' }}>
                  {value !== null && value > 0 && fraction !== null ? <View style={{ width, height: 14, backgroundColor: c.positive, borderTopRightRadius: 2, borderBottomRightRadius: 2 }} /> : null}
                </View>
              </View>
              <Text style={{ color, fontSize: 15, fontWeight: '600', minWidth: 90, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{formatOverviewReturn(value)}</Text>
            </View>
          )
        })}
      </View>
      {available > 0 ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ minWidth: 40 }} /><View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}><Text style={muted}>−{axisLabel}%</Text><Text style={muted}>0%</Text><Text style={muted}>+{axisLabel}%</Text></View><View style={{ minWidth: 90 }} /></View> : null}
      <View style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 8, gap: 4 }}>
        <Text style={muted}>Coverage: {available}/{ASSET_KEYS.length} assets · Completed-hour returns</Text>
        {asOf !== null ? <Text style={muted}>Window ends: {localTimestamp(asOf)}</Text> : null}
        {available < ASSET_KEYS.length ? <Text style={{ ...muted, color: c.caution }}>Unavailable returns are not zero. Unavailable assets are excluded; refresh later or adjust your Watchlist.</Text> : null}
        {rows.some(r => r.key === 'JTO' && r.value !== null) ? <Text style={{ ...muted, color: c.caution }}>JTO: thin selected pool at qualification; not a market-wide quote or evidence of executable liquidity.</Text> : null}
        <Text style={muted}>Selected pools only · Not live tick prices · For information only. Data: CoinGecko / GeckoTerminal.</Text>
      </View>
    </DipLensCard>
  )
}
