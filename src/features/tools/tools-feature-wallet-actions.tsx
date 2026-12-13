// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import { useMobileWallet } from '@wallet-ui/react-native-kit'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { ToolsFeatureSignIn } from '@/features/tools/tools-feature-sign-in'
import { ToolsFeatureSignMessage } from '@/features/tools/tools-feature-sign-message'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function ToolsFeatureWalletActions() {
  const wallet = useMobileWallet()
  const { cluster } = useAppCluster()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      {account ? (
        <>
          <ToolsFeatureSignIn account={account} cluster={cluster.id} signIn={wallet.signIn} />

          <ToolsFeatureSignMessage signMessages={wallet.signMessages} />
        </>
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
      )}
    </ShellUiPage>
  )
}
