// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { Text } from 'react-native'
import { useDipLensTheme } from '@/features/branding/data-access/use-diplens-theme'
import { ShellUiPage } from '@/features/shell/ui/shell-ui-page'
import { WalletFeatureConnected } from '@/features/wallet/wallet-feature-connected'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

export function WalletFeatureEntry() {
  const c = useDipLensTheme()
  const { cluster } = useAppCluster()
  const wallet = useMobileWallet()
  const { account, connect } = wallet

  return (
    <ShellUiPage>
      <Text style={{color:c.text,fontSize:22,fontWeight:'700'}}>Wallet & Seeker Identity</Text>
      <Text style={{color:c.muted,lineHeight:20}}>Optional connection · {cluster.id}. All market intelligence works without a wallet. DipLens does not request private keys or initiate transactions.</Text>
      {account ? (
        <WalletFeatureConnected key={account.address} account={account} wallet={wallet} />
      ) : (
        <WalletUiConnectButton connect={connect} size="lg">
          Connect Wallet
        </WalletUiConnectButton>
      )}
    </ShellUiPage>
  )
}
