import { Redirect } from 'expo-router'
import { SettingsFeatureCluster } from '@/features/settings/settings-feature-cluster'

export default function SettingsCluster() {
  return __DEV__ ? <SettingsFeatureCluster /> : <Redirect href="/settings" />
}
