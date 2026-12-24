/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   achieve.js — v0.50 (#287, #284): achievements and the two lighter victory tiers. No DOM, no random numbers.
   Each achievement is a plain test over what the village already counts (stats totals, tech, space, buildings). One list, per world: w.stats.ach.got is [{ id, day, year }] in the order earned, so a save carries it
   and an old save starts with what it has already earned, quietly (A.seeded). An ordinary one is a small 'achieve' event (the interface shows a toast that never interrupts and can be turned off).
   The two tiers worth a Moment are announced as 'record' events: All knowledge (every technology known) and First to the stars (the village's colony stood alone before any rival's: that Moment is the victory
   event itself, space.js). Second to the stars is its own achievement for the village that came after a rival.
   ========================================================================== */
const achTotal = (w, k) => typeof evTotal === 'function' ? evTotal(w, k) : 0;
const achAfter = (w, k, days) => { const f = w.stats && w.stats.firsts && w.stats.firsts[k]; return !!f && w.day - f.day >= days };       // it happened, and the village is still here some time later
const achMission = (w, id) => !!(w.space && w.space.m && w.space.m[id]);
const achColony = (w, f) => !!(w.space && w.space.colonies && w.space.colonies.some(f));
const ACH = [
  { id: 'pop50', g: 'Growth', name: 'A real village', text: 'Fifty people live here.', test: w => w.pop >= 50 },
  { id: 'pop200', g: 'Growth', name: 'A town', text: 'Two hundred people live here.', test: w => w.pop >= 200 },
  { id: 'pop1000', g: 'Growth', name: 'A city', text: 'A thousand people live here.', test: w => w.pop >= 1000 },
  { id: 'born100', g: 'Growth', name: 'A hundred cradles', text: 'A hundred children have been born.', test: w => achTotal(w, 'born') >= 100 },
  { id: 'age2', g: 'Ages', name: 'Into the Iron Age', text: 'The village learns to work iron.', test: w => typeof techEra === 'function' && w.tech && techEra(w) >= 2 },
  { id: 'age5', g: 'Ages', name: 'The Renaissance', text: 'A new age of learning begins.', test: w => typeof techEra === 'function' && w.tech && techEra(w) >= 5 },
  { id: 'famine', g: 'Hardship', name: 'Through the hungry year', text: 'The village lived through a famine.', test: w => achAfter(w, 'famine', 64) },
  { id: 'plague', g: 'Hardship', name: 'After the sickness', text: 'The village lived through a plague.', test: w => achAfter(w, 'plague', 64) },
  { id: 'brigade', g: 'Hardship', name: 'Water on the flames', text: 'A fire was put out before it took the street.', test: w => achTotal(w, 'fires_fought') >= 1 },
  { id: 'ship', g: 'The wider world', name: 'First keel', text: 'The village builds its first ship.', test: w => achTotal(w, 'ship_built') >= 1 },
  { id: 'bridge', g: 'The wider world', name: 'Across the water', text: 'The first bridge is built.', test: w => achTotal(w, 'bridge') >= 1 },
  { id: 'project', g: 'The wider world', name: 'A great work', text: 'The village finishes a great work.', test: w => achTotal(w, 'project') >= 1 },
  { id: 'ferry', g: 'The wider world', name: 'Ferry service', text: 'The first ferry carries people across the water.', test: w => (w.links || []).some(l => l.kind === 'ferry' && typeof lkDone === 'function' && lkDone(w, l)) },
  { id: 'railway', g: 'The wider world', name: 'The iron road', text: 'The first railway line opens.', test: w => (w.links || []).some(l => l.kind === 'rail' && typeof lkDone === 'function' && lkDone(w, l)) },
  { id: 'commute', g: 'The wider world', name: 'A thousand crossings', text: 'A thousand rides on ferries and trains.', test: w => (w.links || []).reduce((n, l) => n + (l.use || 0), 0) >= 1000 },
  { id: 'people', g: 'The wider world', name: 'Not alone', text: 'The village meets another people.', test: w => achTotal(w, 'voyage') >= 1 || (w.neigh || []).some(n => n.met) },
  { id: 'outpost', g: 'The wider world', name: 'A foothold', text: 'An outpost is founded away from home.', test: w => achTotal(w, 'outpost_founded') >= 1 },
  { id: 'trips', g: 'The wider world', name: 'The trading road', text: 'Ten trading trips have been made.', test: w => achTotal(w, 'trip') >= 10 },
  { id: 'election', g: 'Society', name: 'The first vote', text: 'The village holds an election.', test: w => achTotal(w, 'election') >= 1 },
  { id: 'rocket', g: 'Space', name: 'Up and down', text: 'The first rocket climbs into the upper air.', test: w => achMission(w, 'rocket') },
  { id: 'crew', g: 'Space', name: 'Out of the world', text: 'The first crew rides a rocket into orbit.', test: w => achMission(w, 'crew') },
  { id: 'colony', g: 'Space', name: 'A foothold in the sky', text: 'A colony ship lands on another world.', test: w => achColony(w, c => true) },
  { id: 'find', g: 'Space', name: 'Something out there', text: 'The colony finds something on its new world.', test: w => achColony(w, c => c.disc && c.disc.length > 0) },
  { id: 'alone', g: 'Space', name: 'Standing alone', text: 'A colony runs all five of its systems without help from home.', test: w => achColony(w, c => c.ssEver || c.state === 'self-sufficient') },
  { id: 'first_stars', g: 'Space', tier: true, name: 'First to the stars', text: 'The village’s colony became independent before any rival’s.', test: w => !!(w.space && w.space.mine && !w.space.mine.second) },
  { id: 'second_stars', g: 'Space', name: 'Second to the stars', text: 'The village’s colony became independent, after a rival’s.', test: w => !!(w.space && w.space.mine && w.space.mine.second) },
  { id: 'all_knowledge', g: 'Knowledge', tier: true, name: 'All knowledge', text: 'Every craft and science there is to learn is known.', moment: w => 'A new record: the village knows every technology there is.', test: w => !!(w.tech && typeof TECHS !== 'undefined' && Object.keys(TECHS).every(id => w.tech.known[id])) }
];
const ACH_BY = {}; for (const a of ACH) ACH_BY[a.id] = a;
const achStore = w => { const S = w.stats; if (!S) return null; return S.ach || (S.ach = { v: 1, got: [] }) };
function achieveDay(w) {
  const A = achStore(w); if (!A || w.day % 4 !== 1) return;
  const quiet = !A.seeded && w.day > 12; A.seeded = true;       // a game from before v0.50 starts with what it has already earned, without a flurry of notices
  const have = new Set(A.got.map(g => g.id));
  for (const a of ACH) {
    if (have.has(a.id)) continue; let ok = false; try { ok = !!a.test(w) } catch (e) { ok = false }
    if (!ok) continue;
    A.got.push({ id: a.id, day: w.day, year: w.year }); if (quiet) continue;
    if (a.id === 'all_knowledge') w.emit('record', a.moment(w), { ach: a.id });
    else if (!a.tier && a.id !== 'second_stars') w.emit('achieve', `Achievement: ${a.name}. ${a.text}`, { ach: a.id });
    else w.emit('achieve', `Achievement: ${a.name}. ${a.text}`, { ach: a.id, quiet: true });       // the Moment is the victory itself
  }
}
const achGot = w => (w.stats && w.stats.ach && w.stats.ach.got) || [];
/* lines for an ending report: the tiers the village reached, with the year */
function achTierLines(w) {
  const out = []; for (const g of achGot(w)) { const a = ACH_BY[g.id]; if (a && (a.tier || g.id === 'second_stars')) out.push(`${a.name}, year ${g.year}.`) } return out;
}
