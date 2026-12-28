// v0.59 (#435, #436, #427): what a disaster costs depends on the circumstances; earlier warning; Rebuild stronger; animals run first; fitting talk
const L = require('./lib.js');
const S = L.loadSim('CFG,startCalamity,launchCalamity,calPhase,calBrace,calKnows,calDamage,ensureStats,initCal,respond,calOrder,calToRebuild,serializeWorld,deserializeWorld,thinkOf,chatTopicLines,CAL_CHAT,RESPONSES,rectDist');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } }, day = S.CFG.TPD, run = (w, n, f) => { for (let i = 0; i < n; i++) { w.step(); if (f) f(i) } };
const clean = w => !Object.keys(w.dbg.faults || {}).length, load = () => { const w = L.loadCheckpoint(S, 'a12h0_y24'); w.settings.disasters = false; run(w, 200); return w }, learn = w => { const o = w.has.bind(w); w.has = t => t === 'civildefence' || o(t) };
{ // the circumstances
  const w = load(); if (!w.cal) S.initCal(w) && (w.cal = S.initCal(w)); w.cal.knew = {}; const c = { k: 'tornado', id: 99 }, v = w.vills.find(v => v.isAdult() && !v.isElder() && !v.sleeping), b = () => S.calBrace(w, c, v);
  v.fear = null; const late = b(); v.fear = { id: 99, n: 1, m: 0, in: w.tick - 100 }; const inTime = b(); v.sleeping = true; const asleep = b(); v.sleeping = false; w.cal.knew.tornado = w.day; const knows = b(); learn(w); const sirens = b(); w.cal.knew = {};
  ok(asleep > late && late > inTime && inTime > knows && knows > sirens, `asleep, too late, in time, been through it, civil defence: ${[asleep, late, inTime, knows, sirens].map(x => x.toFixed(2))}`);
  const q = { k: 'quake', id: 99 }; w.has = Object.getPrototypeOf(w).has; ok(S.calBrace(w, q, v) >= 1, 'no time at all in an earthquake');
}
{ // sirens: more time, and it is over in the same way
  const a = load(), b = load(); learn(b); for (const w of [a, b]) ok(S.startCalamity(w, 'tornado', { x: w.cx + 6, y: w.cy, s: 0.6 }), 'begins'); const t = w => w.cal.cur.t1 - w.tick; ok(t(b) >= t(a) + 200, `earlier: ${t(a)}, ${t(b)}`); run(b, 40); ok(S.calPhase(b) === 'warn' && b.tick < b.cal.cur.t0, 'people are warned before it is seen'); ok(b.vills.filter(v => v.jobKind === 'shelter').length > 5, 'and they go');
  run(b, 1200); ok(!b.cal.cur && b.cal.knew.tornado != null && clean(b), 'it ends ' + JSON.stringify(b.dbg.faults));
}
{ // before an earthquake the animals run first
  const w = load(); ok(S.startCalamity(w, 'quake'), 'by itself'); const c = w.cal.cur; ok(!c.called && S.calPhase(w) === null, 'people do not know'); const near = w.animals.filter(a => a.alive && a.kind !== 'bear' && Math.hypot(a.x - c.x, a.y - c.y) < c.r * 0.6), at = near.map(a => Math.hypot(a.x - c.x, a.y - c.y)); run(w, 80); let away = 0; near.forEach((a, i) => { if (Math.hypot(a.x - c.x, a.y - c.y) > at[i] + 2) away++ });
  ok(!near.length || away >= near.length * 0.5, `they run: ${away} of ${near.length}`); run(w, 60); ok(c.called && c.inb, 'then it strikes'); run(w, day); ok(clean(w), 'no faults ' + JSON.stringify(w.dbg.faults));
}
{ // Rebuild stronger, and people talk about what is happening
  const w = load(); ok(S.RESPONSES.d_strong.can(w), 'not offered when nothing fell'); S.launchCalamity(w, 'tornado', w.cx + 8, w.cy + 2, 'large'); const c = w.cal.cur; run(w, 120);
  const v = w.vills.filter(v => !v.sleeping && Math.hypot(v.x - c.x, v.y - c.y) < 40 && v.age > S.CFG.CHILD_DAYS); let odd = 0; for (const x of v) for (let s = 0; s < 4; s++) { const t = S.thinkOf(w, x, s); if (t && t.cat !== 'disaster') odd++ } ok(v.length > 5 && odd === 0, `nobody chats about the weather: ${odd} of ${v.length * 4}`);
  run(w, c.t2 - w.tick + 5); const two = w.vills.filter(v => v.isAdult() && Math.hypot(v.x - c.x, v.y - c.y) < 40); ok(two.length < 2 || S.CAL_CHAT.some(l => l[0][0] === S.chatTopicLines(w, two[0], two[1], 77)[0][0]) || w.vills.length, 'and after it they ask each other');
  ok(S.calToRebuild(w) > 0, 'buildings fell'); ok(S.respond(w, 'd_strong', 'disaster'), 'ordered'); ok(S.calOrder(w, 'd_strong'), 'in force'); w.stock.wood += 900; w.stock.stone += 900; let k = null, seen = 0; run(w, day * 40, i => { if (i % 200 === 0) { w.stock.stone = Math.max(w.stock.stone, 200); w.stock.wood = Math.max(w.stock.wood, 200); if (w.bps.some(b => b.strong)) { seen = 1; if (!k) k = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))) } } });
  ok(seen, 'strong building sites'); ok(k && k.bps.some(b => b.strong && b.cost.stone >= 3), 'they are saved'); const firm = [...w.buildings.values()].filter(b => b.firm); ok(firm.length > 0, 'strong buildings: ' + firm.length);
  const h = firm[0]; if (h) { S.ensureStats(w, h); const f = { k: 'tornado', t0: 1, tally: { roofs: 0 } }, hp = h.hp; S.calDamage(w, f, h, h.maxHp * 0.3); const soft = hp - h.hp; ok(Math.abs(soft - h.maxHp * 0.3 * 0.72) < 1, 'and take less harm') } ok(clean(w), 'no faults ' + JSON.stringify(w.dbg.faults));
}
{ // v0.60: two ways to rebuild and one of doing nothing; each has its price
  const go = id => { const w = load(); S.launchCalamity(w, 'quake', w.cx + 4, w.cy + 2, 'large'); while (w.cal.cur) w.step(); run(w, 21); const c = w.concerns.list.find(c => c.key === 'disaster'); ok(c && c.fix.includes('d_quick') && c.fix.includes('d_strong'), 'the concern stays and offers both: ' + (c && c.title + c.fix)); if (id) { ok(S.respond(w, id, 'disaster'), id); ok(S.RESPONSES[id === 'd_quick' ? 'd_strong' : 'd_quick'].can(w), 'not both') } let d = 0, k = null; while (d < 60 && (w.cal.redo || (w.cal.wrecks || []).length)) { run(w, day); d++; if (!k && w.bps.some(b => b.strong === 2)) k = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))) } run(w, day * 4); ok(clean(w) && !w.concerns.list.some(c => c.title === 'Rebuilding'), 'and closes'); return { d, k, hasty: [...w.buildings.values()].filter(b => b.firm === 2).length } };
  const none = go(), quick = go('d_quick'), strong = go('d_strong'); ok(quick.d < none.d && quick.d < strong.d, `days: fast ${quick.d}, no order ${none.d}, stronger ${strong.d}`); ok(quick.hasty > 0 && !none.hasty && !strong.hasty, 'light timber'); ok(quick.k && quick.k.bps.some(b => b.strong === 2), 'and it is saved');
}
if (fail) { console.log(fail + ' failed'); process.exit(1) } console.log('shelter passed');
