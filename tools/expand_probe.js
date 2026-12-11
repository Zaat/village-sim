#!/usr/bin/env node
// tools/expand_probe.js - v0.49: how a world spreads over its land. Runs a fresh world (or a checkpoint) and prints one line every few years:
// people, beds, homes, hamlets/settlements, outposts, days with no room, free reachable home sites near and far, and where homes stand.
//   node tools/expand_probe.js SEED MAP SIZE YEARS [--opts='{"hardship":0}'] [--every=4] [--save=NAME@YEAR,NAME@YEAR]
//   node tools/expand_probe.js --from=CHECKPOINT YEARS [--every=4]
// SIZE: compact | standard | large. Checkpoints go to tests/checkpoints/NAME.json.gz.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const args = process.argv.slice(2), flag = k => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : null }, pos = args.filter(a => !a.startsWith('--'));
const S = require('../tests/lib').loadSim('World,CFG,serializeWorld,deserializeWorld,placeFunnel,cityState,isleHam,regionAt,homeRegion');
const DIMS = { compact: [200, 140], standard: [260, 180], large: [340, 236] }, every = +(flag('every') || 4), saves = (flag('save') || '').split(',').filter(Boolean).map(s => { const [n, y] = s.split('@'); return { n, y: +y } });
let w, years;
if (flag('from')) { const d = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.resolve(__dirname, '..', 'tests', 'checkpoints', flag('from') + '.json.gz')))); w = S.deserializeWorld(d); years = +pos[0] }
else { const [seed, map, size, yrs] = pos; years = +yrs; w = new S.World(+seed, { map, ...(flag('opts') ? JSON.parse(flag('opts')) : {}) }, DIMS[size] || DIMS.standard) }
const DPY = S.CFG.DPS * 4, endDay = w.day + years * DPY, t0 = Date.now(); let noRoomDays = 0, lastNR = null;
function line() {
  const homes = w.houses ? w.houses() : [], C = w.city || {}, ham = (C.hamlets || []).length, out = w.out ? w.out.list.filter(o => o.state !== 'gone').length : 0;
  let far = 0; for (const b of homes) far = Math.max(far, Math.round(Math.hypot(b.x - w.cx, b.y - w.cy)));
  const fc = S.placeFunnel(w, 'house', false), fw = S.placeFunnel(w, 'house', true), reg = (C.hamlets || []).filter(h => S.isleHam(w, h)).length, isl = w.vills.filter(v => { const r = S.regionAt(w, v.x, v.y); return r > 0 && r !== S.homeRegion(w) }).length;
  console.log(`y${String(w.year).padStart(3)} pop ${String(w.pop).padStart(5)} beds ${String(w.beds()).padStart(5)} homes ${String(homes.length).padStart(4)} far ${String(far).padStart(3)} hamlets ${ham} isles ${reg} (${isl} people) outposts ${out} noRoomDays ${noRoomDays} free close ${fc.reach} wide ${fw.reach} food ${Math.round(w.stock.food)} wood ${Math.round(w.stock.wood)} stone ${Math.round(w.stock.stone)}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
line();
while (w.day < endDay) {
  const d0 = w.day; while (w.day === d0) w.step();
  if (w.noRoom === d0 || w.noRoom === w.day) { if (lastNR !== w.noRoom) { noRoomDays++; lastNR = w.noRoom } }
  if ((w.day - 1) % (DPY * every) === 0) line();
  for (const s of saves) if (!s.done && w.year >= s.y) { s.done = true; const d = S.serializeWorld(w); d.meta = { name: s.n, seed: w.seed, days: w.day, pop: w.pop, probe: 'expand' }; const out = path.resolve(__dirname, '..', 'tests', 'checkpoints', s.n + '.json.gz'); fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(d), { level: 9 })); console.log('  saved', s.n, 'pop', w.pop) }
}
line();
