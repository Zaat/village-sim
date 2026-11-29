// v0.41 culture rebuilt: four per-person parts, an overall score that does not saturate in a big town, a "known for" line, old saves
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,serializeWorld,deserializeWorld,CUL,cultureDay,cultureParts,cultureTargets,cultureKnownFor,cultureMark,CULT,cultureAll,TECHS');
let fail = 0; const ok = (c, m, x) => { if (!c) { fail++; console.log('FAIL', m, x === undefined ? '' : x) } };
const days = (w, n) => { for (let i = 0; i < 1200 * n; i++) w.step() };
{ // a small town: parts exist, are in range, and add up to the score
  const w = loadCheckpoint(S, 'def31_d70'); days(w, 6); const C = w.cul; ok(C && C.p, 'parts exist'); const P = C.p;
  ok(['trad', 'learn', 'her', 'tog'].every(k => P[k] >= 0 && P[k] <= 100), 'parts in range', JSON.stringify(P));
  const sum = 0.3 * P.trad + 0.25 * P.learn + 0.2 * P.her + 0.25 * P.tog; ok(Math.abs(C.score - sum) < 1.5, 'the score is the weighted mean', C.score + ' vs ' + sum);
  ok(typeof S.cultureKnownFor(w) === 'string' && /^(Known for|Not yet known)/.test(S.cultureKnownFor(w)), 'a known-for line', S.cultureKnownFor(w));
}
{ // a big town does not just sit at 100
  const w = loadCheckpoint(S, 'cont351_y26'); days(w, 40); const C = w.cul; ok(C.score < 90, 'a big town is not saturated', C.score.toFixed(1) + ' ' + JSON.stringify(C.p)); ok(C.score > 5, 'but has some culture', C.score);
  ok(C.log.length > 0 && C.log.every(e => e[0] <= w.day), 'events are logged by day');
}
{ // traditions follow the recent events, scaled by town size
  const w = loadCheckpoint(S, 'def31_d70'), C = S.CUL(w); C.log = []; const t0 = S.cultureTargets(w, C).trad; for (let i = 0; i < 6; i++) S.cultureMark(w, C, 't'); const t1 = S.cultureTargets(w, C).trad; ok(t1 > t0, 'story nights lift Traditions', t0 + ' -> ' + t1);
  C.log = [[w.day - 200, 't'], [w.day - 100, 'w']]; ok(S.cultureTargets(w, C).trad === 0, 'old events are forgotten');
}
{ // a save from before v0.41 gets parts without a shock
  const w = loadCheckpoint(S, 'def31_d70'); const C = S.CUL(w); delete C.p; delete C.log; C.score = 100; days(w, 4); ok(w.cul.p && w.cul.score > 0, 'old save gets parts'); ok(w.cul.score < 100.0001, 'and a valid score');
  const back = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(JSON.stringify(back.cul.p) === JSON.stringify(w.cul.p), 'parts survive a save');
}
console.log(fail ? fail + ' failed' : 'culture_parts: all passed'); process.exit(fail ? 1 : 0);
