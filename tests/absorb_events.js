// v0.47 absorption (#146): pressure from heavy raids, the countdown, relief, the last chance, the ending, saves, and no effect with raids off
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,ABSORB,ABS,absorbRaid,absorbDay,absorbOdds,absorbLeft,warDay,WAR,defenseScore,openConcerns,warRules,endingCause,statCount,respond'); let fail = 0, pass = 0;
const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const mk = () => { const w = loadCheckpoint(S, 'def12_y6'); w.settings.raids = true; const n = w.neigh.find(x => x.kind === 'raiders'); n.met = true; n.found = true; n.rel = -60; n.grudge = 0.6; n.tribute = 0; n.pact = 0; n.strength = 90; w.war = null; S.WAR(w); w.war.rolls = {}; w.war.away = []; w.fortifyUntil = 0; return { w, n } };
const day = (w, k = 1) => { for (let i = 0; i < k; i++) { w.tick += S.CFG.TPD; if (w.over) break; S.absorbDay(w) } };
{ const { w, n } = mk(); ok(S.absorbOdds(w, n) >= S.ABSORB.start, 'fixture: the raiders outweigh the defence: ' + S.absorbOdds(w, n).toFixed(2));
  day(w); ok(!w.absorb || !w.absorb.cur, 'no countdown without pressure');
  S.absorbRaid(w, n, 'heavy'); day(w); ok(!w.absorb.cur, 'one heavy raid is not enough');
  S.absorbRaid(w, n, 'heavy'); day(w); const c = w.absorb.cur; ok(c && c.nid === n.id && c.stage === 'warning', 'two heavy raids start the countdown'); ok(S.absorbLeft(w) === S.ABSORB.window - 0 || S.absorbLeft(w) === S.ABSORB.window, 'countdown is ' + S.ABSORB.window + ' days: ' + S.absorbLeft(w));
  const found = []; S.warRules(w, w.concerns, found); const cn = found.find(x => x.key === 'absorb'); ok(cn && cn.fix.includes('buy_peace') && cn.fix.includes('fortify'), 'the concern offers real orders');
  day(w, S.ABSORB.window - S.ABSORB.final); ok(w.absorb.cur && w.absorb.cur.stage === 'final' && w.absorb.slowReq, 'final stage sets the slow request');
  const f2 = []; S.warRules(w, w.concerns, f2); ok(f2.find(x => x.key === 'absorb' && x.urgent), 'the concern is urgent at the end');
  w.absorb.cur.asked = true; day(w, S.ABSORB.final - S.ABSORB.last + 1);
  const w2 = S.deserializeWorld(S.serializeWorld(w)); ok(w2.absorb && w2.absorb.cur && w2.absorb.cur.nid === n.id && w2.absorb.cur.due === w.absorb.cur.due, 'the countdown survives a save');
  day(w, 10); ok(w.over && w.over.kind === 'absorbed' && w.over.by === n.name, 'the countdown runs out: absorbed'); const ec = S.endingCause(w); ok(ec.primary.id === 'absorbed', 'the ending cause is absorbed: ' + ec.primary.id); }
{ const { w, n } = mk(); S.absorbRaid(w, n, 'heavy'); S.absorbRaid(w, n, 'heavy'); day(w); ok(w.absorb.cur, 'countdown on'); n.tribute = w.day + 30; day(w); ok(!w.absorb.cur && w.absorb.saved === 1, 'tribute ends the countdown'); ok(w.absorb.press[n.id].v < S.ABSORB.hits, 'the pressure is lowered after relief'); }
{ const { w, n } = mk(); S.absorbRaid(w, n, 'heavy'); S.absorbRaid(w, n, 'heavy'); day(w); n.pact = 2; day(w); ok(!w.absorb.cur, 'an alliance ends the countdown'); }
{ const { w, n } = mk(); S.absorbRaid(w, n, 'heavy'); S.absorbRaid(w, n, 'heavy'); day(w); n.strength = 0; n.grudge = 0; w.fortifyUntil = w.day + 99; for (const v of w.vills) v.role = 'soldier'; w.war.rolls = {}; for (let i = 0; i < 30; i++) w.war.rolls[2000 + i] = { t: 'militia', xp: 1 }; day(w); ok(!w.absorb.cur || S.absorbOdds(w, n) >= S.ABSORB.safe, 'a strong defence ends the countdown (or odds stay high)'); }
{ const { w, n } = mk(); w.settings.raids = false; S.absorbRaid(w, n, 'heavy'); S.absorbRaid(w, n, 'heavy'); day(w, 60); ok(!w.absorb || !w.absorb.cur, 'with raids off nothing happens'); ok(!w.over, 'and the village stands'); }
{ const { w, n } = mk(); S.absorbRaid(w, n, 'repelled'); ok(w.absorb.press[n.id].v === 0, 'a repelled raid never makes negative pressure'); }
{ const { w, n } = mk(); S.absorbRaid(w, n, 'heavy'); S.absorbRaid(w, n, 'heavy'); day(w, 1 + S.ABSORB.window - S.ABSORB.last + 1); ok(!w.absorb.cur && w.absorb.saved === 1 && n.tribute > w.day, 'in Watch the council answers the last chance and buys peace: ' + JSON.stringify(w.absorb.cur)); }
console.log(`absorb_events: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
