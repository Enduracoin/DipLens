import { Redirect } from 'expo-router'
import { ToolsFeatureWalletActions } from '@/features/tools/tools-feature-wallet-actions'

export default function WalletActionsTools() {
  return __DEV__ ? <ToolsFeatureWalletActions /> : <Redirect href="/settings" />
}
