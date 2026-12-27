// v0.59 (#433): the short form of Math.hypot for two numbers gives exactly the same bits as the full method it stands in for: node tests/detmath.js
const S = require('./lib').loadSim('Math'), h = S.Math.hypot;
const full = (...a) => { const v = a.map(x => Math.abs(+x)); if (v.includes(Infinity)) return Infinity; if (v.some(x => x !== x)) return NaN; const max = v.reduce((p, q) => q > p ? q : p, 0); if (max === 0) return 0; let sum = 0, comp = 0; for (const x of v) { const q = x / max, s = q * q - comp, pre = sum + s; comp = (pre - sum) - s; sum = pre } return Math.sqrt(sum) * max };
let bad = 0, n = 0; const same = (...a) => { n++; if (!Object.is(h(...a), full(...a))) { bad++; if (bad < 5) console.log('FAIL', a, h(...a), full(...a)) } };
const sp = [0, -0, 1, -1, Infinity, -Infinity, NaN, 5e-324, 1e-320, 1e308, 1.7976931348623157e308, 3, 4]; for (const a of sp) { same(a); for (const b of sp) { same(a, b); same(a, b, 2) } }
let seed = 7; const r = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296, num = () => { const k = r(); return k < 0.4 ? (r() - 0.5) * 300 : k < 0.7 ? (((r() * 400) | 0) - 200) / 2 : (r() - 0.5) * 10 ** (((r() * 600) | 0) - 300) };
for (let i = 0; i < 300000; i++) { same(num(), num()); if (i % 10 === 0) same(num(), num(), num()) }
console.log(`detmath: ${bad ? 0 : 1} passed, ${bad ? 1 : 0} failed (${n} comparisons, ${bad} different)`); process.exit(bad ? 1 : 0);
