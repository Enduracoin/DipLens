"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.visibleSnapshot = visibleSnapshot;
exports.presentSnapshot = presentSnapshot;
function visibleSnapshot(snapshot, now) {
    if (!snapshot)
        return null;
    if (snapshot.mode === 'synthetic')
        return snapshot;
    return Number.isSafeInteger(now) && Number.isSafeInteger(snapshot.retrievedAt) && Number.isSafeInteger(snapshot.asOf) && snapshot.asOf % 3600 === 0 && snapshot.asOf <= snapshot.retrievedAt && snapshot.retrievedAt - snapshot.asOf < 3600 && snapshot.retrievedAt <= now && now - snapshot.retrievedAt < 86400 && snapshot.authorizationExpiresAt !== null && Number.isSafeInteger(snapshot.authorizationExpiresAt) && now < snapshot.authorizationExpiresAt ? snapshot : null;
}
const signedPct = (n) => `${n > 0 ? '+' : ''}${n.toFixed(2)}%`;
const usd = (n) => n === 0 ? '$0' : n < 0.01 ? `$${n.toPrecision(4)}` : `$${n.toFixed(2)}`;
function presentSnapshot(s) {
    const event = s.change24hPct <= -8 + 1e-9 ? 'Significant decline' : s.change24hPct >= 8 - 1e-9 ? 'Significant rise' : 'No 8% move in this observation';
    return {
        event, price: usd(s.close), change: signedPct(s.change24hPct),
        recovery: signedPct(s.bounceFrom24hClosingLowPct), momentum: signedPct(s.change3hPct),
        volume: usd(s.volume24hUsd), relative: s.relativeVolume === null ? 'Unknown — no baseline' : `${s.relativeVolume.toFixed(2)}×`,
        reserve: s.reserveUsd === null ? 'Unknown' : usd(s.reserveUsd),
        rebound: s.rebound === 'observed' ? 'Preliminary recovery observed; sustained reversal unconfirmed.' : 'No qualifying rebound observed under the current rule.',
        asOf: new Date(s.asOf * 1000).toISOString(), retrievedAt: new Date(s.retrievedAt * 1000).toISOString(),
        gaps: ['News catalyst: unverified', 'Liquidity change: unavailable', 'Pool reserve observation time: unknown', 'Network security: not checked', 'Fundamentals and broader market: not checked'],
    };
}
