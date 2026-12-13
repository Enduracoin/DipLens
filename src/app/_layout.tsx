// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import '../global.css'
import { Stack } from 'expo-router/stack'
import { AppProviders } from '@/features/core/data-access/app-providers'
export default function Layout() {
  return (
    <AppProviders>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="wallet" />
        <Stack.Screen name="tools" />
      </Stack>
    </AppProviders>
  )
}
