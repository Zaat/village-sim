// v0.35 game over; v0.57 (#402): a village ends only when the last villager is gone; one warning below five
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,gameoverDay,OVER'); let fail = 0, pass = 0;
const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const mk = () => loadCheckpoint(S, 'isl777_d96');
const warnings = w => w.log.filter(l => /close to dying out/.test(l.s || l.text || '')).length;
{ const w = mk(); for (let i = 0; i < 40; i++) S.gameoverDay(w); ok(!w.over && !warnings(w), 'a healthy village is not over and not warned'); }
{ const w = mk(); w.vills.splice(3); ok(w.pop < 5, 'only a few left: ' + w.pop); for (let i = 0; i < 200; i++) S.gameoverDay(w); ok(!w.over, 'a tiny village never ends for being small'); ok(warnings(w) === 1, 'one warning, not one a day: ' + warnings(w)); }
{ const w = mk(), full = w.vills.slice(); w.vills.splice(3); S.gameoverDay(w); w.vills.push(...full.slice(3, 6)); S.gameoverDay(w); ok(w.pop === 6 && w.lowWarned, 'a small recovery does not re-arm the warning');
  w.vills.push(...full.slice(6, 9)); S.gameoverDay(w); ok(!w.lowWarned, 'a real recovery does'); w.vills.splice(3); S.gameoverDay(w); ok(warnings(w) === 2, 'and it warns again: ' + warnings(w)); }
{ const w = mk(); w.lastGone = { name: 'Ada Reed', day: 3 }; w.vills.length = 0; if (w.crowd) { w.crowd.n = 0; w.crowd.kids = w.crowd.adults = w.crowd.elders = 0 } S.gameoverDay(w); ok(w.over && w.over.kind === 'extinct' && w.over.last === 'Ada Reed', 'an empty village is over at once'); }
{ const w = mk(); w.vills.splice(3); S.gameoverDay(w); const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(w2.lowWarned, 'the warning is remembered by a save'); S.gameoverDay(w2); ok(warnings(w2) <= 1, 'and not repeated after loading'); }
{ const w = mk(); w.over = { kind: 'collapse', day: 1, year: 1, left: [], ack: true }; const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); S.gameoverDay(w2); ok(w2.over && w2.over.kind === 'collapse', 'a village saved after the old ending stays as it was'); }
console.log(fail ? 'FAILED ' + fail + ' (passed ' + pass + ')' : 'gameover_events passed ' + pass); process.exit(fail ? 1 : 0);
