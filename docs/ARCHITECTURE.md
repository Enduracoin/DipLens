# Architecture and analytical integrity

```mermaid
flowchart TD
 A[Native Android / DipLens] -->|HTTPS / review credential| W[Cloudflare Worker]
 W -->|fixed routes / IP throttling| D[SQLite Durable Object]
 D -->|reserve before each request| C[CoinGecko Pro API]
 A -->|optional authorization and signing| M[Mobile Wallet Adapter / wallet]
 A -->|public address queries| S[Solana Mainnet RPC]
```

The Worker accepts five pinned asset identities and five explicit news symbols. Provider credentials remain server-side; the review credential is not forwarded to CoinGecko. The Durable Object serializes upstream activity and reserves quota before sending each request. Failed reservations, wrong identities, invalid configuration or expired authorization fail closed. No upstream retries. Backend data caching is off.

Pool metadata and hourly OHLCV yield selected-pool USD returns, exact completed-hour close-to-close comparisons and pool participation metrics. No cross-pool extrapolation; missing observations are unavailable rather than zero. Valid subsets can be published, but comparisons require matching time windows. Relative volume and price rules are descriptive, not predictions. Thin pools and small baselines can exaggerate anomalies.

News is fetched separately by canonical coin ID, at most five returned items per asset; the SOL news identifier is distinct from the wrapped SOL mint. HTTPS links, publication dates and related-coin tags are checked; exact duplicate entries are suppressed within each feed. Headline topic classification is lexical. Publication time is not event time or causal evidence.

One five-asset intelligence refresh reserves up to 15 upstream calls (10 market, 5 news) across 10 client requests. Pacing respects the 6 requests/60-second client limit and 12 upstream attempts/minute cap. Market data is published before the progressive news phase. Foreground cold launch and manual refresh trigger retrieval; navigation does not. No background polling or push delivery.

Data remains in process memory for at most 24 hours or earlier authorization expiry; historical observations are labeled. The provider-validation clock uses a bounded two-second margin to accommodate small device skew while making expiry conservative. Wallet-signing and pacing clocks are unchanged. Major clock errors and hour boundaries can still cause conservative rejection.

Optional wallet use is independent of hosted review access. The canonical SKR mint is used for token-account lookup; integer amounts are aggregated and validated. Staked/escrowed assets are excluded. Local signature verification demonstrates key control only, not identity or eligibility.
