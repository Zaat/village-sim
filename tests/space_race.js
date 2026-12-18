'use strict';
/* v0.50 (#283): the rival colony is a real one: it grows and wins by the same rule, the strong neighbour is faster, the first to stand alone holds the title, a failure gets one more try, saves keep it */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,TECHS,FINAL_IDS,SPACE,SP,BODIES,rivalDay,rivalColonyDay,spaceDay,neighFinalPace,victory,colonyDay,COLSYS,mulberry32,serializeWorld,deserializeWorld');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const mk = (str) => { const w = loadCheckpoint(S, 'late_y105'); const n = w.neigh[0]; n.knows = Object.keys(S.TECHS); n.space = S.FINAL_IDS.length; n.strength = str == null ? 40 : str; w.tech.known.spaceflight = 1; return w };
const found = w => { for (let d = 0; d < 400 && !(w.space && w.space.rival); d++) { w.tick += 1200; S.spaceDay(w) } return w.space && w.space.rival };
const run = (w, max) => { let d = 0; const R = w.space.rival; while (R.state !== 'won' && R.state !== 'failed' && d++ < max) { w.tick += 1200; S.spaceDay(w) } return d };
const days = {}, standing = R => { for (const k of S.COLSYS) { R.sys[k].lv = 3; R.sys[k].brk = 0 } R.state = 'self-sufficient'; R.pop = R.peak = 130 };
for (const [k, str] of [['weak', 10], ['mid', 40], ['strong', 78]]) { let tot = 0; for (let i = 0; i < 3; i++) { const w = mk(str); w.rng = S.mulberry32(500 + i * 131); const R = found(w); ok(R && R.state === 'founding' && R.pop >= S.SPACE.crew && R.pop < S.SPACE.crew + 2 && R.body, k + ': a rival colony is founded with a crew and a world'); const d = run(w, 12000); tot += d; ok(R.state === 'won' || R.state === 'failed', k + ': it ends one way or the other: ' + R.state + ' after ' + d + ' days'); if (R.state === 'won') ok(w.space.title && w.space.title.by === 'rival' && !w.over, k + ': the rival holds the title and the village is not defeated') } days[k] = Math.round(tot / 3) }
console.log('average days to the end (weak, mid, strong):', days.weak, days.mid, days.strong);
ok(days.strong <= days.weak * 1.1, 'a strong neighbour is no slower than a weak one'); ok(days.mid > 800 && days.mid < 3600, 'a rival takes decades, not months, to stand alone: ' + days.mid + ' days (about ' + Math.round(days.mid / 32) + ' game years)');
ok(S.neighFinalPace({ strength: 78, tradeCount: 500 }) > S.neighFinalPace({ strength: 8, tradeCount: 0 }), 'size and trade bring the final technologies sooner');
/* the village first: the title is ours and stays ours */
{ const w = mk(), R = found(w), S_ = S.SP(w); const c = { id: 1, name: 'New Hope', day: w.day, year: w.year, pop: 130, peak: 130, suff: 1, full: 99, state: 'self-sufficient', sup: 1, lost: 0, sent: 0, log: [], disc: [], hist: [] }; S_.colonies.push(c); S.victory(w, c);
  ok(S_.title.by === 'you' && w.over.kind === 'victory' && !w.over.second, 'the village first: first to the stars'); standing(R); R.full = S.SPACE.win.days; S.rivalColonyDay(w); ok(R.state === 'won' && S_.title.by === 'you', 'a rival that stands alone later does not take the title') }
/* the rival first: the village is second and says so */
{ const w = mk(), R = found(w), S_ = S.SP(w); standing(R); R.full = S.SPACE.win.days - 1; S.rivalColonyDay(w); ok(S_.title && S_.title.by === 'rival' && R.state === 'won', 'the rival first holds the title');
  const c = { id: 1, name: 'New Hope', day: w.day, year: w.year, pop: 130, peak: 130, suff: 1, full: 99, state: 'self-sufficient', sup: 1, lost: 0, sent: 0, log: [], disc: [], hist: [] }; S_.colonies.push(c); S.victory(w, c);
  ok(w.over.kind === 'victory' && w.over.second === true && w.over.rival === R.name, 'the village still wins, as second to the stars'); }
/* a failure gets one more try, then it is over */
{ const w = mk(), R = found(w); R.pop = 3; S.rivalColonyDay(w); ok(R.state === 'retry' && R.retryDay > w.day, 'a failed colony is to be tried again'); w.tick += 1200 * 170; S.rivalColonyDay(w); ok(R.state === 'founding' && R.tries === 2 && R.pop === S.SPACE.crew, 'the second crew lands'); R.pop = 3; S.rivalColonyDay(w); ok(R.state === 'failed', 'a second failure is final') }
/* the race is on one world: a rival that landed first decides where the probe goes; saves keep it all */
{ const w = mk(), R = found(w); R.body = S.BODIES[1]; const j = JSON.stringify(S.serializeWorld(w)), w2 = S.deserializeWorld(JSON.parse(j)); ok(w2.space.rival && w2.space.rival.body === S.BODIES[1] && w2.space.rival.pop === R.pop, 'the rival colony is saved'); }
/* a rival from an older save (a name and a year, no people) is brought up to date */
{ const w = mk(); w.space = { colonies: [], next: 1, rival: { name: 'Oldford', day: w.day, year: w.year, nid: w.neigh[0].id }, log: [], launched: 0, failed: 0, nextTry: 0, asked: 0 }; w.tick += 1200; S.spaceDay(w); ok(w.space.rival.pop > 0 && w.space.rival.body && w.space.rival.state, 'an old rival record gets a colony'); }
console.log(fails ? fails + ' failed' : 'space_race ok'); process.exit(fails ? 1 : 0);
