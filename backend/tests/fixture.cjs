"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.nowSec = void 0;
exports.sample = sample;
exports.nowSec = Date.parse('2026-12-06T16:30:00Z') / 1000;
function sample() {
    const last = Math.floor(exports.nowSec / 3600) * 3600 - 3600;
    return Array.from({ length: 49 }, (_, i) => {
        const c = i <= 24 ? 100 : i <= 45 ? 100 - (i - 24) * 12 / 21 : 88 + (i - 45) * 4 / 3;
        return [last - (48 - i) * 3600, c, c * 1.01, c * .99, c, i > 24 ? 240 : 100];
    });
}
