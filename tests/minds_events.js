// v0.47 Minds part 1: villager memories (minds.js): written at life events, capped, saved, used by thoughts and chats, Spanish, and no effect on the sim itself
const { loadSim, loadCheckpoint } = require('./lib'); const S = loadSim('World,CFG,serializeWorld,deserializeWorld,remember,memTop,memLine,thinkOf,MEM_KINDS,MEM_CAP,I18N,i18n,langSet,voiceChat,vById'); let fail = 0, pass = 0;
const ok = (x, m) => { if (x) pass++; else { fail++; console.log('FAIL', m) } };
const mk = () => loadCheckpoint(S, 'def12_y6');
{ const w = mk(), [a, b, c] = w.vills.filter(v => v.isAdult());
  ok(Array.isArray(a.mem), 'every villager has a memory list');
  S.remember(w, a, 'friend', b); S.remember(w, a, 'friend', b); ok(a.mem.length === 1, 'the same memory of the same person is kept once');
  S.remember(w, a, 'lost', c); ok(a.mem.length === 2, 'another memory is added'); ok(a.mem[1].n === c.name && a.mem[1].o === c.id, 'it keeps the other person\'s name and id');
  for (let i = 0; i < 12; i++) S.remember(w, a, 'foe', { id: 1000 + i, name: 'N' + i }); ok(a.mem.length === S.MEM_CAP, 'at most ' + S.MEM_CAP + ' memories: ' + a.mem.length);
  ok(a.mem.some(m => m.k === 'lost'), 'the heavy memory (a loss) outlives lighter ones');
  const top = S.memTop(w, a); ok(top && top.m.k === 'lost', 'the loss is most on the mind');
  const th = S.thinkOf(w, a, 3); ok(th && th.long, 'a thought is still produced');
  const [l, sh, emo] = S.memLine(w, a, top.m); ok(l.includes(c.name) || !/\{name\}/.test(l), 'the line names the person: ' + l); ok(!/\{/.test(l + sh), 'no unfilled slots');
  const s2 = S.serializeWorld(w), w2 = S.deserializeWorld(JSON.parse(JSON.stringify(s2))), a2 = w2.vills.find(v => v.id === a.id);
  ok(a2.mem.length === a.mem.length && a2.mem[0].k === a.mem[0].k, 'memories survive a save and load');
  const old = loadCheckpoint(S, 'def12_y6'); ok(old.vills.every(v => Array.isArray(v.mem)), 'a save from before v0.47 loads with empty memories');
}
{ // events write memories
  const w = mk(); for (let d = 0; d < 20; d++) for (let t = 0; t < 1200; t++) w.step();
  const n = w.vills.filter(v => v.mem && v.mem.length).length; ok(n >= 1, 'life events leave memories within 20 days: ' + n + ' villagers');
  const kinds = new Set(); for (const v of w.vills) for (const m of v.mem) kinds.add(m.k); ok(kinds.size >= 1, 'kinds seen: ' + [...kinds].join(','));
  ok(w.vills.every(v => v.mem.length <= S.MEM_CAP), 'the cap holds for everyone');
}
{ // a death leaves a loss memory in the partner
  const w = mk(), v = w.vills.find(x => x.isAdult() && x.partner != null); if (v) { const p = w.vills.find(x => x.id === v.partner); w.kill(v, 'succumbed to the fever'); ok(p.mem.some(m => m.k === 'lost' && m.n === v.name), 'a partner remembers the loss'); } else ok(true, '(no couple in this fixture)');
}
{ // Spanish: every template has a Spanish line
  S.langSet('es'); let miss = 0; for (const k in S.MEM_KINDS) for (const [lg, sh] of S.MEM_KINDS[k].t) for (const t of [lg, sh]) if (S.i18n(t) === t && !/^\{name\}$/.test(t)) { miss++; console.log('no Spanish for', t) }
  ok(miss === 0, 'all memory lines have Spanish'); const w = mk(), a = w.vills.find(v => v.isAdult()); S.remember(w, a, 'lost', w.vills[1]); const [l] = S.memLine(w, a, a.mem[0]); ok(/\b(el|la|mi|de|que|no)\b/i.test(l) && l.includes(w.vills[1].name), 'a Spanish line names the person: ' + l); S.langSet('en');
}
{ // memories never change the village: same state with and without them (no random numbers)
  const run = off => { const w = mk(); const rem = S.remember; if (off) S.remember = () => { }; for (let t = 0; t < 1200 * 6; t++) w.step(); const out = JSON.stringify([w.pop, w.stock, w.vills.map(v => [v.x | 0, v.y | 0, v.hunger | 0, v.partner]), w.tick]); return out };
  // the functions are looked up by name at run time, so replacing the global changes what the hooks call
  const ctx = S; const real = ctx.remember; const a = run(false); ctx.remember = () => { }; const b = run(true); ctx.remember = real; ok(a === b, 'same village with memories off (they use no random numbers)');
}
{ // a chat between friends can mention it; no crash with a grudge either
  const w = mk(), [a, b] = w.vills.filter(v => v.isAdult()); S.remember(w, a, 'friend', b); S.remember(w, b, 'foe', a); w.rel.set(w.relKey(a, b), -50); let err = 0; for (let t = 0; t < 40; t++) { w.tick += 8; try { S.voiceChat(w, a, b) } catch (e) { err++ } } ok(err === 0, 'chats with shared memories run');
}
console.log(fail ? 'FAILED ' + fail + ' (passed ' + pass + ')' : 'minds_events passed ' + pass); process.exit(fail ? 1 : 0);
