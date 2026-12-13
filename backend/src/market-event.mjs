const H = 3600;
const unavailable = (reason) => ({ status: 'unavailable', reason, tradeRecommendation: 'none' });
function analyzeHourly(input, nowSec) {
    if (!Number.isSafeInteger(nowSec) || nowSec < 49 * H)
        return unavailable('Invalid analysis time');
    if (!Array.isArray(input) || input.length > 1000)
        return unavailable('Invalid candle collection');
    const bars = [];
    const seen = new Set();
    for (const x of input) {
        if (!Array.isArray(x) || x.length !== 6 || !x.every(v => typeof v === 'number' && Number.isFinite(v)))
            return unavailable('Malformed candle');
        const [t, o, h, l, c, v] = x;
        if (!Number.isSafeInteger(t) || t < 0 || t % H !== 0 || t > nowSec || seen.has(t) || Math.min(o, h, l, c) <= 0 || l > Math.min(o, c) || h < Math.max(o, c) || v < 0)
            return unavailable('Invalid or duplicate candle');
        seen.add(t);
        if (t + H <= nowSec)
            bars.push([t, o, h, l, c, v]);
    }
    bars.sort((a, b) => a[0] - b[0]);
    const b = bars.slice(-49);
    if (b.length < 49)
        return unavailable('Need 49 completed hourly candles');
    if (b.some((x, i) => i > 0 && x[0] - b[i - 1][0] !== H))
        return unavailable('Missing hourly observations');
    const last = b[48], asOf = last[0] + H;
    if (nowSec - asOf > 90 * 60)
        return unavailable('Stale completed candle');
    const recent = b.slice(25), prior = b.slice(1, 25);
    const sum = (a) => a.reduce((s, x) => s + x[5], 0);
    const recentVolume = sum(recent), priorVolume = sum(prior);
    const pct = (a, z) => ((a - z) / z) * 100;
    const change24hPct = pct(last[4], b[24][4]);
    const change3hPct = pct(last[4], b[45][4]);
    const bounceFrom24hClosingLowPct = pct(last[4], Math.min(...b.slice(24).map(x => x[4])));
    const relativeVolume = priorVolume > 0 ? recentVolume / priorVolume : null;
    if (![recentVolume, priorVolume, change24hPct, change3hPct, bounceFrom24hClosingLowPct, ...(relativeVolume === null ? [] : [relativeVolume])].every(Number.isFinite))
        return unavailable('Non-finite derived metric');
    const flags = ['Single pool; not a market-wide price', 'News catalyst, liquidity and token security not verified'];
    if (recent.some(x => x[5] === 0))
        flags.push('Zero-volume intervals; price may be carried forward');
    if (relativeVolume === null)
        flags.push('No volume baseline');
    // Tolerance only for floating-point roundoff at the threshold.
    const eps = 1e-9;
    const event = change24hPct <= -8 + eps ? 'sharp-drop' : change24hPct >= 8 - eps ? 'sharp-rally' : 'ordinary';
    const rebound = event === 'sharp-drop' && change3hPct >= 2 - eps && bounceFrom24hClosingLowPct >= 3 - eps && b.slice(-3).every(x => x[5] > 0) ? 'observed' : 'not-observed';
    // Candle timestamps denote interval starts. Compare completed closes, not opens.
    const returns = [1,3,6,12,24,48].map(hours => {
        const start = b[48-hours];
        const value = pct(last[4], start[4]);
        // Do not label carried-forward endpoints as observed price changes.
        return { hours, startAt: asOf-hours*H, endAt: asOf, returnPct: start[5]>0 && last[5]>0 && Number.isFinite(value) ? value : null };
    });
    // A fixed grid of successive close-to-close hourly returns. Null marks a gap,
    // never a zero return. Existing identity and candle checks run before this.
    const hourlyReturns = b.slice(1).map((bar, i) => {
        const previous = b[i];
        const endAt = bar[0] + H;
        const value = pct(bar[4], previous[4]);
        return { startAt: endAt-H, endAt, returnPct: previous[5]>0 && bar[5]>0 && Number.isFinite(value) ? value : null };
    });
    return { status: 'ok', asOf, returns, hourlyReturns, close: last[4], change24hPct, volume24hUsd: recentVolume, relativeVolume, change3hPct, bounceFrom24hClosingLowPct, event, rebound, flags, catalyst: 'unknown', tradeRecommendation: 'none' };
}
/** Decode only the documented CoinGecko envelope. Caller must independently verify pool/token, units and timeframe. */
function extractPoolCandles(payload) {
    if (typeof payload !== 'object' || payload === null)
        return null;
    const p = payload;
    return p.data?.attributes?.ohlcv_list ?? null;
}
export {analyzeHourly,extractPoolCandles};
