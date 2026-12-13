// No transaction serialization, signature persistence or network access.
export const CHALLENGE_LIFETIME_MS = 120_000
export function ownershipMessage(address: string, nonce: string, issuedAt: number): string {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address) || !/^[a-f0-9]{32}$/.test(nonce) || !Number.isSafeInteger(issuedAt) || issuedAt < 0) throw Error('Invalid ownership challenge')
  return `DipLens wallet ownership verification\nSolana Mainnet address: ${address}\nPurpose: verify control of this wallet locally in DipLens. No transaction, transfer, approval or payment.\nNonce: ${nonce}\nIssued: ${new Date(issuedAt).toISOString()}\nExpires: ${new Date(issuedAt + CHALLENGE_LIFETIME_MS).toISOString()}`
}
export function ownershipSignature(message: Uint8Array, payload: Uint8Array): Uint8Array | null {
  if (!(payload instanceof Uint8Array)) return null
  if (payload.length === 64) return payload.slice()
  if (payload.length !== message.length + 64 || !message.every((b, i) => b === payload[i])) return null
  return payload.slice(message.length)
}
export function challengeIsTimely(issuedAt: number, now: number): boolean {
  return Number.isSafeInteger(issuedAt) && Number.isSafeInteger(now) && now >= issuedAt && now - issuedAt < CHALLENGE_LIFETIME_MS
}
export async function verifyOwnershipProof({ message, payload, issuedAt, clock, verify }: {
  message: Uint8Array; payload: Uint8Array; issuedAt: number; clock: () => number;
  verify: (signature: Uint8Array, message: Uint8Array) => Promise<boolean>;
}): Promise<boolean> {
  const signature = ownershipSignature(message, payload)
  if (!signature || !challengeIsTimely(issuedAt, clock())) return false
  try { return await verify(signature, message) && challengeIsTimely(issuedAt, clock()) } catch { return false }
}
