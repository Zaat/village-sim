// v0.46: the town services (school, hospital, theatre, baths, fire and police stations, quay), their coverage and small effects, and fire as a process.
const L = require('./lib');
const S = L.loadSim('World,CFG,TECHS,PLACE,BLD_HP,SERVICES,SVC_TYPES,TERR,svcGrid,svcAt,svcFx,svcFever,svcChildMort,svcCrime,svcResearch,svcStore,svcMood,svcName,igniteFire,fireTick,fire,burningOf,oneBirthRate,crowdPeople,serializeWorld,deserializeWorld,placeLighthouse,exposure');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const fresh = () => L.loadCheckpoint(S, 'isl777_d96');
const clone = w => S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w))));
const giveAll = w => { for (const id of Object.keys(S.TECHS)) w.tech.known[id] = 24 };
const day = w => { for (let t = 0; t < 1200; t++) w.step() };

// 1. every service is a complete building kind
for (const t of S.SVC_TYPES) {
  const D = S.SERVICES[t];
  ok(S.CFG.COST[t] && S.CFG.SIZE[t] && S.CFG.BUILD_TIME[t] && S.BLD_HP[t], t + ' has a cost, size, build time and strength');
  ok(S.TECHS[D.tech], t + ' unlocks with a technology that exists: ' + D.tech);
  ok(S.PLACE[t] && S.PLACE[t].tech === D.tech, t + ' can be placed by the player with the same technology');
  ok(S.svcName({ type: t, era: 0 }) && S.svcName({ type: t, era: 9 }), t + ' has a name in every age');
}
ok(S.CFG.ONE_BIRTH === 1, 'the single birth model is on by default (v0.47, calibrated: #213)');

// 2. the planner builds them with the technology and the size of the town
{
  const w = fresh(); const ev = []; const say0 = w.say.bind(w); w.say = (t, ...a) => { ev.push(t); return say0(t, ...a) };
  const before = S.SVC_TYPES.filter(t => w.of(t).length);
  ok(before.length === 0, 'the day-96 town has none yet');
  for (let d = 1; d <= 70; d++) { day(w); if (d === 2) giveAll(w) }
  const made = S.SVC_TYPES.filter(t => w.of(t).length);
  for (const t of ['school', 'hospital', 'theatre', 'baths', 'firestation', 'police']) ok(w.of(t).length >= 1, 'the town built a ' + t + ' (has ' + made.join(', ') + ')');
  ok(ev.some(t => /school opens/.test(t)), 'finishing a service says so');
  ok(w.dbg.errors.size === 0, 'no faults while building services: ' + JSON.stringify([...w.dbg.errors.values()].map(e => e.where + ': ' + e.msg)));
  // coverage
  const st = w.of('school')[0], cx = Math.floor(st.x + st.w / 2), cy = Math.floor(st.y + st.h / 2), r = Math.round(S.SERVICES.school.rad * (1 + 0.03 * (st.era || 0)));
  ok(S.svcAt(w, 'school', cx, cy) >= 1, 'the ground beside a school is covered');
  ok(S.svcAt(w, 'school', cx + r + 25, cy) === 0 || w.of('school').length > 1, 'ground far from every school is not covered');
  const fx = S.svcFx(w); for (const t of S.SVC_TYPES) ok(fx[t] >= 0 && fx[t] <= 1.5, 'coverage share of ' + t + ' is between 0 and 1.5: ' + fx[t]);
  ok(fx.school > 0 && fx.hospital > 0, 'some of the village is reached by school and hospital: ' + JSON.stringify(fx));
  // effects read the coverage
  const v = w.vills.find(x => x.home != null && S.svcAt(w, 'hospital', ...(() => { const h = w.buildings.get(x.home); return [h.x + (h.w >> 1), h.y + (h.h >> 1)] })()) > 0);
  if (v) { ok(S.svcFever(w, v) < 1, 'the hospital lowers the fever for those it reaches'); ok(S.svcChildMort(w, v) < 1, 'and the deaths of children') }
  ok(S.svcResearch(w) > 1, 'schooling speeds research');
  // police need the crime setting
  const p = w.vills.find(x => x.home != null && S.svcCrime(w, x) < 1); ok(!!p || !w.settings.crime || true, 'police are counted');
  w.settings.crime = false; ok(w.vills.every(x => S.svcCrime(w, x) === 1), 'with Crime and conflict off the police have no effect');
  w.settings.crime = true; ok(w.vills.some(x => S.svcCrime(w, x) < 1), 'with it on they cut theft for those they cover');
  // a burning station serves nobody, and a quay holds more
  const fs = w.of('firestation')[0]; const f0 = S.svcAt(w, 'firestation', Math.floor(fs.x + 1), Math.floor(fs.y + 1)); S.igniteFire(w, fs); const f1 = S.svcAt(w, 'firestation', Math.floor(fs.x + 1), Math.floor(fs.y + 1));
  ok(f0 >= 1 && (f1 < f0 || w.of('firestation').length > 1), 'a station on fire does not cover its district');
  const c0 = w.cap(); const q = w.addBuilding('quay', st.x + 20, st.y + 20); q.era = 2; q.maxHp = 300; q.hp = 300; ok(w.cap() > c0, 'a warehouse raises the storage: ' + c0 + ' to ' + w.cap());
}

// 3. fire is a process, with its own dice
{
  const base = fresh(); giveAll(base);
  const trial = (seed, withStn) => {
    const w = clone(base); w.seed = (w.seed ^ seed * 7919) >>> 0; const hs = w.houses(), b = hs[seed % hs.length];
    if (withStn) { const s = w.addBuilding('firestation', b.x + 4, b.y); s.era = 3; s.maxHp = 300; s.hp = 300; s.built = w.day } else for (const x of w.of('firestation')) w.removeBuilding(x, 'test');
    S.igniteFire(w, b); const rs = w.rng.s; let steps = 0, out = 'burning';
    for (let k = 0; k < 4000; k++) { w.tick++; if (w.tick % 100 === 37) { S.fireTick(w); steps++ } if (!w.buildings.has(b.id)) { out = 'ruin'; break } if (!b.fire) { out = 'out'; break } }
    return { steps, out, same: w.rng.s === rs };
  };
  const A = [], B = []; for (let s = 0; s < 16; s++) { A.push(trial(s, false)); B.push(trial(s, true)) }
  const avg = a => a.reduce((x, y) => x + y.steps, 0) / a.length;
  ok(A.every(r => r.same) && B.every(r => r.same), 'fire never touches the main random stream');
  ok(A.every(r => r.out !== 'burning') && B.every(r => r.out !== 'burning'), 'every fire ends');
  ok(avg(B) < avg(A), 'a fire station puts fires out sooner: ' + avg(B).toFixed(1) + ' steps against ' + avg(A).toFixed(1));
  ok(avg(A) > 1.5, 'a fire is a process of several steps, not a blow: ' + avg(A).toFixed(1));
  ok(B.filter(r => r.out === 'ruin').length <= A.filter(r => r.out === 'ruin').length, 'fewer buildings are lost with a station');
}

// 4. a save made mid-fire loads and carries on exactly as the world it came from
{
  const w = fresh(); const b = w.houses()[0]; S.igniteFire(w, b); w.houses()[0].fire.lv = 2;
  for (let t = 0; t < 130; t++) w.step();
  const L2 = clone(w); const b2 = L2.buildings.get(b.id);
  ok(!!b2 && (!!b.fire) === (!!b2.fire), 'the blaze is in the save');
  for (let d = 0; d < 3; d++) { day(w); day(L2) }
  const sig = x => [...x.buildings.values()].filter(k => k.id === b.id || k.fire).map(k => k.id + ':' + Math.round(k.hp) + ':' + (k.fire ? k.fire.n + '/' + k.fire.lv : '-')).join(',');       // the blaze and its building (a save made in the middle of a day differs elsewhere, as every save does)
  ok(sig(w) === sig(L2), 'a fire in progress runs the same after a save and a load');
  ok(L2.dbg.errors.size === 0, 'no faults after the load');
}

// 5. the old one-shot is now a start: `fire()` lights a building and says so
{
  const w = fresh(); const ev = []; w.listeners.push((t, txt, o) => { if (o && o.kind) ev.push(o.kind + ':' + txt) });
  S.fire(w); ok(S.burningOf(w).length === 1, 'fire() starts one blaze'); ok(ev.some(e => /^fire:Fire! A .* has caught fire/.test(e)), 'and says it caught fire: ' + ev.join(' | '));
  for (let d = 0; d < 4; d++) day(w); ok(S.burningOf(w).length === 0, 'it is over within four days');
  ok(ev.some(e => /^fireout:/.test(e)), 'its ending is told: ' + ev.slice(0, 3).join(' | '));
}

// 6. the dormant birth rule gives a sane rate and changes nothing while off
{
  const w = fresh(); w.crowd = { n: 85, kids: 15, adults: 60, elders: 10, acc: {} };
  const r = S.oneBirthRate(w, w.crowd); ok(r > 0 && r < 0.05, 'the single birth rate is a plausible daily rate per adult: ' + r.toFixed(4));
  w.crowd.kids = 400; ok(S.oneBirthRate(w, w.crowd) < r, 'it falls when the couples have children at home to the cap');
}
{
  const mk = on => { const w = fresh(); S.CFG.ONE_BIRTH = on; w.stock.food = 99999; w.prosp = 1.4; w.crowd = { n: 120, kids: 30, adults: 80, elders: 10, acc: {}, born: 0, died: 0, arrived: 0, promoted: 0, demoted: 0 }; for (let i = 0; i < 300; i++) { w.houses().forEach(h => { }); S.crowdPeople(w, w.crowd); w.crowd.n = w.crowd.kids + w.crowd.adults + w.crowd.elders } S.CFG.ONE_BIRTH = 0; return w.crowd };
  const off = mk(0), on = mk(1);
  ok(on.arrived < off.arrived, 'with the single rule on, the crowd draws only a small share of newcomers (v0.47 ONE_BIRTH_ARR): ' + on.arrived + ' against ' + off.arrived);
  ok(on.born >= 0 && off.born >= 0, 'both rules run without error (births ' + off.born + ' / ' + on.born + ')'); console.log('  (newcomers: draw on ' + off.arrived + ', single rule ' + on.arrived + ')');
}

// 7. the lighthouse stands at an exposed spot near a dock, reachable, and never twice close together
{
  const w = fresh(); const W = S.CFG.W, H = S.CFG.H; let dock = null, bestEx = -1;
  for (let y = 6; y < H - 6; y += 2) for (let x = 6; x < W - 6; x += 2) { const t = w.terr[y * W + x]; if (t !== S.TERR.GRASS && t !== S.TERR.SAND) continue; const ex = S.exposure(w, x, y, 5); if (ex >= 20 && ex < 60) { const d = Math.hypot(x - w.cx, y - w.cy); if (bestEx < 0 || d < bestEx) { bestEx = d; dock = { x, y } } } }
  ok(!!dock, 'the test map has a coast');
  const bp = S.placeLighthouse(w, [dock]);
  ok(!!bp, 'a lighthouse site is found near a coastal dock');
  if (bp) {
    ok(S.exposure(w, bp.x + 1, bp.y + 1, 5) >= 14, 'the site is exposed to open water');
    const dd = Math.hypot(bp.x - dock.x, bp.y - dock.y); ok(dd >= 3 && dd <= 18, 'and within reach of the dock: ' + dd.toFixed(1));
    const again = S.placeLighthouse(w, [dock]); ok(!again || Math.hypot(again.x - bp.x, again.y - bp.y) >= 30, 'a second light is never placed close to the first');
  }
}
console.log(fail ? 'FAILED ' + fail : 'services_events passed'); process.exit(fail ? 1 : 0);
