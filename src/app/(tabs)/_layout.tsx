import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'
import type { ComponentProps } from 'react'
import { SharedMarketProvider } from '@/features/markets/ui/shared-market-session'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'

type IconName = ComponentProps<typeof Ionicons>['name']

const tabs: { name: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { name: 'index', title: 'Markets', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { name: 'watchlist', title: 'Watchlist', icon: 'bookmark-outline', activeIcon: 'bookmark' },
  { name: 'intelligence', title: 'Intel', icon: 'analytics-outline', activeIcon: 'analytics' },
  { name: 'alerts', title: 'Alerts', icon: 'notifications-outline', activeIcon: 'notifications' },
  { name: 'settings', title: 'Settings', icon: 'settings-outline', activeIcon: 'settings' },
]

export default function TabLayout() {
  const c = useDipLensTheme()
  return (
    <SharedMarketProvider>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: c.background },
          tabBarActiveTintColor: c.primary,
          tabBarInactiveTintColor: c.muted,
          tabBarHideOnKeyboard: true,
          tabBarStyle: { backgroundColor: c.background, borderTopColor: c.border },
          tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        }}
      >
        {tabs.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: tab.title,
              tabBarIcon: ({ color, focused, size }) => (
                <Ionicons color={color as string} name={focused ? tab.activeIcon : tab.icon} size={size} />
              ),
            }}
          />
        ))}
      </Tabs>
    </SharedMarketProvider>
  )
}
