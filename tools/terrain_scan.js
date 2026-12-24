// Terrain scan: over N seeds per map type, how much of the land is mountain, how big is the biggest rock blob, how much grass is near the camp.
// Usage: node tools/terrain_scan.js [types=island,archipelago,continent,river,lakeland,peninsula] [seeds=40] [--seed0=1000]
// Used for terrain generation v2 (#248): run before and after a generator change and compare the p10/50/90 columns.
const { loadSim } = require('../tests/lib');
const S = loadSim('World,CFG,TERR,FEAT');
const args = process.argv.slice(2).filter(a => !a.startsWith('--')), SEED0 = +((process.argv.find(a => a.startsWith('--seed0=')) || '--seed0=1000').slice(8)); const types = (args[0] || 'island,archipelago,continent,river,lakeland,peninsula').split(','), N0 = +args[1] || 40, dims = [340, 236];
const T = S.TERR, GENV = +((process.argv.find(a => a.startsWith('--genv=')) || '--genv=1').slice(7));          // --genv=2: the second land (v0.56)
for (const type of types) {
  const rows = [];
  for (let k = 0; k < N0; k++) {
    const seed = SEED0 + k * 7919 + 275211679 % 1000;
    let w; try { w = new S.World(seed, { map: type, hardship: 0, ...(GENV > 1 ? { genV: GENV, fade: true } : {}) }, dims) } catch (e) { continue }
    const { W, H } = S.CFG, N = W * H; let land = 0, mt = 0, grass = 0;
    // restrict to the home window for island/archipelago, whole map otherwise
    const full = !(type === 'island' || type === 'archipelago');
    const x0 = full ? 0 : w.ox, y0 = full ? 0 : w.oy, x1 = full ? W : GENV > 1 ? W - w.ox : w.ox + 160, y1 = full ? H : GENV > 1 ? H - w.oy : w.oy + 112;
    let g40 = 0, m40 = 0, l40 = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const t = w.terr[y * W + x]; if (t >= T.SAND) { land++; if (t >= T.ROCK && t <= T.PEAK) mt++; if (t === T.GRASS) grass++ } const d = Math.hypot(x - w.cx, y - w.cy); if (d <= 40 && t >= T.SAND) { l40++; if (t === T.GRASS) g40++; if (t === T.ROCK || t === T.PEAK) m40++ } }
    // biggest rock/peak blob
    const seen = new Uint8Array(N); let big = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const s = y * W + x; if (seen[s] || (w.terr[s] !== T.ROCK && w.terr[s] !== T.PEAK)) continue; const q = [s]; seen[s] = 1; for (let h = 0; h < q.length; h++) { const i = q[h], xx = i % W, yy = (i / W) | 0; for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) { const nx = xx + dx, ny = yy + dy; if (nx < x0 || ny < y0 || nx >= x1 || ny >= y1) continue; const j = ny * W + nx; if (seen[j] || (w.terr[j] !== T.ROCK && w.terr[j] !== T.PEAK)) continue; seen[j] = 1; q.push(j) } } if (q.length > big) big = q.length }
    rows.push({ seed, land, mtShare: mt / land, grass, bigShare: big / land, grass40: g40, mtn40: m40, land40: l40 });
  }
  const f = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] };
  const col = k => rows.map(r => r[k]);
  console.log(type, 'n=' + rows.length, 'mtShare p10/50/90/max', [f(col('mtShare'), .1), f(col('mtShare'), .5), f(col('mtShare'), .9), f(col('mtShare'), .999)].map(v => (100 * v).toFixed(0) + '%').join(' '),
    '| biggest blob share p50/90/max', [f(col('bigShare'), .5), f(col('bigShare'), .9), f(col('bigShare'), .999)].map(v => (100 * v).toFixed(0) + '%').join(' '),
    '| grass tiles p10/50/90', [f(col('grass'), .1), f(col('grass'), .5), f(col('grass'), .9)].join('/'),
    '| grass within 40 of camp p10/50/90', [f(col('grass40'), .1), f(col('grass40'), .5), f(col('grass40'), .9)].join('/'),
    '| worst3 by mtShare', rows.slice().sort((a, b) => b.mtShare - a.mtShare).slice(0, 3).map(r => r.seed + ':' + (100 * r.mtShare).toFixed(0) + '%').join(' '));
}
