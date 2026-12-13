/** Experimental descriptive threshold, not a trade signal or validated prediction. */
export function volumeAssessment(relative: number | null): string {
  if (relative === null || !Number.isFinite(relative) || relative < 0) return 'Volume baseline unavailable'
  return relative >= 2 ? 'Elevated volume · at least 2× prior 24h' : 'Below 2× volume threshold'
}
export function liveSnapshotExpiry(retrievedAt: number, authorizationExpiresAt: number): number {
  return Math.min(retrievedAt + 86400, authorizationExpiresAt)
}
