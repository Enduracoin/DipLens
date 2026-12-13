import { Image, Text, View } from 'react-native'
import { DIPLensBrand } from '@/features/branding/data-access/diplens-brand'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
export function DipLensFooter() {
  const c = useDipLensTheme()
  return (
    <View style={{ alignItems: 'center', paddingVertical: 16, gap: 6 }}>
      <Text style={{ color: c.muted, fontSize: 11 }}>A product of</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%', gap: 8 }}>
        <Image
          source={require('../../../../assets/branding/enduracoin-foundation-gold.png')}
          resizeMode="contain"
          accessible={false}
          style={{ width: 32, height: 19 }}
        />
        <Text style={{ color: c.text, fontSize: 12, fontWeight: '600', flexShrink: 1 }}>
          {DIPLensBrand.organization}
        </Text>
      </View>
      <Text style={{ color: c.muted, fontSize: 10 }}>Version {DIPLensBrand.version}</Text>
    </View>
  )
}
