// v0.58 (#359, #262): earthquake and flood, disasters started by hand, the concern, the orders, the sum at the end, mourning and help
const L = require('./lib.js');
const S = L.loadSim('CFG,TERR,startCalamity,launchCalamity,calPhase,fldLevel,fldWet,calConcern,calOrder,respond,igniteFire,burningOf,serializeWorld,deserializeWorld,calSum,calAfterDay');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } }, day = S.CFG.TPD;
const run = (w, n, f) => { for (let i = 0; i < n; i++) { w.step(); if (f && f(i)) return i } return n }, clean = w => !Object.keys(w.dbg.faults || {}).length;
const load = (n = 'a12h0_y24') => { const w = L.loadCheckpoint(S, n); w.settings.disasters = false; run(w, 200); w.said = []; const e = w.emit.bind(w); w.emit = (t, x, d) => { w.said.push([x, d || {}]); return e(t, x, d) }; return w }, heard = (w, k) => w.said.some(([, d]) => d.kind === k);
{ // an earthquake: no warning, buildings fall, somebody is dug out, it moves once more, and the sum is told
  const w = load(); while (!w.isNight()) w.step(); run(w, 200); ok(S.launchCalamity(w, 'quake', w.cx, w.cy, 'large').ok, 'can be started with Disasters off'); ok(!S.launchCalamity(w, 'meteor', w.cx, w.cy, 'small').ok, 'only one at a time');
  ok(S.calPhase(w) === null || S.calPhase(w) === 'warn' || S.calPhase(w) === 'strike', 'strikes at once'); const c = w.cal.cur; run(w, 30); ok(w.concerns.list.some(x => x.key === 'disaster' && x.fix.includes('d_search')), 'the concern is raised at once, with the order that fits');
  let T = 0; run(w, c.t2 - w.tick + 5, () => { T = Math.max(T, w.vills.filter(v => v.trap).length) }); const t = c.tally; ok(t.homes >= 4, 'homes fall: ' + t.homes); ok(T >= 3, 'people asleep are trapped: ' + T); ok(w.cal.marks.some(m => m.k === 'crack'), 'the ground is cracked');
  const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(w2.cal.last && w2.cal.last.t.homes === t.homes && w2.vills.filter(v => v.trap).length === w.vills.filter(v => v.trap).length, 'saved in the middle of it');
  run(w, day * 4); run(w2, day * 4); ok(heard(w, 'aftershock'), 'an aftershock follows'); ok(heard(w, 'disastersum'), 'the losses are counted'); ok(!w.vills.some(v => v.trap) && !w2.vills.some(v => v.trap), 'nobody is left under the ruins'); ok(!w.concerns.list.some(x => x.key === 'disaster'), 'and the concern closes'); run(w, day * 3); ok(!w.concerns.log.some(e => e.k === 'disaster'), 'a disaster started by hand is not scored'); ok(clean(w) && clean(w2), 'no faults ' + JSON.stringify([w.dbg.faults, w2.dbg.faults]));
}
{ // a flood: climbs, stands and goes; the land is the same afterwards
  const w = load(), terr = w.terr.slice(); ok(S.launchCalamity(w, 'flood', w.cx, w.cy + 4, 'large').ok, 'a flood by the water'); const c = w.cal.cur; ok(c.low.length > 60, 'low ground: ' + c.low.length); ok(c.low.every(([i]) => w.terr[i] > S.TERR.SHALLOW && w.terr[i] !== S.TERR.ROCK), 'only over land, never over rock');
  ok(S.fldLevel(w, c, c.t1 - 1) === 0 && S.fldLevel(w, c, c.t2) === 1 && S.fldLevel(w, c, c.t3) < 0.001, 'it rises and falls'); run(w, c.t2 - w.tick + 3); ok(S.fldWet(w, c.low[0][0]) && c.tally.spoiled > 0, 'it reaches the stores'); const wet = w.vills.filter(v => !v.boat && !v.hurt && !v.trap && S.fldWet(w, (v.y | 0) * S.CFG.W + (v.x | 0))).length; ok(wet < w.vills.length * 0.12, 'people have left the low ground: ' + wet);
  run(w, c.t3 - w.tick + 45); if (w.vills.some(v => v.trap)) run(w, day); ok(!w.cal.cur && heard(w, 'disastersum'), 'it ends'); let n = 0; for (let i = 0; i < terr.length; i++) if (terr[i] !== w.terr[i]) n++; ok(n < 12, 'the land comes back as it was: ' + n + ' tiles differ'); ok(clean(w), 'no faults ' + JSON.stringify(w.dbg.faults));
  const h = load(); ok(!S.launchCalamity(h, 'flood', 5000, 5000, 'small').ok, 'not where there is no water');
}
{ // orders make a difference: everyone to the fire
  const go = order => { const w = load(); const r = S.launchCalamity(w, 'fire', w.cx + 8, w.cy + 2, 'large'); ok(r.ok, 'a fire'); run(w, 21); ok(w.concerns.list.some(c => c.key === 'disaster' && /[Ff]ire/.test(c.title)), 'a fire is a concern'); if (order) { ok(S.respond(w, 'd_fire', 'disaster'), 'ordered'); ok(S.calOrder(w, 'd_fire'), 'in force') } let m = 0; run(w, 260, () => { m = Math.max(m, w.vills.filter(v => v.fireB).length) }); return m };
  const a = go(false), b = go(true); ok(b > a, `more people come when they are called (${a}, then ${b})`);
}
{ // mourning, and help from a friend
  const w = load(); const f = w.neigh.find(n => n.kind !== 'raiders') || w.neigh[0]; f.kind = f.kind === 'raiders' ? 'farmers' : f.kind; f.met = true; f.rel = 80; w.stock.food = 50; w.stock.wood = 50; if (!w.cal) { S.startCalamity(w, 'quake', { x: w.cx, y: w.cy, s: 0 }); run(w, 5) } w.cal.last = { k: 'tornado', s: 0.9, x: w.cx, y: w.cy, day: w.day, dug: 2, t: { dead: 5, homes: 6, stores: 1, other: 0 } }; w.cal.cur = null; run(w, 40); run(w, day * 3);
  ok(heard(w, 'mourning'), 'a day of mourning'); ok(heard(w, 'aid'), 'a friend sends help'); ok(w.said.some(([x]) => /2 were pulled out alive, 6 homes lost, 1 storehouse lost/.test(x)), 'the sum in words'); ok(clean(w), 'no faults ' + JSON.stringify(w.dbg.faults));
}
if (fail) { console.log(fail + ' failed'); process.exit(1) } console.log('quakeflood passed');
