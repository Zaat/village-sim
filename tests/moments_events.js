'use strict';
/* v0.43: Moments, the day digest and the run-to targets read the record and change nothing in the sim */
const { loadSim } = require('./lib');
const S = loadSim('World,CFG,momentsUpdate,momentsList,evDayLines,evDigest,periodSummary,runToMake,runToHit,serializeWorld,deserializeWorld,evRecord');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m) } };
const w = new S.World(12); for (let i = 0; i < S.CFG.TPD * S.CFG.DPS * 6; i++) w.step();
const before = JSON.stringify([w.day, w.pop, w.births, w.deaths]);
const n = S.momentsUpdate(w), list = S.momentsList(w);
ok(n >= list.length && list.length > 0 && list.length <= 40, 'big events became moments, at most 40 kept: ' + n + '/' + list.length);
ok(list.every(m => m.c && m.y && m.s && Array.isArray(m.lines) && m.lines.length <= 1), 'each has a name, a why line, the story and at most one quote');
ok(list.every(m => m.c.split(' ').every((x, i) => /^[A-Z0-9“‘]/.test(x) || (i && /^(a|an|the|of|to|in|on|at|for|and|with|by|from|into|or)$/.test(x)))), 'names are in title case: ' + list.map(m => m.c).join(' / '));
ok(list.every(m => m.y.length <= 100), 'why lines are short');
ok(S.momentsUpdate(w) === 0, 'a second scan adds nothing');
ok(JSON.stringify([w.day, w.pop, w.births, w.deaths]) === before, 'the sim state is untouched');
/* v0.52: an old save (v1 moments with long text and random catchlines) is sorted again on load */
{ const wo = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); const first = w.ev.list.find(e => e.t === 2 && /first council/.test(e.s)); wo.moments = { v: 1, last: 0, list: [{ i: first ? first.i : 1, d: 5, g: 'society', c: 'Voices raised', s: first ? first.s : 'x', pop: 5, season: 0, lines: [] }, { i: 2, d: 6, g: 'society', c: 'A new order', s: 'The council term ends and the villagers vote. A is chosen Chief. Votes: A 3, B 2, C 1.', pop: 5, season: 0, lines: [] }] }; const nn = S.momentsList(wo); ok(wo.moments.v === 2 && nn.every(m => m.sig !== undefined && m.y), 'old moments are upgraded'); ok(!nn.some(m => m.c === 'Voices raised' || m.c === 'A new order'), 'random catchlines and ordinary council terms are dropped') }
{ const wc = new S.World(3); S.momentsUpdate(wc); const M = wc.moments; for (let i = 0; i < 80; i++) M.list.push({ i: 1000 + i, d: i + 1, g: 'society', c: 'Filler ' + i, y: 'x', s: 'x', sig: 30 + (i % 7), pop: 1, season: 0, lines: [] }); M.list.push({ i: 2000, d: 90, g: 'progress', c: 'The Bronze Age Dawns', y: 'x', s: 'x', sig: 100, p: 1, pop: 1, season: 0, lines: [] }); S.momentsUpdate(wc); ok(M.list.length === 40 && M.list.some(m => m.p), 'the cap is 40 and protected moments stay') }
const w2 = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(w)))); ok(S.momentsList(w2).length === list.length, 'moments survive save and load');
const e = w.ev.list; for (let i = 0; i < 12; i++) S.evRecord(w, 'Small thing ' + i, 'chat'); S.evRecord(w, 'A big thing', 'regime');
const r = S.evDayLines(w, w.day, 6); ok(r.lines.length <= 6 && r.folded >= 7, 'digest caps at six and folds the rest: ' + r.lines.length + '/' + r.folded);
ok(r.lines.some(l => l.s === 'A big thing'), 'the big line survives the cut');
const o = S.runToMake(w, 'season'); ok(o.day > w.day && !S.runToHit(w, o), 'season target is ahead');
const m = S.runToMake(w, 'milestone'); ok(!S.runToHit(w, m), 'milestone waits'); S.evRecord(w, 'Another big thing', 'regime'); ok(S.runToHit(w, m), 'milestone hit by a new big event');
const ps = S.periodSummary(w, 1, w.day); ok(ps.moments.length > 0 && ps.end === w.pop, 'period summary');
console.log(fails ? fails + ' failed' : 'moments ok'); process.exit(fails ? 1 : 0);
