import { Redirect } from 'expo-router'
import { ToolsFeatureEntry } from '@/features/tools/tools-feature-entry'

export default function Tools() {
  return __DEV__ ? <ToolsFeatureEntry /> : <Redirect href="/settings" />
}
