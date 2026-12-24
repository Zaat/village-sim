// The big check of the second land (v0.56, #248): many worlds per map type, is every start playable, do great rivers stay on the map
// and have a crossing, is the same seed the same land, and how long does a world take to make. tests/land.js does a small part of this.
//   node tools/land_check.js [types] [worlds=60] [size=standard|large|compact]
const S = require('../tests/lib').loadSim('World,CFG,TERR,MAP_ORDER,landRegions');
const [types, n = 60, size = 'standard'] = process.argv.slice(2), T = S.TERR, dims = { compact: [200, 140], standard: [260, 180], large: [340, 236] }[size];
let failed = 0;
for (const map of types ? types.split(',') : S.MAP_ORDER) {
  const bad = [], tries = [0, 0, 0, 0], cross = {}, ms = [], share = [], home = []; let off = 0, differ = 0, cut = 0; const [W, H] = dims;
  for (let k = 0; k < +n; k++) {
    const seed = (31 + k * 2654435761) >>> 0, t0 = performance.now(), w = new S.World(seed, { map, genV: 2, fade: true }, dims), L = w._land; ms.push(performance.now() - t0);
    let grass = 0, rock = 99, water = 99, land = 0, mt = 0;
    for (let i = 0; i < W * H; i++) { const t = w.terr[i], d = Math.hypot(i % W - w.cx, ((i / W) | 0) - w.cy); if (t >= T.SAND) land++; if (t === T.ROCK || t === T.PEAK) mt++; if (t === T.GRASS && d <= 25) grass++; if (t === T.ROCK && d > 8 && d < rock) rock = d; if (t === T.SHALLOW && d < water) water = d }
    share.push(mt / land); home.push(L.home); tries[L.tries]++;
    if (grass < 800 || rock > 35 || water > 25 || !w.fishOK || w.neigh.length < 3) bad.push(seed);
    if (w.full) { const R = S.landRegions(w), h = R.label[(w.cy + 2) * W + w.cx]; for (let l = 1; l < R.sizes.length; l++) if (l !== h && R.sizes[l] >= 200) cut++ }
    if (L.great) { let runs = 0, on = false, out = 0; for (const [x, y, ground] of L.course) { if (!ground) continue; if (x < 0 || y < 0 || x >= W || y >= H) { out++; continue } const dry = w.terr[y * W + x] > T.SHALLOW; if (dry && !on) runs++; on = dry } cross[runs] = (cross[runs] || 0) + 1; if (out > 2) off++ }
    if (k < 4 && Buffer.compare(Buffer.from(w.terr), Buffer.from(new S.World(seed, { map, genV: 2, fade: true }, dims).terr))) differ++;
  }
  const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(p * a.length))], pc = v => Math.round(100 * v) + '%'; failed += bad.length + off + differ;
  console.log(`${map} ${size}: ${n} worlds, ${bad.length} poor starts ${bad.slice(0, 5).join(' ')}| redraws 0/1/2/3 ${tries.join('/')} | rock ${pc(q(share, .1))} ${pc(q(share, .5))} ${pc(q(share, .9))} | home land ${q(home, .1)} ${q(home, .5)} ${q(home, .9)} | great rivers by crossings ${JSON.stringify(cross)}, off the map ${off} | land cut off ${cut} | differs ${differ} | ${Math.round(q(ms, .5))} ms, slowest ${Math.round(q(ms, 1))}`);
}
process.exit(failed ? 1 : 0);
