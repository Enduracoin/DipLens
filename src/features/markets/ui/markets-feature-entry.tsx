import { MySkrIntelligence } from '@/features/wallet/ui/my-skr-intelligence'
import { Text, View } from 'react-native'
import { DIPLensBrand } from '@/features/branding/data-access/diplens-brand'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
import { DipLensHeader } from '@/features/branding/ui/diplens-header'
import { DipLensLinkCard } from '@/features/branding/ui/diplens-link-card'
import { DipLensFooter } from '@/features/branding/ui/diplens-footer'
import { MarketPerformanceOverview } from '@/features/markets/ui/market-performance-overview'
import { DipLensLiveMarketCard } from '@/features/markets/ui/diplens-live-market-card'
import { CatalystIntelligence } from '@/features/news/ui/catalyst-intelligence'
export function MarketsFeatureEntry() {
  const c = useDipLensTheme()
  return (
    <DipLensPage>
      <DipLensHeader />
      <View style={{ gap: 8 }}>
        <Text
          accessibilityRole="header"
          style={{ color: c.text, fontSize: 25, fontWeight: '700', letterSpacing: -0.4 }}
        >
          {DIPLensBrand.headline}
        </Text>
        <Text style={{ color: c.muted, fontSize: 15, lineHeight: 22 }}>
          Understand significant market changes and explore the evidence behind them.
        </Text>
      </View>
      <MarketPerformanceOverview />
      <MySkrIntelligence />
      <DipLensLiveMarketCard />
      <CatalystIntelligence />

      <DipLensLinkCard
        href="/watchlist"
        title="Watchlist"
        description="Monitor the assets you care about."
        icon="bookmark-outline"
      />
      <DipLensLinkCard
        href="/intelligence"
        title="Intelligence"
        description="Understand market events and supporting evidence."
        icon="analytics-outline"
      />
      <DipLensLinkCard
        href="/alerts"
        title="Alerts"
        description="Review rule matches from the latest refresh."
        icon="notifications-outline"
      />
      <DipLensLinkCard
        href="/wallet"
        title="Your wallet. Your control."
        description="Optional wallet connectivity. No transactions."
        icon="shield-checkmark-outline"
      />
      <Text style={{ color: c.muted, fontSize: 14, lineHeight: 20 }}>
        For informational purposes only. Not financial advice.
      </Text>
      <DipLensFooter />
    </DipLensPage>
  )
}
