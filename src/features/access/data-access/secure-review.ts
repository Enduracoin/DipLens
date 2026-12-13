import * as SecureStore from 'expo-secure-store'
import { providerNowSeconds } from '../../markets/data-access/provider-clock'
import { clearReviewCode, normalizeReviewCode, REVIEW_END, reviewRevision, setReviewCode, validReviewCode } from './review-access'
const KEY = 'diplens-review-access-v1'
let pending: Promise<void> = Promise.resolve()
// Serialize disk operations; never store provider observations in this store.
function serialize(work: () => Promise<void>) {
  const task = pending.then(work)
  pending = task.catch(() => {})
  return task
}
export const reviewExpired = () => providerNowSeconds() >= REVIEW_END
export function restoreReview() {
  return serialize(async () => {
    const revision = reviewRevision()
    const code = await SecureStore.getItemAsync(KEY)
    if (reviewRevision() !== revision) return
    if (reviewExpired() || (code !== null && !validReviewCode(code))) {
      clearReviewCode(); await SecureStore.deleteItemAsync(KEY); return
    }
    if (code) setReviewCode(code)
  })
}
export function saveReview(value: string) {
  const code = normalizeReviewCode(value)
  return serialize(async () => {
    if (reviewExpired() || !validReviewCode(code)) throw Error('Invalid or expired review code')
    await SecureStore.setItemAsync(KEY, code)
    setReviewCode(code)
  })
}
export function removeReview() {
  return serialize(async () => { clearReviewCode(); await SecureStore.deleteItemAsync(KEY) })
}
