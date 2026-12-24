// Land fingerprints: node tests/land.js [--update]
// Saves and seeds do not store the terrain: it is rebuilt from the seed on every load. So the land of a shipped version must never
// change. This builds many worlds and compares a fingerprint of each (tiles, heights, trees and stone, fish, camp, neighbours, wildlife)
// with tests/land.json. --update is only for ADDING cases or a new land version; an existing line that changes is a bug.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const S = require('./lib').loadSim('World,CFG,TERR,MAP_ORDER,worldLine,parseWorldLine,serializeWorld,deserializeWorld');
const FILE = path.join(__dirname, 'land.json'), SEEDS = [1, 4242, 9001, 275211679, 3999999999];
const SIZES = { compact: [200, 140], standard: [260, 180], large: [340, 236] };
/* the cases a player can have: every map type at every size it can be created at, plus the older ways of building the island maps */
const cases = [];
for (const map of S.MAP_ORDER) for (const size in SIZES) { if (size === 'compact' && (map === 'island' || map === 'archipelago')) continue; cases.push({ name: map + ' ' + size, dims: SIZES[size], set: { map, fade: true } }) }
for (const size of ['standard', 'large']) cases.push({ name: 'island ' + size + ' no-fade', dims: SIZES[size], set: { map: 'island' } });
cases.push({ name: 'island original 160x112', dims: [160, 112], set: { map: 'island' } });
/* the second land (v0.56), at every size a player can pick */
for (const map of S.MAP_ORDER) for (const size in SIZES) { if (size === 'compact' && (map === 'island' || map === 'archipelago')) continue; cases.push({ name: 'v2 ' + map + ' ' + size, dims: SIZES[size], set: { map, fade: true, genV: 2 } }) }
const print = (c, seed) => {
  const w = new S.World(seed, { ...c.set }, c.dims), h = crypto.createHash('sha1');
  for (const k of ['terr', 'feat', 'res', 'fish', 'shade', 'road', 'deck']) h.update(Buffer.from(w[k].buffer, w[k].byteOffset, w[k].byteLength));
  h.update(Buffer.from(Int32Array.from(w.E, v => Math.round(v * 1e4)).buffer));
  h.update(JSON.stringify([w.cx, w.cy, w.ox, w.oy, w.fishOK, w.neigh, w.animals.map(a => [a.kind, Math.round(a.x), Math.round(a.y)])]));
  return h.digest('hex').slice(0, 16);
};
const now = {}; for (const c of cases) now[c.name] = SEEDS.map(s => print(c, s));
const update = process.argv.includes('--update'), old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : null;
if (update || !old) { fs.writeFileSync(FILE, JSON.stringify(now, null, 1) + '\n'); console.log('land fingerprints written: ' + cases.length + ' cases x ' + SEEDS.length + ' seeds'); process.exit(0) }
let bad = 0, ok = 0;
for (const c of cases) SEEDS.forEach((s, i) => { if (old[c.name] && old[c.name][i] === now[c.name][i]) ok++; else { bad++; console.log('DIFF ' + c.name + ' seed ' + s + ': ' + (old[c.name] ? 'the land changed' : 'no recorded fingerprint')) } });
/* the version switch (#248): no genV means the first land, an explicit 1 is the same, a newer number is refused; the world line carries it only when it is not 1 */
const check = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL ' + m) } };
const base = { name: '', dims: SIZES.standard, set: { map: 'continent', fade: true } };
check(print(base, 7) === print({ ...base, set: { ...base.set, genV: 1 } }, 7), 'genV 1 is the same land as no genV');
let refused = false; try { new S.World(7, { map: 'continent', genV: 99 }, SIZES.standard) } catch (e) { refused = /newer land/.test(e.message) } check(refused, 'an unknown land version is refused');
const w = new S.World(7, { map: 'island' }, SIZES.standard), line = S.worldLine(w);
check(!/terrain/.test(line) && S.parseWorldLine(line).genV === undefined, 'a first-land world line names no terrain version');
w.settings.genV = 2; const l2 = S.worldLine(w), p2 = S.parseWorldLine(l2);
check(p2.genV === 2 && p2.seed === 7 && p2.map === 'island' && p2.size === 'standard', 'the world line carries the version: ' + l2);
/* the second land: every start is playable, a saved world comes back on the same ground, and a village lives on it for a while without faults */
for (const map of S.MAP_ORDER) {
  for (const seed of [11, 2024, 777777, 31]) {
    const q = new S.World(seed, { map, genV: 2, fade: true }, SIZES.standard), { W, H } = S.CFG, T = S.TERR; let grass = 0, rock = 99, water = 99;
    for (let y = Math.max(0, q.cy - 36); y < Math.min(H, q.cy + 37); y++) for (let x = Math.max(0, q.cx - 36); x < Math.min(W, q.cx + 37); x++) { const t = q.terr[y * W + x], d = Math.hypot(x - q.cx, y - q.cy); if (t === T.GRASS && d <= 25) grass++; if (t === T.ROCK && d > 8 && d < rock) rock = d; if (t === T.SHALLOW && d < water) water = d }
    check(grass >= 800 && rock <= 35 && water <= 25 && q.fishOK && q.neigh.length >= 3, `v2 ${map} seed ${seed}: a playable start (grass ${grass}, rock ${rock.toFixed(0)}, water ${water.toFixed(0)}, fishing ${q.fishOK}, neighbours ${q.neigh.length})`);
    check(q.neigh.every(n => q.terr[n.y * W + n.x] === T.GRASS), `v2 ${map} seed ${seed}: neighbours stand on grass`);
  }
  const a = new S.World(2024, { map, genV: 2, fade: true }, SIZES.standard); for (let t = 0; t < S.CFG.TPD * 12; t++) a.step();
  const b = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(a)))), eq = k => Buffer.compare(Buffer.from(a[k]), Buffer.from(b[k])) === 0;
  check(!(a.dbg && a.dbg.total) && a.pop > 0, `v2 ${map}: twelve days without a fault`);
  check(b.settings.genV === 2 && eq('terr') && eq('feat') && a.cx === b.cx && a.hx === b.hx && a.ox === b.ox, `v2 ${map}: a saved world comes back on the same land`);
}
console.log(`land: ${ok} passed, ${bad} failed (${cases.length} cases, ${SEEDS.length} seeds each)`); process.exit(bad ? 1 : 0);
