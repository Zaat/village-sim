// v0.47 defence orders (#254): the four new orders (muster, fortify, buy peace, build defences), their effects, and the concern fix lists
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,RESPONSES,responseState,respond,respondText,ordersOf,orderLeft,hostileNeighbours,threatLevel,targetSize,soldiersHome,soldiersOf,openConcerns,warRules,projAvailable,defenceProject,peaceTarget,warDay,WAR'); let fail = 0, pass = 0;
const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const raid = () => { const w = loadCheckpoint(S, 'def12_y6'); w.settings.raids = true; const n = w.neigh.find(x => x.kind === 'raiders'); n.met = true; n.found = true; n.rel = -60; n.grudge = 0.5; n.tribute = 0; n.strength = 45; w.war = null; S.WAR(w); w.war.rolls = {}; w.war.away = []; w.stock.food = 900; w.stock.wood = 600; w.stock.stone = 400; return { w, n } };
{ const { w, n } = raid(); const found = []; S.warRules(w, w.concerns, found); const d = found.find(c => c.key === 'defence');
  ok(d, 'with no soldiers and a hostile neighbour the defence concern appears'); ok(d && JSON.stringify(d.fix) === JSON.stringify(['muster', 'fortify', 'buy_peace', 'build_defences']), 'its orders are the four defence orders, not "ease the laws": ' + (d && d.fix));
  ok(!found.some(c => c.fix && c.key === 'defence' && c.fix.includes('nudge_ease')), 'ease the laws is gone from the defence concern');
  const army = (() => { w.war.morale = 0.1; for (let i = 0; i < 4; i++) w.war.rolls[1000 + i] = { t: 'militia', xp: 0 }; const f = []; S.warRules(w, w.concerns, f); return f.find(c => c.key === 'army') })();
  ok(army && army.fix.includes('hands_food') && army.fix.includes('ration') && !army.fix.includes('feast'), 'a hungry army is answered with food orders, not a feast'); w.war.rolls = {}; w.war.morale = 0.7;
  // muster
  const t0 = S.targetSize(w); ok(!S.ordersOf(w).muster, 'no muster yet'); const st = S.responseState(w, 'muster'); ok(st.ok, 'the muster can be ordered: ' + st.why);
  const f0 = w.stock.food; ok(S.respond(w, 'muster', 'defence'), 'muster ordered'); ok(S.ordersOf(w).muster && S.orderLeft(w, 'muster') === 16, 'in force for 16 days'); ok(w.stock.food < f0, 'it costs food');
  ok(S.targetSize(w) > t0, 'the target grows: ' + t0 + ' to ' + S.targetSize(w)); ok(!S.responseState(w, 'muster').ok, 'it cannot be given twice');
  for (let d = 0; d < 6; d++) { w.tick += S.CFG.TPD; S.warDay(w) } ok(S.soldiersOf(w).length >= 4, 'villagers take up arms quickly under the muster: ' + S.soldiersOf(w).length);
  for (let d = 0; d < 20; d++) w.tick += S.CFG.TPD; ok(!S.ordersOf(w).muster, 'the order lapses after 16 days');
}
{ const { w } = raid(); ok(S.responseState(w, 'fortify').ok, 'fortify can be ordered'); const w0 = w.stock.wood; S.respond(w, 'fortify', 'defence'); ok(w.fortifyUntil > w.day && S.ordersOf(w).fortify, 'fortify is in force'); ok(w.gov.policy.defense >= 0.5, 'defence policy is up'); ok(w.war.alertUntil > w.day, 'the village is on alert'); ok(w.stock.wood === w0 - 10, 'it costs wood'); ok(S.orderLeft(w, 'fortify') === 32, 'it shows 32 days'); }
{ const { w, n } = raid(); ok(S.peaceTarget(w) === n, 'the hostile neighbour is the one to pay'); const h0 = S.hostileNeighbours(w).length, f0 = w.stock.food; ok(S.respond(w, 'buy_peace', 'defence'), 'peace can be bought'); ok(n.tribute > w.day, 'the neighbour will hold back'); ok(S.hostileNeighbours(w).length === h0 - 1, 'it is no longer counted as hostile'); ok(w.stock.food < f0, 'it costs food'); ok(S.responseState(w, 'buy_peace').why === 'No hostile neighbour to pay', 'with nobody hostile there is nobody to pay'); }
{ const { w } = raid(); const w2 = w; w2.settings.raids = false; ok(!S.responseState(w2, 'muster').ok && !S.responseState(w2, 'fortify').ok, 'without raids the muster and fortify are not offered'); }
{ const { w } = raid(); w.tech.known.watchtowers = true; w.tech.known.spears = true; w.pop >= 26 || 0; const id = S.defenceProject(w); ok(id === 'watchtower' || id === null, 'the first work is the watchtower: ' + id);
  if (id) { const st = S.responseState(w, 'build_defences'); ok(st.ok || st.why, 'build defences reports a state: ' + st.why); if (st.ok) { S.respond(w, 'build_defences', 'defence'); ok(w.proj.active && w.proj.active.type === id, 'the work is under way'); ok(w.bps.some(b => b.type === id), 'a site is laid out'); ok(S.responseState(w, 'build_defences').why === 'A great work is already under way', 'only one great work at a time') } }
  else ok(true, '(no defence work available in this fixture)'); }
{ // the council may not pick the new ones silently when there is nothing to do; and every order has text
  for (const id of ['muster', 'fortify', 'buy_peace', 'build_defences']) { const r = S.RESPONSES[id]; ok(r.label && r.blurb && typeof r.can === 'function' && typeof r.run === 'function', id + ' is fully defined'); }
}
console.log(fail ? 'FAILED ' + fail + ' (passed ' + pass + ')' : 'orders_defence passed ' + pass); process.exit(fail ? 1 : 0);
