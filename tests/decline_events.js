// v0.47 decline and ruins (#247): lasting rubble that turns to overgrowth and clears, empty homes, a quiet quarter (concern + Moment), saves
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,SHRINK,shrinkDay,isAbandoned,rubbleStage,openConcerns,popRules,statCount,damageBuilding,momentsList,momentsUpdate'); let fail = 0, pass = 0;
const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const Y = S.CFG.DPS * 4, day = (w, k = 1) => { for (let i = 0; i < k; i++) { w.tick += S.CFG.TPD; S.shrinkDay(w) } };
{ const w = loadCheckpoint(S, 'def12_y6'); const h = w.houses().find(x => !x.heritage); const n0 = (w.rubble || []).length;
  S.damageBuilding(w, h, 1e9, 'test'); ok(w.rubble.length === n0 + 1 && w.rubble.at(-1).x === h.x, 'a collapsed home leaves rubble'); const r = w.rubble.at(-1);
  ok(S.rubbleStage(w, r) === 0, 'fresh rubble'); day(w, Y + 2); ok(S.rubbleStage(w, r) === 1 && w.rubble.includes(r), 'after a year the rubble is overgrown'); day(w, Y * 2); ok(!w.rubble.includes(r), 'after three years the ground is clear');
  const w2 = S.deserializeWorld(S.serializeWorld(w)); ok(Array.isArray(w2.rubble), 'rubble survives a save'); }
{ const w = loadCheckpoint(S, 'def12_y6'); const hs = w.houses(); const h = hs.find(x => x.occ.length && !x.heritage); S.damageBuilding(w, h, 1e9, 'test'); const r = w.rubble.at(-1); w.bmap[r.y * S.CFG.W + r.x] = 7; day(w); ok(!w.rubble.includes(r), 'a new building clears the rubble under it'); }
{ const w = loadCheckpoint(S, 'def12_y6'); const h = w.houses().find(x => x.occ.length); const ids = h.occ.slice(); h.occ.length = 0; day(w, S.SHRINK.empty - 1); ok(!S.isAbandoned(h), 'an empty home is not abandoned at first'); day(w); ok(S.isAbandoned(h), 'after ' + S.SHRINK.empty + ' days empty it looks abandoned'); h.occ.push(...ids); day(w); ok(!S.isAbandoned(h) && h.empty === 0, 'when someone moves in it is lived in again');
  const w2 = S.deserializeWorld(S.serializeWorld(w)); const h2 = w2.buildings.get(h.id); ok(h2 && h2.empty === 0 || h2.empty === undefined, 'the counter survives a save'); }
{ const w = loadCheckpoint(S, 'def12_y6'); const hs = w.houses(); day(w); ok(!w.decline.quiet, 'a healthy village has no quiet quarter');
  w.decline.peak = w.pop * 2; for (const h of hs.slice(0, Math.ceil(hs.length * 0.5))) { h.occ.length = 0 } day(w, S.SHRINK.empty + 1);
  ok(w.decline.quiet && w.decline.ghosts >= 4, 'a shrunk village with many empty homes is a quiet quarter: ' + w.decline.ghosts + '/' + hs.length);
  const found = []; S.popRules(w, w.concerns, found); ok(found.find(c => c.key === 'ghost'), 'the concern appears');
  const n1 = w.ev.list.filter(e => /Quiet streets/.test(e.s)).length; day(w, 30); const n2 = w.ev.list.filter(e => /Quiet streets/.test(e.s)).length; ok(n1 === 1 && n2 === 1, 'one Moment, not one every day: ' + n1 + ',' + n2);
  S.momentsUpdate(w); ok(S.momentsList(w).some(m => /Quiet streets/.test(m.s)), 'it is a Moment');
  w.decline.peak = w.pop; day(w); ok(!w.decline.quiet, 'when the village is no longer below its peak the quarter is not "quiet"'); }
console.log(`decline_events: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
