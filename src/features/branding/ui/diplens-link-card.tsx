import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter, type Href } from 'expo-router'
import type { ComponentProps } from 'react'
import { Pressable, Text, View } from 'react-native'

import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'

export function DipLensLinkCard({
  href,
  title,
  description,
  icon,
}: {
  href: Href
  title: string
  description: string
  icon: ComponentProps<typeof Ionicons>['name']
}) {
  const c = useDipLensTheme()
  const router = useRouter()

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
      onPress={() => router.navigate(href)}
      style={({ pressed }) => ({
        opacity: pressed ? 0.75 : 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: c.surface,
        borderColor: c.border,
        borderWidth: 1,
        borderRadius: 16,
        padding: 14,
        minHeight: 72,
      })}
    >
      <View
        style={{
          width: 42,
          height: 42,
          borderRadius: 12,
          backgroundColor: c.surfaceElevated,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={icon} color={c.primary} size={23} />
      </View>

      <View style={{ flex: 1, gap: 4 }}>
        <Text
          style={{
            color: c.text,
            fontSize: 16,
            fontWeight: '600',
          }}
        >
          {title}
        </Text>

        <Text
          style={{
            color: c.muted,
            fontSize: 13,
            lineHeight: 19,
          }}
        >
          {description}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color={c.muted} />
    </Pressable>
  )
}
