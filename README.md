# DipLens — Intelligent Market Awareness

**Know what moved. Understand what matters. Explore the evidence.**

A native Android market-awareness application for Solana and Seeker, developed by The Enduracoin Foundation LLC (TEF) for the Long Tail hackathon. DipLens connects selected-pool market analytics, comparative intelligence, publisher headlines, in-app rule matches and optional wallet-aware SKR intelligence in one mobile interface.

## Install and evaluate

**Official repository:** [Enduracoin/DipLens](https://github.com/Enduracoin/DipLens)

**Release:** [DipLens v1.0.3](https://github.com/Enduracoin/DipLens/releases/tag/v1.0.3)

**APK:** [Download DipLens v1.0.3 for Android ARM64](https://github.com/Enduracoin/DipLens/releases/download/v1.0.3/DipLens-v1.0.3-arm64.apk)

**Demonstration:** [Watch the 2-minute, 41-second video](https://youtu.be/2w1cTBL3zUU)

**Release materials:** [Third-party notices](https://github.com/Enduracoin/DipLens/releases/download/v1.0.3/DipLens-v1.0.3-Third-Party-Notices.zip) · [SHA-256 checksums](https://github.com/Enduracoin/DipLens/releases/download/v1.0.3/DipLens-v1.0.3-SHA256SUMS.txt)

**Demonstration:** [Watch DipLens in action](https://github.com/Enduracoin/DipLens/releases/download/v1.0.3/DipLens_Demo_v103_Fenrir_r4.mp4)

**Integrity verification:** [SHA256SUMS.txt](https://github.com/Enduracoin/DipLens/releases/download/v1.0.3/SHA256SUMS.txt)

The release links above are intended publication URLs
and become functional when the official release is published.

Version 1.0.3 (version code 4), Android ARM64, package `com.enduracoin.diplens`. Download the official TEF-signed APK, verify the SHA-256 below, install on your Seeker or compatible Android device, and accept the usage agreement. Android may require temporary permission to install from your chosen trusted source. Turn that permission off afterward. An optional compatible Mainnet wallet supports connect and off-chain ownership verification; no funded wallet is required.

Hosted intelligence is a restricted competition preview. Hosted market and news access is currently disabled pending confirmation of provider usage and reviewer-access arrangements. The demonstration video shows previously validated live data from a physical Seeker. Authorized reviewers may contact TEF through the competition organizers regarding controlled access. Access is subject to provider permissions, quota and availability. No provider credentials or review codes are distributed publicly. Independent backend setup instructions are provided below.

APK SHA-256: `170f62a8dbec3b84cc33a2393641709a241a092b726bf4b86e9bdd94d0202408`

TEF signing certificate SHA-256: `9ec78bd530c262add09ffb80061bb553ce607cc1e75f515219b367fe79df08da`

## Why DipLens?

Market moves, news and wallet context are often spread across different applications. DipLens brings these together without pretending that headline timing proves causation or that selected-pool observations represent the entire market. The interface emphasizes evidence, coverage, freshness and limitations instead of trade recommendations.

## Features

- Markets: five supported Solana assets (SKR, SOL, JUP, RAY, JTO), pinned USDC pools, ranked completed-hour 24-hour returns and individual market metrics.
- Intel: aligned comparisons over 1, 3, 6, 12, 24 and 48 hours; relative leadership, rolling participation and hourly evolution.
- Catalyst Intelligence: asset-specific publisher headlines, lexical topic labels, publication timing and links to original sources. Not generated article summaries or verified causal explanations.
- Watchlist: local preferences and market/news coverage. Alerts: foreground rule matches for price, volume and qualified recovery; no push or continuous background monitoring.
- My SKR Intelligence: optional connected-wallet SKR balance, token-account count and relevant market/news context. Staked and escrowed balances are excluded.

## How CoinGecko API is used

CoinGecko drives the product through selected Solana pool details, hourly OHLCV and the asset-specific news endpoint. The controlled Worker uses the Pro API, validates token/pool identity and observation windows, and supplies bounded responses to the mobile app. These observations drive comparative returns, participation metrics, volume anomaly rules and catalyst evidence. Attribution appears on relevant screens. [CoinGecko](https://www.coingecko.com/) / [GeckoTerminal](https://www.geckoterminal.com/); publisher content remains subject to its own rights. See [Architecture](docs/ARCHITECTURE.md).

## How Solana Mobile is used

Built from a Solana Mobile template using Expo and React Native, DipLens connects to compatible wallets through Mobile Wallet Adapter. An explicitly approved, nonce-bound, expiring off-chain message demonstrates key control by local signature verification; it is not a transaction or backend authentication. Public Solana RPC queries provide wallet balances and SKR token-account information. The wallet identity view also supports Seeker Genesis Token and primary .skr domain lookup when available; positive results were not demonstrated in the final device test. Wallet connection is optional for market intelligence. No automated trades or transfers are offered in the production UI.

## Screenshots

| Markets | Market Alerts | My SKR Intelligence |
| :---: | :---: | :---: |
| ![Markets](docs/screenshots/01-Markets.png) | ![Market Alerts](docs/screenshots/02-Market-Alerts.png) | ![My SKR Intelligence](docs/screenshots/04-My-SKR-Intelligence.png) |

Captured on December 13, 2026, on a physical Solana Seeker.

Market data provided by [CoinGecko API](https://www.coingecko.com/en/api) /
[GeckoTerminal](https://www.geckoterminal.com/).
Wallet balance obtained through Solana RPC.

Screenshots show historical selected-pool observations,
not live quotations. The SKR screenshot uses a zero-balance
demonstration wallet. For informational purposes only.

## Setup and build

Qualified environment: macOS Apple Silicon, Node 26.14.0, npm 11.21.3, JDK 17, Android SDK platform 37, Build Tools 37.0.0, NDK 27.1.12297006, Gradle wrapper 9.4.1. Expo SDK 58 and React Native 0.88.1 are pinned in the dependency lock. Install Android SDK components and accept their licenses. Set `ANDROID_HOME` and `JAVA_HOME` appropriately for your machine.

From the repository root:

```sh
npm ci --no-audit --no-fund
node --test scripts/diplens*.test.mjs
npx --no-install tsc --noEmit
npm run wallet:check
node --test backend/tests/service.test.mjs
cd android
./gradlew --no-daemon generateCodegenArtifactsFromSchema -PreactNativeArchitectures=arm64-v8a --console=plain
./gradlew --no-daemon :app:assembleRelease -PreactNativeArchitectures=arm64-v8a --console=plain
```

The above produces `android/app/build/outputs/apk/release/app-release-unsigned.apk` without signing environment variables. A local unsigned build is not installable; use your own PKCS12 signing key via the four environment variables documented in `.env.example`, or install the official signed release. Never use TEF's key. A differently signed build cannot upgrade the official APK in place. Do not regenerate native folders with Expo prebuild or run Gradle clean as part of these instructions; the checked-in native configuration is intentional. Independent build verification succeeded on December 13, 2026; byte-for-byte reproducibility is not claimed.

Backend setup is documented in [Backend setup](docs/BACKEND_SETUP.md). The competition client targets a fixed HTTPS origin and review expiry; independent operators must configure their own endpoint and authorization window in source and rebuild. The sample configuration is disabled by default.

## Qualification and limitations

150 offline tests (110 native logic, 40 backend), TypeScript check, two wallet SDK patch checks, independent unsigned build, and physical Seeker qualification. A controlled live launch on December 13, 2026 validated five market observations and five news feeds (25 headline entries, not necessarily distinct stories). Wallet signing and a zero-balance SKR wallet were demonstrated on-device; nonzero aggregation was tested offline. Market and news data may be partial or unavailable. Read [Security](SECURITY.md) and [Disclaimer](DISCLAIMER.md).

## License and attribution

Source: Apache License 2.0; see [LICENSE](LICENSE), [NOTICE](NOTICE) and [third-party notices](THIRD_PARTY_NOTICES.md). This does not license third-party data, grant access to TEF's hosted service, or confer additional trademark rights. Use at your own risk. [Terms of use](TERMS_OF_USE.md) · [Privacy](PRIVACY.md).
