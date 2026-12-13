/**
 * DipLens - Wallet UI Authorization Policy Patch
 *
 * The Enduracoin Foundation LLC
 *
 * Purpose:
 * Respect intentional wallet authorization refusals.
 * Prevent automatic authorization retries.
 *
 * Target:
 * @wallet-ui/react-native-kit v4.4.1
 *
 * Scope:
 * React Native distribution only.
 *
 * This patch does not bypass wallet authorization,
 * grant additional permissions, or modify signatures.
 */

import { readFileSync, writeFileSync } from 'node:fs'
import process from 'node:process'

const EXPECTED_VERSION = '4.4.1'

const packageRoot = new URL('../node_modules/@wallet-ui/react-native-kit/', import.meta.url)

const packageFile = new URL('package.json', packageRoot)

const nativeBundle = new URL('dist/index.native.mjs', packageRoot)

const checkOnly = process.argv.includes('--check')

function fail(message) {
  console.error(`[DipLens Wallet Patch] ${message}`)
  process.exit(1)
}

function countOccurrences(source, search) {
  return source.split(search).length - 1
}

const packageInfo = JSON.parse(readFileSync(packageFile, 'utf8'))

if (packageInfo.version !== EXPECTED_VERSION) {
  fail(
    `Unsupported Wallet UI version: ${packageInfo.version}. ` +
      `Expected ${EXPECTED_VERSION}. ` +
      'Review authorization behavior before updating this patch.',
  )
}

const patches = [
  {
    name: 'Standard authorization retry',

    original: `    if (error instanceof SolanaMobileWalletAdapterProtocolError && error.code === SolanaMobileWalletAdapterProtocolErrorCode.ERROR_AUTHORIZATION_FAILED) {
      const authorizationResult = await wallet.authorize({ chain, identity });
      return (await handleAuthorizationResult(authorizationResult)).selectedAccount;
    }`,

    replacement: `    // DipLens: Do not retry a refused wallet authorization.
    // Return the original error to the requesting application.`,
  },

  {
    name: 'Sign-in authorization retry',

    original: `        if (error instanceof SolanaMobileWalletAdapterProtocolError && error.code === SolanaMobileWalletAdapterProtocolErrorCode.ERROR_AUTHORIZATION_FAILED) {
          const result = await wallet.authorize({
            chain,
            identity,
            sign_in_payload: signInPayload
          });
          if (!result.sign_in_result) {
            throw new Error("Sign in result not retrieved.", { cause: error });
          }
          const { selectedAccount: account } = await handleAuthorizationResult(result);
          return convertSignInResult({ account, signInResult: result.sign_in_result });
        }`,

    replacement: `        // DipLens: Do not retry a refused sign-in authorization.
        // Return the original error to the requesting application.`,
  },
]

const originalSource = readFileSync(nativeBundle, 'utf8')

let updatedSource = originalSource

let appliedCount = 0
let verifiedCount = 0

for (const patch of patches) {
  const originalCount = countOccurrences(updatedSource, patch.original)

  const replacementCount = countOccurrences(updatedSource, patch.replacement)

  if (originalCount === 0 && replacementCount === 1) {
    console.info(`[DipLens Wallet Patch] Already applied: ${patch.name}`)

    verifiedCount += 1
    continue
  }

  if (originalCount !== 1 || replacementCount !== 0) {
    fail(`Unexpected source structure: ${patch.name}. ` + 'No changes written. Manual review required.')
  }

  if (checkOnly) {
    fail(`Required patch has not been applied: ${patch.name}`)
  }

  updatedSource = updatedSource.replace(patch.original, patch.replacement)

  appliedCount += 1
  verifiedCount += 1

  console.info(`[DipLens Wallet Patch] Prepared: ${patch.name}`)
}

if (verifiedCount !== patches.length) {
  fail('Not all authorization patches were verified.')
}

if (updatedSource !== originalSource) {
  writeFileSync(nativeBundle, updatedSource, 'utf8')
}

console.info(`[DipLens Wallet Patch] Wallet UI ${packageInfo.version}`)

console.info(`[DipLens Wallet Patch] Patches applied: ${appliedCount}`)

console.info(`[DipLens Wallet Patch] Patches verified: ${verifiedCount}/${patches.length}`)

console.info('[DipLens Wallet Patch] PASS - Authorization retry policy')
