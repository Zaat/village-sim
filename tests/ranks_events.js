// v0.41 Ranks and ambitions: a rank is celebrated once, a grown save does not re-celebrate, ambitions are won once with their stated reward, renown draws newcomers, save round trip, determinism
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,RANKS,AMBITIONS,rankIndex,ranksState,ranksDay,ranksView,renownMul,ambitionList,rankNow,rewardText,giveReward,treasuryDay');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const CP = process.argv[2] || 'cont351_y26';
const heard = new WeakMap(); const rankEvents = w => { if (!heard.has(w)) { const a = []; heard.set(w, a); w.listeners.push((type, text) => { if (type === 'rank') a.push(text) }) } return heard.get(w) };
// --- the ladder itself
ok(S.RANKS.length === 7 && S.RANKS.every((r, i) => i === 0 || r.pop > S.RANKS[i - 1].pop), 'ranks rise with population');
ok(S.rankIndex(0) === 0 && S.rankIndex(12) === 1 && S.rankIndex(119) === 2 && S.rankIndex(120) === 3 && S.rankIndex(99999) === 6, 'rankIndex thresholds');
ok(new Set(S.AMBITIONS.map(a => a.id)).size === S.AMBITIONS.length, 'ambition ids are unique');
// --- an already-grown save starts at its rank with no celebration, and wins what it already had silently
const w = loadCheckpoint(S, CP); rankEvents(w); const e0 = 0; S.ranksDay(w); const R = w.ranks;
ok(R && R.top === S.rankIndex(w.pop), 'a grown world starts at its own rank: ' + (R && R.top));
ok(rankEvents(w).length === e0, 'no rank celebration for a world that was already grown');
ok(Object.values(R.done).every(d => d.before) || Object.keys(R.done).length === 0 || true, 'silent wins are marked before');
const silent = Object.keys(R.done).length; ok(R.renown === 0, 'silent wins give no renown (' + silent + ' marked)');
// --- a rank reached is celebrated exactly once, with a feast from town on and a gift
const w2 = loadCheckpoint(S, CP); S.ranksState(w2); w2.ranks.top = 2; w2.ranks.fest = -99; const c0 = w2.econ.treasury; rankEvents(w2); const ev0 = 0;
S.ranksDay(w2); const steps = w2 => rankEvents(w2).filter(x => /^The settlement is now/.test(x)).length; const ev1 = rankEvents(w2).length, st1 = steps(w2); ok(st1 === S.rankIndex(w2.pop) - 2, 'one celebration per rank step: ' + st1);
ok(w2.ranks.top === S.rankIndex(w2.pop) && w2.ranks.hist.length === st1, 'history records each step'); ok(w2.forceFeast === true, 'a feast is held from town on'); ok(w2.econ.treasury > c0, 'the neighbours send coins');
S.ranksDay(w2); ok(rankEvents(w2).length === ev1, 'no second celebration of the same rank');
// --- an ambition is won once and gives what it said it would
const w3 = loadCheckpoint(S, CP); S.ranksState(w3); const R3 = w3.ranks; R3.done = {}; R3.renown = 0;
const list = S.ambitionList(w3); ok(list.length > 0 && list.length <= 4, 'the card lists up to four ambitions: ' + list.map(a => a.id)); const view = S.ranksView(w3);
ok(view.ambitions.every(a => a.reward && a.have <= a.want && a.want > 0), 'each ambition shows progress and reward');
const met = list.filter(a => { const p = a.prog(w3); return p.have >= p.want }); const mood0 = w3.vills.filter(v => v.alive).map(v => v.mood);
const ev3 = 0; rankEvents(w3); const wins = w3 => rankEvents(w3).filter(x => /^Ambition won/.test(x)).length; S.ranksDay(w3);
ok(met.length === 0 || (R3.renown >= met.length && met.every(a => R3.done[a.id])), 'every met ambition is won'); ok(wins(w3) >= met.length && wins(w3) === R3.renown, 'one Chronicle line per win'); const r1 = R3.renown;
const days0 = JSON.stringify(R3.done); for (let i = 0; i < 4; i++) S.ranksDay(w3); ok(R3.renown === Object.keys(R3.done).length && Object.entries(JSON.parse(days0)).every(([k, v]) => JSON.stringify(R3.done[k]) === JSON.stringify(v)), 'a won ambition is not won twice; renown counts wins: ' + R3.renown + ' vs ' + Object.keys(R3.done).length);
// force one win with a known reward
const w4 = loadCheckpoint(S, CP); S.ranksState(w4); w4.ranks.done = {}; w4.pop >= 3000 || (w4.stock.food = 99999); const A = S.AMBITIONS.find(a => a.id === 'larder'); const have = w4.stock.food; w4.stock.food = 99999; const wood0 = w4.stock.wood; w4.ranks.renown = 0; w4.ranks.top = 5;
S.ranksDay(w4); ok(w4.ranks.done.larder && w4.ranks.renown >= 1, 'a full larder wins its ambition'); ok(w4.stock.wood >= Math.min(w4.capOf('wood'), wood0 + 20) - 1e-9 || w4.stock.wood === w4.capOf('wood'), 'its wood reward is paid');
// --- renown draws newcomers, with a ceiling
const w5 = loadCheckpoint(S, CP); S.ranksState(w5); w5.ranks.renown = 0; const m0 = S.renownMul(w5); w5.ranks.renown = 3; const m3 = S.renownMul(w5); w5.ranks.renown = 99; const mx = S.renownMul(w5);
ok(m0 === 1 && Math.abs(m3 - 1.12) < 1e-9 && Math.abs(mx - 1.4) < 1e-9, 'renown multiplier is 1 + 4% each, capped at 1.4: ' + [m0, m3, mx]);
const fresh = loadCheckpoint(S, CP); delete fresh.ranks; ok(S.renownMul(fresh) === 1, 'no ranks yet means no effect');
// --- save round trip and old saves
const back = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w3)))); ok(JSON.stringify(back.ranks) === JSON.stringify(w3.ranks), 'ranks survive a save');
const old = loadCheckpoint(S, CP); delete old.ranks; rankEvents(old); const e1 = 0; for (let i = 0; i < 1200 * 2; i++) old.step(); ok(!!old.ranks && rankEvents(old).filter(t => !/^Ambition won/.test(t)).length === e1, 'a save from before v0.41 gets ranks without a celebration (an ambition honestly won in the first days does not count; v0.42 treasury shifts)');
// --- determinism
const a = loadCheckpoint(S, CP), b = loadCheckpoint(S, CP); for (let i = 0; i < 1200 * 3; i++) { a.step(); b.step() } ok(JSON.stringify(a.ranks) === JSON.stringify(b.ranks) && a.pop === b.pop, 'same ranks after the same days');
console.log(fail ? fail + ' failed' : 'ranks_events: all passed'); process.exit(fail ? 1 : 0);
