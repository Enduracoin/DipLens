import { Text, View } from 'react-native'
import { DIPLensBrand } from '@/features/branding/data-access/diplens-brand'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensSymbol } from '@/features/branding/ui/diplens-symbol'
import { SharedRefreshStatus } from '@/features/markets/ui/shared-market-session'

export function DipLensHeader() {
  const c = useDipLensTheme()
  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingBottom: 16,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        }}
      >
        <DipLensSymbol size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            accessibilityRole="header"
            style={{ color: c.text, fontSize: 30, fontWeight: '700', letterSpacing: -0.8 }}
          >
            {DIPLensBrand.name}
          </Text>
          <Text style={{ color: c.muted, fontSize: 14, fontWeight: '500' }}>{DIPLensBrand.tagline}</Text>
        </View>
      </View>
      <SharedRefreshStatus />
      <Text style={{ color: c.muted, fontSize: 12 }}>Market data: CoinGecko / GeckoTerminal · News: CoinGecko.</Text>
    </>
  )
}
