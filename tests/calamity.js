// v0.58 (#359): tornado and meteor: never early or with the switch off, people shelter, damage and the crater are real and survive a reload
const L = require('./lib.js');
const S = L.loadSim('World,CFG,TERR,startCalamity,calamityDay,calPhase,igniteFire,serializeWorld,deserializeWorld');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const run = (w, n) => { for (let i = 0; i < n; i++) w.step() };
const DPY = S.CFG.DPS * 4;
const load = () => { const w = L.loadCheckpoint(S, 'isl2468_y14'); w.settings.disasters = true; run(w, 200); return w };
{ // timing
  const w = load(); delete w.cal; const day = w.day;
  let first = 0, n = 0, last = 0, gaps = [];
  for (let d = 0; d < DPY * 200; d++) { w.tick = d * S.CFG.TPD; S.calamityDay(w); if (w.cal && w.cal.cur) { if (!first) first = w.day; if (last) gaps.push(w.day - last); last = w.day; n++; w.cal.cur = null } }
  ok(first >= 3 * DPY, 'none in the first three years: day ' + first); ok(n >= 8 && n <= 16, 'about one in 15-20 years: ' + n + ' in 200'); ok(Math.min(...gaps) >= 8 * DPY, 'never close together: ' + Math.min(...gaps));
  w.settings.disasters = false; w.cal = undefined; let off = 0; for (let d = 0; d < DPY * 100; d++) { w.tick = d * S.CFG.TPD; S.calamityDay(w); if (w.cal && w.cal.cur) off++ } ok(!off, 'none with Disasters off');
}
for (const kind of ['tornado', 'meteor']) {
  const w = load(), pop = w.pop, nb = w.buildings.size, said = []; const emit = w.emit.bind(w); w.emit = (t, x, d) => { said.push([x, d || {}]); return emit(t, x, d) };
  const terr0 = w.terr.slice();
  let aim = {};       // the meteor is aimed at green ground near the village, so there is earth to lose
  if (kind === 'meteor') { const W = S.CFG.W; for (let r = 4; r < 30 && aim.x == null; r++) for (let a = 0; a < 6.28; a += 0.3) { const x = Math.round(w.cx + Math.cos(a) * r), y = Math.round(w.cy + Math.sin(a) * r); if (w.terr[y * W + x] === S.TERR.GRASS && w.terr[(y - 3) * W + x] === S.TERR.GRASS && w.terr[(y + 3) * W + x] === S.TERR.GRASS) { aim = { x: x + 0.5, y: y + 0.5 }; break } } }
  ok(S.startCalamity(w, kind, aim), kind + ' starts'); ok(!S.startCalamity(w, kind), 'only one at a time');
  const c = w.cal.cur; run(w, c.t1 - w.tick);
  const out = w.vills.filter(v => !v.sleeping && !(v.cur && v.cur.shelter)).length;
  ok(out <= w.vills.length * 0.15, `${kind}: nearly everyone has taken shelter (${out} of ${w.vills.length} still out)`);
  run(w, c.t3 - w.tick + 1);
  ok(!w.cal.cur, kind + ' ends'); ok(said.some(([, d]) => d.start && d.kind === kind), kind + ' is announced'); ok(said.some(([, d]) => d.kind === 'disasterend' && d.of === kind), kind + ' ends with what it cost');
  const t = c.tally; ok(t.homes + t.stores + t.other + t.roofs + t.fields + t.trees > 0, kind + ' does damage'); ok(w.pop > pop * 0.9, kind + ' does not wipe out a big town');
  if (kind === 'meteor') { let low = 0; for (let i = 0; i < terr0.length; i++) if (w.terr[i] !== terr0[i]) low++; ok(low > 15, 'the ground is changed: ' + low + ' tiles'); ok(w.cal.marks.some(m => m.k === 'crater') || c.wet, 'a crater is left') }
  const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w))));
  let diff = 0; for (let i = 0; i < w.terr.length; i++) if (w.terr[i] !== w2.terr[i]) diff++;
  ok(diff === 0, kind + ': the land is the same after a reload (' + diff + ' tiles differ)'); ok(w2.cal && w2.cal.marks.length === w.cal.marks.length && w2.cal.next === w.cal.next, 'the marks and the calendar are saved');
  if (kind === 'tornado') { ok(w.cal.wrecks.length >= 5, 'fallen buildings leave wreckage: ' + w.cal.wrecks.length); ok(w2.cal.wrecks.every(e => w2.bpAt.has(e.y * S.CFG.W + e.x)), 'the ground under it stays taken after a reload') }
  run(w, 3600); run(w2, 3600);
  ok(!w.cal.wrecks.length && !w2.cal.wrecks.length, kind + ': the wreckage is cleared within three days'); ok(!w.cal.marks.some(m => m.k === 'torn'), kind + ': torn roofs are mended');
  ok(!Object.keys(w.dbg.faults || {}).length && !Object.keys(w2.dbg.faults || {}).length, kind + ': no faults afterwards ' + JSON.stringify([w.dbg.faults, w2.dbg.faults]));
}
{ // by the coast the sea fills the hole, and the village keeps it as a marina
  const w = L.loadCheckpoint(S, 'a12h0_y24'), n = w.of('dock').length; S.startCalamity(w, 'meteor', { x: 132.5, y: 116.5 }); run(w, 12000);
  const m = w.cal.marks.find(e => e.k === 'crater'); ok(m && m.wet && m.plan === 'marina' && w.of('dock').length > n, 'a flooded crater becomes a marina');
}
{ // a burning house is fought with buckets
  const w = L.loadCheckpoint(S, 'a12h0_y24'), hs = w.houses().sort((p, q) => Math.hypot(p.x - w.cx, p.y - w.cy) - Math.hypot(q.x - w.cx, q.y - w.cy)).slice(0, 6); for (const b of hs) S.igniteFire(w, b, 'test'); let buckets = 0; for (let i = 0; i < 700; i++) { w.step(); if (w.vills.some(v => v.cur && v.cur.splash)) buckets++ } ok(buckets > 0, 'people throw water on a fire');
}
console.log(fail ? fail + ' failures' : 'calamity passed'); process.exit(fail ? 1 : 0);
