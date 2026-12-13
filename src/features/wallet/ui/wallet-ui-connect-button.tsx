// Modified by The Enduracoin Foundation LLC for DipLens (2026).
import { Button, type ButtonRootProps } from 'heroui-native/button'
import { useToast } from 'heroui-native/toast'
import { type PropsWithChildren, useState } from 'react'

import { classifyWalletError, getWalletErrorCode } from '@/features/wallet/util/classify-wallet-error'
import { acquireWalletRequest } from '@/features/wallet/util/wallet-request-guard'

const WALLET_CONNECT_TOAST_ID = 'wallet-connect-error'

export function WalletUiConnectButton({
  children = 'Connect Wallet',
  connect,
  size,
}: PropsWithChildren<{
  connect: () => Promise<unknown>
  size?: ButtonRootProps['size']
}>) {
  const { toast } = useToast()
  const [isConnecting, setIsConnecting] = useState(false)

  async function handleConnect() {
    const release = acquireWalletRequest()

    if (!release) {
      return
    }

    setIsConnecting(true)

    try {
      toast.hide(WALLET_CONNECT_TOAST_ID)

      if (__DEV__) {
        console.info('[DipLens Wallet] Connect started')
      }

      await connect()

      if (__DEV__) {
        console.info('[DipLens Wallet] Connect succeeded')
      }
    } catch (error) {
      const outcome = classifyWalletError(error)

      if (__DEV__) {
        console.info('[DipLens Wallet] Connect ended:', outcome, getWalletErrorCode(error))
      }

      if (outcome === 'cancelled' || outcome === 'not-signed') {
        return
      }

      const notAuthorized = outcome === 'not-authorized'

      toast.show({
        id: WALLET_CONNECT_TOAST_ID,
        label: notAuthorized ? 'Wallet not connected' : 'Wallet connection unavailable',
        description: notAuthorized
          ? 'No authorization was granted. You may continue without connecting.'
          : 'Unable to connect to the wallet. You may try connecting again when ready.',
        duration: 4000,
        placement: 'bottom',
        variant: notAuthorized ? 'default' : 'danger',
        actionLabel: 'Dismiss',
        onActionPress: ({ hide }) => {
          hide(WALLET_CONNECT_TOAST_ID)
        },
      })
    } finally {
      release()
      setIsConnecting(false)
    }
  }

  return (
    <Button size={size} isDisabled={isConnecting} onPress={() => void handleConnect()}>
      {isConnecting ? 'Connecting...' : children}
    </Button>
  )
}
