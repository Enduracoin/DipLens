// Bearer is never included in URLs, logs or ordinary preferences.
export const REVIEW_ORIGIN = 'https://diplens-market-candidate.enduracoin.workers.dev'
export const REVIEW_END = 1798675200
let reviewCode = ''
let revision = 0
const listeners = new Set<() => void>()
export function validReviewCode(value: string): boolean { return /^(?:[0-9a-f]{16}|[0-9a-f]{64})$/.test(value) }
export function normalizeReviewCode(value: string): string { return value.trim().toLowerCase().replace(/[ -]/g, '') }
function changed() { revision++; for (const notify of listeners) notify() }
export const reviewRevision = () => revision
export function subscribeReview(notify: () => void) { listeners.add(notify); return () => { listeners.delete(notify) } }
export function setReviewCode(value: string): boolean {
  if (!validReviewCode(value)) return false
  if (reviewCode !== value) { reviewCode = value; changed() }
  return true
}
export function clearReviewCode() { if (reviewCode) { reviewCode = ''; changed() } }
export function hasReviewCode() { return reviewCode !== '' }
export function reviewHeaders(url: string): Record<string,string> {
  const u = new URL(url)
  if (u.origin !== REVIEW_ORIGIN || u.username || u.password || u.search || u.hash || !/^\/v1\/(?:snapshot\/solana:[1-9A-HJ-NP-Za-km-z]{32,44}|news\/(?:SKR|SOL|JUP|RAY|JTO))$/.test(u.pathname)) throw Error('Invalid review destination')
  if (!validReviewCode(reviewCode)) throw Error('Review access required')
  return { accept: 'application/json', authorization: `Bearer ${reviewCode}` }
}
