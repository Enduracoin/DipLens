import test from 'node:test'
import assert from 'node:assert/strict'
import { liveSnapshotExpiry, volumeAssessment } from '../src/features/markets/data-access/live-intelligence.ts'

test('volume anomaly is independent of price change and inclusive at 2x', () => {
  assert.match(volumeAssessment(2.358583), /^Elevated volume/)
  assert.match(volumeAssessment(2), /^Elevated volume/)
  assert.match(volumeAssessment(1.999), /^Below/)
})
test('unknown or invalid volume does not imply an anomaly', () => {
  for (const v of [null, NaN, Infinity, -1]) assert.equal(volumeAssessment(v), 'Volume baseline unavailable')
})
test('24 hours from retrieval or authorization expiration, whichever is earlier', () => {
  assert.equal(liveSnapshotExpiry(3600, 100000), 90000)
  assert.equal(liveSnapshotExpiry(3600, 4000), 4000)
})
