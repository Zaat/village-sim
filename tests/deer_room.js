'use strict';
/* v0.52 (#323): deer need room. A herd crowded into a small area breeds no more and thins, a hard winter most of all; a spread-out herd is left alone. */
const { loadSim } = require('./lib');
const S = loadSim('World,CFG,Animal,deerCrowd');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const mk = seed => { const w = new S.World(seed); w.animals = w.animals.filter(a => a.kind !== 'deer'); return w };
const deer = (w, c) => w.animals.filter(a => a.alive && a.kind === 'deer' && (!c || Math.hypot(a.x - c[0], a.y - c[1]) < 12));       // c: only the deer about the crowded spot (wildlife may also arrive elsewhere on the map)
const w = mk(12), x0 = w.cx + 10, y0 = w.cy + 10; let put = 0;
for (let dy = -4; dy <= 4 && put < 36; dy++) for (let dx = -4; dx <= 4 && put < 36; dx++) { const x = x0 + dx, y = y0 + dy; if (w.walkable(y * S.CFG.W + x)) { const a = new S.Animal(w, 'deer', x, y); a.sex = put % 2 ? 'f' : 'm'; w.animals.push(a); put++ } }
const C0 = [x0, y0], start = deer(w, C0).length; ok(start >= 20, 'a crowd was placed: ' + start);
let peak = start; for (let d = 0; d < S.CFG.DPS * 4 * 2; d++) { for (let i = 0; i < S.CFG.TPD; i++) w.step(); peak = Math.max(peak, deer(w, C0).length) }
const left = deer(w, C0).length;
ok(peak <= start, 'a crowded herd does not grow: ' + start + ' -> peak ' + peak);
ok(left < start, 'it thins over two years: ' + start + ' -> ' + left);
const worst = Math.max(0, ...deer(w).map(a => S.deerCrowd(w, a)));
ok(worst < 14, 'no deer is left with a crowd of fourteen about it: ' + worst);
console.log(fails ? fails + ' failed' : 'deer room ok'); process.exit(fails ? 1 : 0);
