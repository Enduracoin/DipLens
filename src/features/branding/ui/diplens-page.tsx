import type { PropsWithChildren } from 'react'
import { ScrollView } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'

export function DipLensPage({
  children,
  centered = false,
  topInset = true,
}: PropsWithChildren<{ centered?: boolean; topInset?: boolean }>) {
  const colors = useDipLensTheme()
  return (
    <SafeAreaView
      edges={topInset ? ['top', 'left', 'right'] : ['left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 18,
          paddingTop: 16,
          paddingBottom: 24,
          gap: 18,
          justifyContent: centered ? 'center' : 'flex-start',
        }}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}
