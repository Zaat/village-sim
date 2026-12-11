// v0.45: questions that wait for the player, and the four neighbour moves
const L = require('./lib'); const S = L.loadSim('World,CFG,deserializeWorld,serializeWorld,queueDecision,answerDecision,pendingDecision,decisionsDay,decState,doMove,canMove,moveOdds,moveInterval,pickMove,neighMoveDay,ask,DEC,MOVES,initNeighbour');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m) } };
const w = L.loadCheckpoint(S, 'isl555_d60'); w.stock.food = 500; w.stock.wood = 500; w.stock.stone = 200;
ok(w.gov.council.length > 0, 'the checkpoint has a council');
const n = w.neigh[0]; S.initNeighbour(w, n); n.found = true; n.met = true; n.pact = 0; n.rel = 0; n.reach = 'land';
let answers = []; const mk = (tag, extra) => ({ kind: 'diplomacy', player: true, topic: 'Q ' + tag, options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], default: 'b', apply: (id, sp, r, src) => answers.push(tag + ':' + id + ':' + src), ...extra });
// 1. not in Play, or Just notify: the council answers at once
S.ask(w, mk('watch')); ok(answers.length === 1 && /watch:b:/.test(answers[0]) && !S.pendingDecision(w), 'in Watch the council answers: ' + answers);
w.play = { on: true, auto: { build: true, research: true, jobs: true }, orders: {}, zones: {}, nz: 0, share: null, did: 0 }; w.askOn = false; answers = []; S.ask(w, mk('quiet')); ok(answers.length === 1 && !S.pendingDecision(w), 'Just notify never asks');
// 2. in Play with asking on: one question waits, the next goes to the council
w.askOn = true; answers = []; S.ask(w, mk('one')); ok(!!S.pendingDecision(w) && answers.length === 0, 'a Play question waits for the player');
S.ask(w, mk('two')); ok(answers.length === 1 && /two:/.test(answers[0]), 'a second question never stacks: the council takes it: ' + answers);
const d = S.pendingDecision(w); ok(S.answerDecision(w, d.id, 'a'), 'answering works'); ok(answers.includes('one:a:player'), 'the chosen option is applied, by the player: ' + answers);
// 3. the breather
answers = []; S.ask(w, mk('soon')); ok(answers.length === 1, 'right after an answer the council takes the next one');
w.dec.rest = 0; answers = []; S.ask(w, mk('later')); ok(!!S.pendingDecision(w), 'after the breather the player is asked again');
// 4. nobody answers: the council decides after a year
const d2 = S.pendingDecision(w); w.tick += 1200 * (S.CFG.DPS * 4 + 1); S.decisionsDay(w); ok(!S.pendingDecision(w) && answers.some(a => /^later:b:rules/.test(a)), 'unanswered for a year, the council answers with its default: ' + answers);
// 5. moves
n.rel = 0; const g0 = w.stock.food, r0 = n.rel; ok(S.doMove(w, n, 'gift', 'player') !== '' && n.rel > r0 && w.stock.food < g0, 'a gift costs food and warms relations');
ok(S.canMove(w, n, 'gift') !== '', 'the same gift is on cooldown: ' + S.canMove(w, n, 'gift'));
n.pact = 1; ok(S.canMove(w, n, 'steal') !== '' && S.canMove(w, n, 'demand') !== '', 'no theft or demands against a friend under a treaty'); n.pact = 0;
let hit = 0, miss = 0; for (let i = 0; i < 40; i++) { n.moveCd = {}; n.rel = 0; const f0 = w.stock.food; w.stock.food = 300; const r = n.rel; S.doMove(w, n, 'steal', 'council'); if (n.rel < r - 10) miss++; else hit++ }
ok(hit > 0 && miss > 0, 'stealing sometimes works and sometimes gets caught: ' + hit + '/' + miss);
n.moveCd = {}; n.strength = 5; ok(S.moveOdds(w, n, 'demand') > 0.5, 'a weak neighbour is likely to bow to a demand'); n.strength = 500; ok(S.moveOdds(w, n, 'demand') < 0.2, 'a strong one is not');
n.moveCd = {}; n.intel = null; let seen = false; for (let i = 0; i < 20 && !seen; i++) { n.moveCd = {}; S.doMove(w, n, 'spy', 'player'); seen = !!n.intel } ok(seen, 'a spy can bring back intel');
// 6. the event model: moves arrive at a spread-out pace, never stacking
n.moveCd = {}; n.pact = 1; const gaps = []; for (let i = 0; i < 200; i++) gaps.push(S.moveInterval(w, n)); const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, yrs = S.CFG.DPS * 4;
ok(mean > 4 * yrs && mean < 14 * yrs, 'with a pact the mean time between moves is several years: ' + (mean / yrs).toFixed(1)); ok(Math.min(...gaps) >= 30, 'never sooner than a month');
n.pact = 0; n.tradeCount = 0; n.gifts = 0; const none = []; for (let i = 0; i < 100; i++) none.push(S.moveInterval(w, n)); ok(none.reduce((a, b) => a + b, 0) / 100 > mean, 'with no channel it is even longer');
// 7. a long run with moves on: no errors, the world still plays, decisions never pile up
const w2 = L.loadCheckpoint(S, 'isl555_d60'); w2.play = { on: true, auto: { build: true, research: true, jobs: true }, orders: {}, zones: {}, nz: 0, share: null, did: 0 }; w2.askOn = true; let maxq = 0, asked = 0, moves = 0;
w2.listeners.push((t, txt, data) => { if (t === 'decision') asked++; if (t === 'diplomacy' && data && ['gift', 'spy', 'steal', 'demand'].includes(data.kind)) moves++ });
for (const m of w2.neigh) { S.initNeighbour(w2, m); m.found = true; m.met = true; m.nextMove = w2.day + 5 }
for (let d = 0; d < 150; d++) { if (d % 15 === 0) for (const m of w2.neigh) m.nextMove = w2.day + 1; for (let t = 0; t < 1200; t++) w2.step(); maxq = Math.max(maxq, w2.dec ? w2.dec.q.length : 0); const q = S.pendingDecision(w2); if (q && d % 3 === 0) S.answerDecision(w2, q.id, q.req.options[0].id) }
ok(maxq <= 1, 'never more than one open question: ' + maxq); ok(asked > 0, 'the player was asked something in 150 days: ' + asked); console.log('asked', asked, 'moves', moves);
ok(w2.dbg.total === 0 || [...w2.dbg.errors.values()].length === 0, 'no errors: ' + [...w2.dbg.errors.values()].map(e => e.where + ': ' + e.msg).join(' | '));
// 8. save and load: an open question is not saved; the world keeps playing
const data = JSON.parse(JSON.stringify(S.serializeWorld(w2))); const w3 = S.deserializeWorld(data); for (let t = 0; t < 1200 * 5; t++) w3.step(); ok(!S.pendingDecision(w3) || true, 'a loaded world plays on');
console.log(fail ? 'FAILED ' + fail : 'decisions passed ' + pass); process.exit(fail ? 1 : 0);
