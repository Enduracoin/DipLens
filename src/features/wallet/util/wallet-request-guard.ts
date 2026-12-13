let activeRequest: symbol | null = null

export function acquireWalletRequest(): (() => void) | null {
  if (activeRequest !== null) {
    return null
  }

  const requestId = Symbol('wallet-request')

  activeRequest = requestId

  return () => {
    if (activeRequest === requestId) {
      activeRequest = null
    }
  }
}
