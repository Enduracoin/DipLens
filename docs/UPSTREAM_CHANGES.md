# Upstream source-change inventory — review draft

DipLens incorporates and modifies a Solana Mobile application scaffold. TEF has modified the following paths relative to the initial local Git baseline. The initial local baseline is not independently proven identical to the upstream scaffold. This inventory is supplemental and does not replace prominent per-file change notices required by applicable licenses. Review other modified configuration, native and asset files before release.

- `src/app/_layout.tsx` — present in release
- `src/app/tools/_layout.tsx` — present in release
- `src/app/tools/index.tsx` — present in release
- `src/app/tools/wallet-actions.tsx` — present in release
- `src/features/cluster/data-access/cluster-store.ts` — present in release
- `src/features/core/data-access/app-providers.tsx` — present in release
- `src/features/settings/settings-feature-entry.tsx` — present in release
- `src/features/tools/tools-feature-entry.tsx` — present in release
- `src/features/tools/tools-feature-sign-and-send-transaction.tsx` — removed from release
- `src/features/tools/tools-feature-sign-transaction.tsx` — removed from release
- `src/features/tools/tools-feature-wallet-actions.tsx` — present in release
- `src/features/tools/ui/tools-ui-action-card.tsx` — present in release
- `src/features/wallet/data-access/use-wallet-sign-and-send-transaction.tsx` — removed from release
- `src/features/wallet/ui/wallet-ui-connect-button.tsx` — present in release
- `src/features/wallet/util/assert-can-pay-transaction-fee.tsx` — removed from release
- `src/features/wallet/util/execute-wallet-sign-and-send-transaction.tsx` — removed from release
- `src/features/wallet/util/execute-wallet-sign-transaction.tsx` — removed from release
- `src/features/wallet/wallet-feature-account.tsx` — present in release
- `src/features/wallet/wallet-feature-connected.tsx` — present in release
- `src/features/wallet/wallet-feature-entry.tsx` — present in release
