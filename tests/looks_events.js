// v0.41 look follows the age: the variant table is complete and ordered, a building keeps the look of the age it was built in, the new works exist and act, seams for iron, clay and gas
const { loadSim, loadCheckpoint } = require('./lib');
const S = loadSim('World,CFG,serializeWorld,deserializeWorld,AGE_LOOK,BUILD_LOOK,variantOf,eraBuilt,ageHaze,PROJECTS,projBuilt,projAvailable,EN,matOf,matCost,matUse,ENERGY,depositInfo,depositText,addSeams,makeBp,AGES,TECHS,scienceDay,CUL,powerCount');
let fail = 0; const ok = (c, m, x) => { if (!c) { fail++; console.log('FAIL', m, x === undefined ? '' : x) } };
{ // the table
  ok(S.AGE_LOOK.length === S.AGES.length, 'a palette for each age', S.AGE_LOOK.length + ' vs ' + S.AGES.length);
  ok(S.AGE_LOOK.every((a, i) => a.name === S.AGES[i] && a.haze.length === 4 && a.haze[3] > 0 && a.haze[3] < 0.1), 'palettes are named for the ages and the haze is faint');
  for (const t in S.BUILD_LOOK) { const rows = S.BUILD_LOOK[t]; ok(rows.every((r, i) => i === 0 || r[0] > rows[i - 1][0]), t + ' variants rise with the age'); ok(rows.every(r => r[0] >= 0 && r[0] < S.AGES.length), t + ' ages in range') }
  ok(S.variantOf('workshop', 0) === 'timber' && S.variantOf('workshop', 3) === 'stone' && S.variantOf('workshop', 7) === 'factory' && S.variantOf('workshop', 10) === 'works', 'workshop variants by age');
  ok(S.variantOf('power', 2) === 'steam' && S.variantOf('power', 9) === 'plant' && S.variantOf('power', 10) === 'modern', 'power station variants by age');
  ok(S.variantOf('airport', 8) === 'airfield' && S.variantOf('datacentre', 10) === 'campus' && S.variantOf('nothing', 4) === '', 'new works and unknown types');
}
{ // keeps the look of its age
  const w = loadCheckpoint(S, 'def31_d70'); const b = [...w.buildings.values()].find(b => b.type === 'workshop' || b.type === 'tavern' || b.type === 'store');
  ok(b && b.builtEra !== undefined, 'a building records the age it was built in'); const e0 = S.eraBuilt(w, b); w.tech.known.electricity = 1; w.tech.known.computers = 1; ok(S.eraBuilt(w, b) === e0, 'learning more does not change an old building'); delete b.builtEra; delete b.era; ok(S.eraBuilt(w, b) >= 0, 'an old save falls back');
}
{ // the new works
  ok(S.PROJECTS.airport && S.PROJECTS.datacentre, 'airport and data centre are great works'); ok(S.PROJECTS.airport.tech === 'aviation' && S.PROJECTS.datacentre.tech === 'internet', 'gated by their techs');
  const w = loadCheckpoint(S, 'cont351_y26'); for (const id of ['aviation', 'internet']) w.tech.known[id] = 1; w.proj = w.proj || { done: {}, active: null, cooldown: 0 };
  S.CUL(w); w.tech.focus = Object.keys(S.TECHS || {}).find(id => !w.tech.known[id]) || null; const T = require('./lib'); // research focus: any tech not yet known
  const pts = () => { const x = loadCheckpoint(S, 'cont351_y26'); x.tech.focus = w.tech.focus || Object.keys(x.tech.known)[0]; x.day; x.tick += 1200 * (4 - (x.day % 4)); x.tech.points = 0; if (!x.energy) S.EN(x); return x };
  const a = pts(), b = pts(); b.proj.done.datacentre = true; if (b.energy) b.energy.sup = 1; S.scienceDay(a); S.scienceDay(b); ok(b.tech.points > a.tech.points || !a.tech.focus, 'a data centre adds to the research in hand', a.tech.points + ' vs ' + b.tech.points);
}
{ // seams: a finite amount of iron, clay and gas; an old save gets them
  const w = loadCheckpoint(S, 'cont351_y26'); const E = S.EN(w); ok(E.iron.total > 0 && E.clay.total > 0 && E.gas.total > 0, 'three new seams', JSON.stringify([E.iron.total, E.clay.total, E.gas.total]));
  const w2 = loadCheckpoint(S, 'def31_d70'); delete (w2.energy || {}).clay; ok(S.EN(w2).clay.left > 0, 'an older save gets seams when asked');
  const c0 = E.clay.left, i0 = E.iron.left; S.matUse(w, 'upgrade', 3); S.matUse(w, 'house', 6); S.matUse(w, 'power', 0); ok(E.clay.left === c0 - S.ENERGY.use.clay, 'a brick home takes clay'); ok(E.iron.left === i0, 'v0.42: iron things no longer dig the seam directly'); { const keep = w.stock.metal || 0, m0 = (w.stock.metal = 100); S.matUse(w, 'power', 0); ok(w.stock.metal < m0, 'a steel home and a power station a power station takes refined metal from the stores'); w.stock.metal = keep };
  S.matUse(w, 'house', 1); S.matUse(w, 'house', 2); ok(E.clay.left === c0 - S.ENERGY.use.clay, 'timber and stone homes take none');
  const base = { wood: 4, stone: 12 }; ok(S.matCost(w, 'upgrade', 4, base).stone === 12, 'clay in the ground: the price is unchanged'); E.clay.left = 0; ok(S.matCost(w, 'upgrade', 4, base).stone === 18, 'clay gone: half as much stone again'); ok(S.matCost(w, 'upgrade', 2, base).stone === 12, 'stone homes are not touched by clay');
  E.iron.left = 0; ok(S.matCost(w, 'power', 0, { wood: 30, stone: 40 }).stone === 60, 'iron gone: a power station costs half again'); ok(S.matCost(w, 'house', 7, { wood: 5, stone: 0 }).stone === 2, 'a home with no stone cost still pays a little');
  const info = S.depositInfo(w); E.gas.left = E.gas.total - 10; const info2 = S.depositInfo(w); ok(['gas', 'clay', 'iron'].every(k => info2.some(d => d.id === k)), 'all three show on the cards once touched', info2.map(d => d.id).join());
  ok(/Clay left in the ground: 0/.test(S.depositText(w, 'clay')), 'the text says what is left', S.depositText(w, 'clay'));
}
{ // gas is a backup fuel: stations burn it after coal and oil
  const w = loadCheckpoint(S, 'cont351_y26'); const E = S.EN(w); w.tech.known.electricity = 1; E.coal.left = 0; E.coal.stock = 0; E.oil.left = 0; E.oil.stock = 0; E.gas.stock = 5;
  if (S.powerCount(w) > 0) { for (let i = 0; i < 1200 * 3; i++) w.step(); ok(E.gas.left < E.gas.total, 'gas is dug when the others are gone', E.gas.left + '/' + E.gas.total) } else ok(true, 'no stations in this save');
}
console.log(fail ? fail + ' failed' : 'looks_events: all passed'); process.exit(fail ? 1 : 0);
