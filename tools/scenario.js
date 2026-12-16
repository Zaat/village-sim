#!/usr/bin/env node
/* tools/scenario.js - make a test world by changing a checkpoint, in seconds, instead of playing for years to reach the situation (v0.47).
     node tools/scenario.js BASE OUT [options]
   BASE   a checkpoint name (tests/checkpoints/NAME.json.gz) or a path to a save (.json or .json.gz)
   OUT    a name (written to tests/checkpoints/NAME.json.gz), a path, or - to write nothing (use with --run)
   options (any number, applied in this order)
     --preset=famine|cold|plague|raid|collapse     a ready-made cause (see below)
     --stock=food:0,wood:50,stone:900              set stocks
     --tech=+medicine,-masonry                     mark techs known (+) or unknown (-); no research cost is charged
     --remove=farm,farm:50%,house:10               remove buildings of a type: all, a percentage, or a count (from the end)
     --season=0|1|2|3                              spring, summer, autumn, winter: moves the clock FORWARD to the start of that season (this year or next)
     --pop=N                                       cut the population down to N (silently: no deaths are recorded; it cannot add people)
     --setting=raids:1,disasters:0                 change world settings
     --run=DAYS                                    then run DAYS days and print a line every 8 days (what-if runner)
   presets: famine = no stored food, all fields removed. cold = no firewood, winter. plague = a plague starts now.
            raid = raids on, a hostile met raider neighbour, soldiers stood down. collapse = four people left.
   Moving the clock changes nothing else: events scheduled by day catch up. A scenario is a test fixture, not a faithful history.
   Examples:  node tools/scenario.js late_y105 famine105 --preset=famine
              node tools/scenario.js def12_y6 - --stock=food:30 --run=40 */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const ROOT = path.resolve(__dirname, '..'), lib = require('../tests/lib');
const args = process.argv.slice(2), pos = args.filter(a => !a.startsWith('--')), opt = args.filter(a => a.startsWith('--')).map(a => { const i = a.indexOf('='); return i < 0 ? [a.slice(2), '1'] : [a.slice(2, i), a.slice(i + 1)] });
if (pos.length < 2) { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 22).join('\n').replace(/^\/\* |\*\/$/g, '')); process.exit(1) }
const [base, out] = pos;
const S = lib.loadSim('World,CFG,deserializeWorld,serializeWorld,startPlague,TERR');
let raw; const bp = fs.existsSync(base) ? base : path.join(ROOT, 'tests', 'checkpoints', base + '.json.gz');
if (!fs.existsSync(bp)) { console.error('no such checkpoint or file: ' + base); process.exit(1) }
raw = fs.readFileSync(bp); if (raw[0] === 0x1f && raw[1] === 0x8b) raw = zlib.gunzipSync(raw);
const w = S.deserializeWorld(JSON.parse(raw.toString('utf8'))), CFG = S.CFG, notes = [];
const kv = s => s.split(',').filter(Boolean).map(p => { const i = p.indexOf(':'); return [p.slice(0, i < 0 ? p.length : i), i < 0 ? '1' : p.slice(i + 1)] });
const TY = CFG.TPD * CFG.DPS, YR = TY * 4;       // a season is CFG.DPS days (8), a year is four seasons (32 days)
function removeType(spec) {
  const [t, n] = spec.split(':'), list = w.of(t); if (!list.length) { notes.push(`no ${t} to remove`); return }
  const k = n === undefined ? list.length : /%$/.test(n) ? Math.round(list.length * parseFloat(n) / 100) : Math.min(list.length, +n);
  for (const b of list.slice(list.length - k)) w.removeBuilding(b, 'ruin'); notes.push(`removed ${k} ${t}`);
}
function setSeason(s) { const base = Math.floor(w.tick / YR) * YR + s * TY; w.tick = s === w.season ? w.tick : (s < w.season ? base + YR : base); notes.push(`clock moved to ${['spring', 'summer', 'autumn', 'winter'][s]} (day ${w.day})`) }
function cutPop(n) {
  let drop = w.pop - n; if (drop <= 0) { notes.push(`population already ${w.pop}`); return }
  if (w.crowd && w.crowd.n) { const c = Math.min(w.crowd.n, drop); w.crowd.n -= c; drop -= c }
  while (drop > 0 && w.vills.length) { const v = w.vills[w.vills.length - 1]; v.alive = false; try { v.endJob() } catch (e) { } w.vills.pop(); for (const h of w.houses()) { const k = h.occ.indexOf(v.id); if (k >= 0) h.occ.splice(k, 1) } for (const o of w.vills) if (o.partner === v.id) o.partner = null; drop-- }
  notes.push(`population cut to ${w.pop}`);
}
function apply(key, val) {
  if (key === 'preset') {
    if (val === 'famine') { w.stock.food = 0; removeType('farm'); notes.push('food 0') }
    else if (val === 'cold') { w.stock.wood = 0; setSeason(3); notes.push('firewood 0') }
    else if (val === 'plague') { const C = w.cul || (w.cul = {}); try { S.startPlague(w, C, () => w.r()) } catch (e) { notes.push('plague failed: ' + e.message) } }
    else if (val === 'raid') {
      w.settings.raids = true; let n = (w.neigh || []).find(x => x.kind === 'raiders');
      if (!n) { notes.push('no raider neighbour in this world: raid preset needs one'); return }
      n.met = true; n.found = true; n.rel = -60; n.grudge = 0.5; n.tribute = 0; n.strength = Math.max(n.strength || 0, 40);
      if (w.war) { w.war.rolls = {}; w.war.away = [] } notes.push(`${n.name} is hostile, soldiers stood down`)
    }
    else if (val === 'collapse') cutPop(4);
    else notes.push('unknown preset ' + val);
  }
  else if (key === 'stock') for (const [k, v] of kv(val)) { if (!(k in w.stock)) notes.push('no such stock ' + k); else w.stock[k] = +v }
  else if (key === 'tech') for (const t of val.split(',').filter(Boolean)) { const on = t[0] !== '-', id = t.replace(/^[+-]/, ''); if (on) w.tech.known[id] = true; else delete w.tech.known[id]; notes.push((on ? 'knows ' : 'forgets ') + id) }
  else if (key === 'remove') for (const s of val.split(',').filter(Boolean)) removeType(s);
  else if (key === 'season') setSeason(+val & 3);
  else if (key === 'pop') cutPop(+val);
  else if (key === 'setting') for (const [k, v] of kv(val)) { w.settings[k] = /^-?\d+(\.\d+)?$/.test(v) ? +v : v; notes.push(`setting ${k}=${v}`) }
  else if (key !== 'run') notes.push('unknown option --' + key);
}
for (const [k, v] of opt) apply(k, v);
const line = () => `day ${w.day} (y${w.year} ${['spring', 'summer', 'autumn', 'winter'][w.season]}) pop ${w.pop} food ${Math.floor(w.stock.food)} wood ${Math.floor(w.stock.wood)} stone ${Math.floor(w.stock.stone)} beds ${w.beds()}${w.over ? ' OVER:' + w.over.kind : ''}`;
console.log('scenario from ' + path.basename(bp) + ': ' + (notes.join('; ') || 'no changes')); console.log(line());
const run = opt.find(o => o[0] === 'run');
if (run) { const days = +run[1]; for (let d = 1; d <= days; d++) { for (let t = 0; t < CFG.TPD; t++) w.step(); if (d % 8 === 0 || d === days || w.over) { console.log(line() + (w.concerns && w.concerns.list.length ? ' | ' + w.concerns.list.slice().sort((a, b) => b.sev - a.sev).slice(0, 2).map(c => c.title || c.key).join('; ') : '')); if (w.over) break } } }
if (out !== '-') {
  const d = S.serializeWorld(w); d.meta = { name: path.basename(out).replace(/\.json(\.gz)?$/, ''), scenario: { base: path.basename(bp), options: opt.map(o => o.join('=')) }, pop: w.pop, days: w.day };
  const dest = /[\\/]/.test(out) ? out : path.join(ROOT, 'tests', 'checkpoints', out.replace(/\.json\.gz$/, '') + '.json.gz');
  fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, zlib.gzipSync(JSON.stringify(d), { level: 9 })); console.log('wrote ' + dest + ' (' + (fs.statSync(dest).size / 1024).toFixed(0) + ' KB)');
}
