import test from 'node:test'
import assert from 'node:assert/strict'
import { comparisonAxis, returnBarWidth } from '../src/features/intelligence/data-access/chart-metrics.ts'

test('comparison uses one symmetric rounded-up axis across all durations', () => {
  const rows = [{skr: .35, sol: -.30}, {skr: 4.68, sol: -2.56}]
  assert.equal(comparisonAxis(rows), 5)
  assert.ok(Math.abs(returnBarWidth(.35, 5) - 7) < 1e-10)
  assert.equal(returnBarWidth(-2.5, 5), 50)
})
test('zero, unknown and invalid returns cannot produce a misleading bar', () => {
  assert.equal(comparisonAxis([{skr:null,sol:0}]), .01)
  assert.equal(returnBarWidth(null, 1), null)
  assert.equal(returnBarWidth(0, 1), 0)
  assert.equal(returnBarWidth(NaN, 1), null)
  assert.equal(returnBarWidth(2, 1), null)
  assert.equal(returnBarWidth(1, 0), null)
})
test('axis remains finite and includes extreme finite values', () => {
  const axis = comparisonAxis([{skr:Number.MAX_VALUE,sol:0}])
  assert.ok(Number.isFinite(axis))
  assert.equal(returnBarWidth(Number.MAX_VALUE, axis), 100)
})
