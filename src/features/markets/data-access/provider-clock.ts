// Use a conservative validation horizon for the observed small device/server skew.
// This is not a server clock measurement. It never grants extra retention or access time.
// Keep the actual wall clock for pacing and wallet signing.
export const PROVIDER_CLOCK_MARGIN_SECONDS = 2
export function providerNowSeconds(wallMs: number = Date.now()): number {
  return Math.floor(wallMs / 1000) + PROVIDER_CLOCK_MARGIN_SECONDS
}
