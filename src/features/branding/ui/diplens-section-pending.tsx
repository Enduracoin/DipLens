import Ionicons from '@expo/vector-icons/Ionicons'
import type { ComponentProps } from 'react'
import { Text } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { DipLensCard } from '@/features/branding/ui/diplens-card'
import { DipLensFooter } from '@/features/branding/ui/diplens-footer'
import { DipLensHeader } from '@/features/branding/ui/diplens-header'
import { DipLensPage } from '@/features/branding/ui/diplens-page'
export function DipLensSectionPending({
  title,
  description,
  icon,
}: {
  title: string
  description: string
  icon: ComponentProps<typeof Ionicons>['name']
}) {
  const c = useDipLensTheme()
  return (
    <DipLensPage>
      <DipLensHeader />
      <Text accessibilityRole="header" style={{ color: c.text, fontSize: 26, fontWeight: '700' }}>
        {title}
      </Text>
      <DipLensCard>
        <Ionicons name={icon} color={c.primary} size={30} />
        <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>Integration pending</Text>
        <Text style={{ color: c.muted, fontSize: 15, lineHeight: 23 }}>{description}</Text>
        <Text style={{ color: c.muted, fontSize: 12 }}>No live results are available in this development build.</Text>
      </DipLensCard>
      <DipLensFooter />
    </DipLensPage>
  )
}
