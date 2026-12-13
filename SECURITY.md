# Security

Competition preview: v1.0.3. Report suspected vulnerabilities privately to the repository owner through an approved private contact channel; never post live credentials, wallet keys or exploit material in public issues. No security response SLA is promised.

Provider keys are held as Cloudflare secrets; the APK contains no intended provider key. Review access uses a private shared random code, Android secure storage, HTTPS origin scoping, failed-auth throttling and expiry. Wallet signing is explicit and locally verified. No transaction is required for ownership verification. A durable quota ledger fails closed; caching is disabled in the shipped configuration.

December 13, 2026 qualification: 150 regression tests, full TypeScript validation, native wallet checks and independent source build. Gitleaks scans found no recognized leaks in the 14-commit private history and staged source; this is not a formal audit or proof of absence of secrets.

Known dependency risk: npm audit --omit=dev reported seven moderate findings in the css-what/css-select/react-native-svg/heroui-native and minimatch/@expo/fingerprint/expo chains. See advisory IDs GHSA-4x64-245j-54h4, GHSA-2xp8-p559-r942, GHSA-9j36-46c5-8qff, GHSA-g3hv-75wg-m249 and GHSA-c859-jr93-m5j4. Reachability is not established; the forced npm fix would downgrade Expo incompatibly. No forced upgrade/downgrade was applied. Upstream native/Gradle/OpenSSL deprecation warnings remain. Keep dependencies under review before wider distribution.
