// v0.47 (#337): why a village ended: the cause ranking and its lines come from the village's own record; deterministic, changes nothing
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,deserializeWorld,endingCause,endingText,ST,DEATH_KINDS,CAUSE_IDS,councilRecord,I18N,i18n,langSet');
let pass = 0, fail = 0; const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const mk = () => loadCheckpoint(S, 'def12_y6');
function setup(w, { dyr = {}, ev = {}, food = null, wood = null, sick = null } = {}) {
  const yr = w.year; w.dyr = { [yr]: dyr }; const T = S.ST(w); for (const k in ev) T.ev[k] = { n: 0, y: Array.from({ length: yr }, (_, i) => i === yr - 1 ? ev[k] : 0) };
  const n = T.days.length; const set = (id, v) => { if (v == null) return; T.s[id] = Array.from({ length: n }, () => v) };
  set('food', food); set('wood', wood); set('sick', sick); set('pop', 30); return w;
}
{ const w = setup(mk(), { dyr: { starved: 14, age: 2 }, food: 0 }), c = S.endingCause(w);
  ok(c.primary.id === 'famine', 'hunger deaths and empty stores rank famine first: ' + c.primary.id);
  const t = S.endingText(c); ok(/Famine/.test(t.title) && /hunger/.test(t.what) && t.could.length > 20, 'famine lines: ' + t.title + ' / ' + t.what);
}
{ const w = setup(mk(), { dyr: { cold: 9, age: 1 }, wood: 0 }), c = S.endingCause(w); ok(c.primary.id === 'cold', 'frozen people and no firewood rank the cold: ' + c.primary.id); }
{ const w = setup(mk(), { dyr: { plague: 8, fever: 3, age: 1 }, sick: 6, ev: { plague: 1 } }), c = S.endingCause(w); ok(c.primary.id === 'disease', 'plague deaths rank sickness: ' + c.primary.id); }
{ const w = setup(mk(), { dyr: { fight: 10, age: 1 } }), c = S.endingCause(w); ok(c.primary.id === 'war', 'fighting deaths rank war: ' + c.primary.id); }
{ const w = setup(mk(), { dyr: { wolf: 6, sea: 3, age: 1 } }), c = S.endingCause(w); ok(c.primary.id === 'wild', 'wolves and the sea rank wild: ' + c.primary.id); }
{ const w = setup(mk(), { dyr: { age: 2 }, ev: { left: 25 } }), c = S.endingCause(w); ok(c.primary.id === 'exodus', 'many leaving and few dying ranks exodus: ' + c.primary.id); ok(/left/.test(S.endingText(c).what), 'its line says people left'); }
{ const w = setup(mk(), { dyr: { age: 7 }, ev: { born: 0 } }), c = S.endingCause(w); ok(c.primary.id === 'fading', 'old age and no births rank fading away: ' + c.primary.id); }
{ const w = setup(mk(), { dyr: { starved: 2, age: 1 }, food: 0 }); w.over = { kind: 'absorbed', day: w.day, year: w.year }; const c = S.endingCause(w); ok(c.primary.id === 'absorbed', 'an absorbed village says absorbed whatever else is in the record: ' + c.primary.id); }
{ const w = setup(mk(), { dyr: { starved: 6, cold: 5, age: 1 }, food: 0, wood: 0 }), c = S.endingCause(w); ok(c.others.length >= 1 && c.others[0].id !== c.primary.id, 'a second cause is named when it is big enough: ' + c.others.map(o => o.id)); ok(S.endingText(c).also.length === c.others.length, 'the contributing causes are in the text'); }
{ // an empty record still gives an answer; it is repeatable and changes nothing
  const w = mk(); w.dyr = {}; const before = JSON.stringify([w.dyr, w.stats && w.stats.days.length, w.over]); const a = S.endingCause(w), b = S.endingCause(w);
  ok(a.primary && S.CAUSE_IDS.includes(a.primary.id), 'a village with no record still names a cause: ' + a.primary.id); ok(JSON.stringify(a) === JSON.stringify(b), 'the same record gives the same answer'); ok(JSON.stringify([w.dyr, w.stats && w.stats.days.length, w.over]) === before, 'nothing was changed');
}
{ // the turning point is the population peak in the series
  const w = setup(mk(), { dyr: { starved: 5 } }), T = S.ST(w), n = T.days.length; T.s.pop = Array.from({ length: n }, (_, i) => i === Math.floor(n / 2) ? 99 : 20); const c = S.endingCause(w);
  ok(c.turning && c.turning.pop === 99 && c.turning.day === T.days[Math.floor(n / 2)], 'the turning point is the peak: ' + JSON.stringify(c.turning));
}
{ // a real run produces a record the ranking can read
  const w = mk(); for (let d = 0; d < 40; d++) for (let t = 0; t < 1200; t++) w.step(); const c = S.endingCause(w); ok(c.rank.length >= 1 && Number.isFinite(c.primary.score), 'a played village ranks causes: ' + c.rank.map(r => r.id + ':' + r.score).join(' '));
  ok(Number.isFinite(c.died) && c.turning && c.turning.pop > 0, 'deaths and a turning point are read from the record');
}
console.log('ending_cause passed ' + pass + (fail ? ', FAILED ' + fail : '')); process.exit(fail ? 1 : 0);
