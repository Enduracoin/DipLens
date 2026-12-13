import type { PropsWithChildren } from 'react'
import { View } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
export function DipLensCard({ children, elevated = false }: PropsWithChildren<{ elevated?: boolean }>) {
  const c = useDipLensTheme()
  return (
    <View
      style={{
        backgroundColor: elevated ? c.surfaceElevated : c.surface,
        borderColor: c.border,
        borderWidth: 1,
        borderRadius: 16,
        padding: 16,
        gap: 12,
      }}
    >
      {children}
    </View>
  )
}
