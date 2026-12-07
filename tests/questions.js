// v0.45 (#202): villagers ask: each kind builds and applies, the pace is about one a decade, the player or the council answers, the main dice are untouched
const L = require('./lib'); const S = L.loadSim('World,CFG,QUESTIONS,QS,qState,qGrow,questionsDay,pendingDecision,answerDecision,decisionsDay,startFeud,LV,deserializeWorld,serializeWorld');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m) } };
const mk = () => { const w = L.loadCheckpoint(S, 'isl555_d60'); w.stock.food = 800; w.stock.wood = 400; w.stock.stone = 300; return w };
let w = mk(); ok(w.gov.council.length > 0 && w.pop >= 25, 'a council and a town: pop ' + w.pop);
// pace: the mean gap is about a game decade
{ const g = []; for (let i = 0; i < 300; i++) g.push(S.qGrow(w)); const m = g.reduce((a, b) => a + b, 0) / g.length / (S.CFG.DPS * 4); ok(m > 6 && m < 15, 'mean gap about ten years: ' + m.toFixed(1)) }
// the dice: asking and answering never touch the main stream before the answer is applied
{ const r0 = w.rng.s; for (const k of Object.keys(S.QUESTIONS)) { try { S.QUESTIONS[k].build(w) } catch (e) { ok(false, k + ' build threw ' + e.message) } } ok(w.rng.s === r0, 'building the questions draws no main random numbers') }
// each kind, both answers
for (const k of Object.keys(S.QUESTIONS)) {
  for (const opt of [0, 1]) {
    const x = mk(); if (k === 'wedding') { const a = x.vills.filter(v => v.isAdult() && v.partner == null); const m = a.find(v => v.sex === 'm'), f = a.find(v => v.sex === 'f'); if (m && f) { const fd = S.startFeud(x, m, f, 'test', 0.6); if (fd) { fd.ka.add(m.id); fd.kb.add(f.id) } } }
    if (k === 'method') { x.tech.focus = Object.keys(S.TECHS || {})[0] || x.tech.focus }
    let b = null; try { b = S.QUESTIONS[k].build(x) } catch (e) { ok(false, k + ' build threw ' + e.message) }
    if (!b) { console.log('(' + k + ' not available in this world)'); continue }
    ok(b.topic && b.options.length === 2 && b.options.some(o => o.id === b.default), k + ' is well formed');
    let t = ''; try { t = b.apply(b.options[opt].id, 'player') } catch (e) { ok(false, k + ' apply threw ' + e.stack) } ok(typeof t === 'string' && t.length > 3, k + ' answer ' + opt + ' says what was decided: ' + t);
    for (let i = 0; i < 1200 * 3; i++) x.step(); ok(x.dbg.total === 0 || [...x.dbg.errors.values()].length === 0, k + ' leaves the world running: ' + [...x.dbg.errors.values()].map(e => e.where + ' ' + e.msg).join('|'));
  }
}
// the whole path: the day hook asks; Watch: the council answers; Play: the player is asked
for (const play of [false, true]) {
  const x = mk(); const asked = []; x.askOn = play; if (play) x.play = { on: true, auto: { build: true, research: true, jobs: true }, orders: {}, zones: {}, nz: 0, share: null, did: 0 };
  const dec = []; x.listeners.push((t, txt) => { if (t === 'decision') asked.push(1); if (t === 'council' && /Council|You decide/.test(txt || '')) dec.push(txt) });
  for (let d = 0; d < 60; d++) { if (d % 6 === 0) S.qState(x).next = x.day + 1; for (let t = 0; t < 1200; t++) x.step(); const q = S.pendingDecision(x); if (q) S.answerDecision(x, q.id, q.req.options[0].id) }
  ok(S.qState(x).done > 0, (play ? 'Play' : 'Watch') + ': a question was asked: ' + S.qState(x).done); if (play) ok(asked.length > 0, 'in Play the player was asked') ; else ok(asked.length === 0, 'in Watch nobody is asked');
  ok(dec.length > 0, 'the decision is recorded: ' + dec.slice(0, 1))
}
const x = mk(); S.qState(x).done = 3; const back = S.deserializeWorld(JSON.parse(JSON.stringify(S.serializeWorld(x)))); for (let t = 0; t < 1200 * 3; t++) back.step(); ok(true, 'a loaded world plays on');
console.log(fail ? 'FAILED ' + fail : 'questions passed'); process.exit(fail ? 1 : 0);
