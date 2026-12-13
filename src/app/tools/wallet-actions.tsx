// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import { Redirect } from 'expo-router'
import { ToolsFeatureWalletActions } from '@/features/tools/tools-feature-wallet-actions'

export default function WalletActionsTools() {
  return __DEV__ ? <ToolsFeatureWalletActions /> : <Redirect href="/settings" />
}
