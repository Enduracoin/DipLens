import test from 'node:test'
import assert from 'node:assert/strict'
import { APPROVED_ASSETS, matchesAsset } from '../src/features/markets/data-access/approved-assets.ts'

test('approved asset identities are distinct and immutable', () => {
  assert.deepEqual(Object.keys(APPROVED_ASSETS), ['SKR', 'SOL', 'JUP', 'RAY', 'JTO'])
  assert.equal(new Set(Object.values(APPROVED_ASSETS).map(a=>a.identity.assetId)).size,5)
  assert.equal(new Set(Object.values(APPROVED_ASSETS).map(a=>a.identity.pool)).size,5)
  assert.ok(Object.values(APPROVED_ASSETS).every(a=>Object.isFrozen(a.identity)))
})
test('selection rejects an observation belonging to a different asset, pool or side', () => {
  for (const key of ['SKR', 'SOL', 'JUP', 'RAY', 'JTO']) {
    const identity = APPROVED_ASSETS[key].identity
    assert.ok(matchesAsset(identity, key))
    assert.equal(matchesAsset(identity, key === 'SKR' ? 'SOL' : 'SKR'), false)
    assert.equal(matchesAsset({ ...identity, pool: 'wrong' }, key), false)
    assert.equal(matchesAsset({ ...identity, side: 'quote' }, key), false)
  }
})
