import test from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign, verify } from 'node:crypto'
import { ownershipMessage, ownershipSignature, challengeIsTimely, verifyOwnershipProof } from '../src/features/wallet/util/ownership-challenge.ts'
import { normalizeAlertPreferences, filterAlerts } from '../src/features/alerts/data-access/alert-preferences.ts'
const address = 'So11111111111111111111111111111111111111112'
const issuedAt = 1797110000000
const nonce = 'abcd'.repeat(8)
const message = new TextEncoder().encode(ownershipMessage(address, nonce, issuedAt))
const keys = generateKeyPairSync('ed25519')
const signature = new Uint8Array(sign(null, message, keys.privateKey))
const check = (sig, bytes) => Promise.resolve(verify(null, bytes, keys.publicKey, sig))
const proof = (payload, extra = {}) => verifyOwnershipProof({ message, payload, issuedAt, clock: () => issuedAt + 1000, verify: check, ...extra })
test('ownership challenge is domain and address bound, nonce unique, explicit no transaction and time bounded', () => {
  const text = ownershipMessage(address, nonce, issuedAt)
  assert.match(text, /DipLens wallet ownership verification/)
  assert.ok(text.includes(address) && text.includes(nonce) && text.includes('No transaction'))
  assert.notEqual(text, ownershipMessage(address, '0'.repeat(32), issuedAt))
  assert.throws(() => ownershipMessage('invalid', nonce, issuedAt))
  assert.throws(() => ownershipMessage(address, 'bad', issuedAt))
  assert.equal(challengeIsTimely(issuedAt, issuedAt + 119999), true)
  assert.equal(challengeIsTimely(issuedAt, issuedAt + 120000), false)
  assert.equal(challengeIsTimely(issuedAt, issuedAt - 1), false)
})
test('raw and exact message-plus-signature payloads verify cryptographically', async () => {
  assert.equal(await proof(signature), true)
  const combined = new Uint8Array([...message, ...signature])
  assert.deepEqual(ownershipSignature(message, combined), signature)
  assert.equal(await proof(combined), true)
})
test('tampered message, wrong key, wrong signature and malformed payload fail closed', async () => {
  const combined = new Uint8Array([...message, ...signature]); combined[0] ^= 1
  assert.equal(await proof(combined), false)
  const invalid = signature.slice(); invalid[0] ^= 1
  assert.equal(await proof(invalid), false)
  assert.equal(await proof(signature, {message:new Uint8Array([...message, 1])}), false)
  const wrong = generateKeyPairSync('ed25519')
  assert.equal(await proof(signature, {verify:(s,b)=>Promise.resolve(verify(null,b,wrong.publicKey,s))}), false)
  assert.equal(await proof(new Uint8Array(63)), false)
})
test('expired, clock reversal and verification errors cannot produce verified ownership', async () => {
  assert.equal(await proof(signature, {clock:()=>issuedAt+120000}), false)
  assert.equal(await proof(signature, {clock:()=>issuedAt-1}), false)
  let calls=0
  assert.equal(await proof(signature, {clock:()=>issuedAt+(calls++?120000:1)}), false)
  assert.equal(await proof(signature, {verify:async()=>{throw Error('unsupported')}}), false)
})
test('alert preferences normalize duplicates and unknown rules, default to all rules', () => {
  assert.deepEqual(normalizeAlertPreferences(null), {watchedOnly:false,kinds:['decline','rise','volume','recovery']})
  assert.deepEqual(normalizeAlertPreferences({watchedOnly:true,kinds:['volume','volume','bad','rise']}), {watchedOnly:true,kinds:['rise','volume']})
  assert.deepEqual(normalizeAlertPreferences({watchedOnly:'true',kinds:[]}), {watchedOnly:false,kinds:[]})
})
test('alert preference filters select only enabled rules and watched assets', () => {
  const alerts = [{asset:'SKR',kind:'rise'},{asset:'SOL',kind:'volume'},{asset:'JTO',kind:'volume'}]
  assert.deepEqual(filterAlerts(alerts,{watchedOnly:true,kinds:['volume']},['SKR','JTO']),[alerts[2]])
  assert.deepEqual(filterAlerts(alerts,{watchedOnly:false,kinds:[]},[]),[])
  assert.deepEqual(filterAlerts(alerts,{watchedOnly:false,kinds:['rise','volume']},[]),alerts)
})
