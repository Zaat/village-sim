// v0.58 (#426): people who are trapped, badly hurt or dead are real and are dealt with: dug out, carried to a bed, buried; wolves may take a body; a reload changes nothing
const L = require('./lib.js');
const S = L.loadSim('CFG,TERR,FEAT,startCalamity,casTrap,casHurt,casOf,casDown,casPrey,casGrave,serializeWorld,deserializeWorld');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const run = (w, n, f) => { for (let i = 0; i < n; i++) { w.step(); if (f && f(i)) return i } return n }, day = S.CFG.TPD, clean = w => !Object.keys(w.dbg.faults || {}).length;
const copy = w => S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w))));
{ // a big tornado: some are pulled out alive, everybody is settled within days
  const w = L.loadCheckpoint(S, 'a12h0_y24'), T = new Set(), H = new Set(), said = []; const emit = w.emit.bind(w); w.emit = (t, x, d) => { said.push([x, d || {}]); return emit(t, x, d) };
  S.startCalamity(w, 'tornado', { x: 120, y: 101, s: 0.9 }); run(w, w.cal.cur.t3 - w.tick + 20, () => { for (const v of w.vills) { if (v.trap) T.add(v.id); if (v.hurt) H.add(v.id) } });
  ok(T.size >= 4, 'people are trapped when a street falls: ' + T.size); ok(said.some(([x]) => /trapped under the wreckage/.test(x)), 'the report says so');
  const w2 = copy(w); ok(w2.vills.filter(v => v.trap).length === w.vills.filter(v => v.trap).length && w2.vills.filter(v => v.hurt).length === w.vills.filter(v => v.hurt).length, 'trapped and hurt people are saved'); ok(w2.cas.bodies.length === w.cas.bodies.length, 'the dead are saved');
  for (const x of [w, w2]) { run(x, day * 6); ok(!x.vills.some(v => v.trap), 'nobody is still trapped after six days'); ok(x.cas.saved >= 2, 'some are pulled out alive: ' + x.cas.saved); ok(!x.cas.bodies.some(b => x.tick - b.t > day * 5), 'the dead are fetched'); ok(x.cas.graves.length >= 1 && x.cas.yards.length >= 1, 'and have graves'); ok(clean(x), 'no faults ' + JSON.stringify(x.dbg.faults)) }
  ok(said.some(([, d]) => d.kind === 'rescued'), 'a rescue is announced'); const y = w.cas.yards[0]; ok(w.bpAt.get(y.y * S.CFG.W + y.x) === y, 'the graveyard keeps its ground');
}
{ // badly hurt by a wolf: carried to a bed, and back on their feet
  const w = L.loadCheckpoint(S, 'a12h0_y24'); run(w, 300); const v = w.vills.find(v => v.isAdult() && !v.boat && !v.sleeping && v.stage() === 'adult'); v.health = 15; S.casHurt(w, v, 'wolf'); v.hurt.bad = 0.9; let carried = 0, bed = 0;
  run(w, day * 9, () => { if (v.hurt && v.hurt.by) carried++; if (v.hurt && v.hurt.bed) bed++; return !v.hurt });
  ok(carried > 5 && bed > 200, `carried and laid in bed (${carried}, ${bed})`); ok(v.alive && !v.hurt && v.health >= 60, 'recovers'); ok(clean(w), 'no faults ' + JSON.stringify(w.dbg.faults));
  const u = w.vills.find(o => o.isAdult() && o !== v && !o.boat); u.health = 12; S.casHurt(w, u, 'bear'); u.hurt.bad = 0; run(w, 900, () => u.hurt && u.hurt.bed); u.health = 0.001; run(w, 3, () => !u.alive); ok(!u.alive && w.causes['died of wounds from a bear attack'] === 1, 'somebody who does not recover dies of their wounds, and the cause is told');       // (left alone, a healer in the village often saves them)
}
{ // a body far outside at night: a wolf that finds it takes it, and an empty grave is marked
  const w = L.loadCheckpoint(S, 'lake765_y7'), v = w.vills.find(v => v.isAdult() && !v.boat); run(w, day, () => w.isNight()); const W = S.CFG.W; let at = null; for (let y = 8; y < S.CFG.H - 8 && !at; y++) for (let x = 8; x < W - 8; x++) if (w.walkable(y * W + x) && !w.bldAdj[y * W + x] && Math.hypot(x - w.cx, y - w.cy) > 40) { at = { x: x + 0.5, y: y + 0.5 }; break }
  v.x = at.x; v.y = at.y; w.kill(v, 'froze to death'); const b = w.cas.bodies.find(b => b.id === v.id); ok(!!b, 'the body lies where they fell'); if (b) { b.t -= 600; ok(S.casPrey(w, { x: b.x + 3, y: b.y }) === b, 'a wolf can find it'); ok(S.casPrey(w, { x: b.x + 40, y: b.y }) == null, 'but not from far away'); b.alive = false; w.step(); ok(!w.cas.bodies.includes(b), 'taken'); ok(w.cas.graves.some(g => g.id === v.id && g.q), 'an empty grave is marked') }
}
{ // the graveyard never grows past three plots, and children are never shown
  const w = L.loadCheckpoint(S, 'a12h0_y24'); const c = w.vills.find(v => v.isChild()); if (c) { w.kill(c, 'succumbed to the fever'); ok(!w.cas || !w.cas.bodies.some(b => b.id === c.id), 'no child is shown lying dead') }
  const C = S.casOf(w); for (let i = 0; i < 200; i++) S.casGrave(w, { id: 9000 + i, n: 'T ' + i, k: 'age', age: 70 }, true);
  ok(C.yards.length === 3, 'three plots at most: ' + C.yards.length); const slots = new Set(C.graves.map(g => g.y + ':' + g.s)); ok(slots.size === C.graves.length && C.graves.length === C.yards.reduce((a, y) => a + y.w * y.h * 2, 0), `one grave to a place (${slots.size}, ${C.graves.length})`); ok(C.graves[C.graves.length - 1].id === 9199, 'the oldest make room for the newest');
}
if (fail) { console.log(fail + ' failed'); process.exit(1) } console.log('casualties passed');
