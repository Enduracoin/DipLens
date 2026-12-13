export type WalletErrorOutcome = 'cancelled' | 'not-authorized' | 'not-signed' | 'failed'

export function getWalletErrorCode(error: unknown): string {
  if (error !== null && typeof error === 'object' && 'code' in error) {
    return String(error.code)
  }

  return ''
}

function getWalletErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message
  }

  if (error !== null && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }

  return typeof error === 'string' ? error : ''
}

export function classifyWalletError(error: unknown): WalletErrorOutcome {
  const code = getWalletErrorCode(error)
  const message = getWalletErrorMessage(error)

  if (
    code === 'ERROR_ASSOCIATION_CANCELLED' ||
    code === 'ERROR_ASSOCIATION_CANCELED' ||
    code === 'Session not established: Local association cancelled by user' ||
    /CancellationException/i.test(message) ||
    /local association cancelle?d by user/i.test(message) ||
    /(?:cancelled|canceled|declined|rejected) by (?:the )?user/i.test(message) ||
    /user (?:cancelled|canceled|declined|rejected)/i.test(message)
  ) {
    return 'cancelled'
  }

  if (code === '-3' || code === 'ERROR_NOT_SIGNED') {
    return 'not-signed'
  }

  if (code === '-1' || code === 'ERROR_AUTHORIZATION_FAILED') {
    return 'not-authorized'
  }

  return 'failed'
}
