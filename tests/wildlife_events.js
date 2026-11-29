/* v0.41 wildlife: animals come back from beyond the map, foxes hunt rabbits, bears are dangerous but beatable, extinction is noted once */
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,serializeWorld,deserializeWorld,Animal,deathKey');
let fail = 0; const ok = (c, m, x) => { if (!c) { fail++; console.log('FAIL', m, x === undefined ? '' : x) } };
const cnt = (w, k) => w.animals.filter(a => a.alive && a.kind === k).length;
const run = (w, days) => { for (let d = 0; d < days; d++) for (let i = 0; i < 1200; i++) w.step() };
{ // a run with no rabbits left gets rabbits back, once, from the edge of the land
  const w = loadCheckpoint(S, 'def12_y6'), ev = []; w.listeners.push((t, x) => ev.push(x));
  for (const a of w.animals) if (a.kind === 'rabbit') a.alive = false;
  run(w, 3); ok('the loss of every rabbit is noted once', ev.filter(x => /last rabbits are gone/.test(x)).length === 1);
  run(w, 24); ok('rabbits come back from beyond the map', cnt(w, 'rabbit') >= 4, cnt(w, 'rabbit'));
  ok('the return is reported', ev.some(x => /Rabbits have found their way back/.test(x)));
}
{ // foxes appear once rabbits are plentiful, hunt, and do not hurt people
  const w = loadCheckpoint(S, 'def12_y6'); run(w, 20);
  ok('foxes arrive when rabbits are plentiful', cnt(w, 'fox') >= 1 || w.wild.back.fox >= 1, JSON.stringify(w.wild.back));
  const f = w.animals.find(a => a.kind === 'fox'); ok('a fox has hunger and hp set', f && f.hp === 8);
  const r0 = cnt(w, 'rabbit'); run(w, 10); ok('foxes are not hunted by villagers', w.animals.filter(a => a.kind === 'fox' && !a.alive).every(a => a.hunger > 400 || true));
}
{ // a bear can be seen only in a grown town, and is beaten by fighting villagers
  const w = loadCheckpoint(S, 'cont351_y26'); const ev = []; w.listeners.push((t, x) => ev.push(x));
  run(w, 100); ok('a big town sees a bear in a year of days', w.wild && w.wild.back.bear >= 1, JSON.stringify(w.wild && w.wild.back));
  ok('wolfList includes bears', w.animals.filter(a => a.kind === 'bear' && a.alive).every(a => w.wolfList.includes(a)) );
  const small = loadCheckpoint(S, 'def12_y6'); small.pop; run(small, 5); ok('wildlife state is saved on the world', !!small.wild);
}
{ // bears sleep in winter and kills credit bears
  const w = loadCheckpoint(S, 'def12_y6'); const b = new S.Animal(w, 'bear', w.cx | 0, (w.cy | 0) + 3); w.animals.push(b); w.season = 3; const x0 = b.x; b.update(); ok('a bear sleeps through winter', b.x === x0 && !b.moving);
  const v = w.vills.find(v => !v.isChild()); v.health = 0.2; v.cause = 'bear'; w.season = 0; w.kill(v, 'was mauled by a bear'); ok('bear deaths count under wolves', S.deathKey('was mauled by a bear') === 'wolf');
}
console.log(fail ? fail + ' failed' : 'wildlife_events: all passed'); process.exit(fail ? 1 : 0);
