/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   gameover.js — the end of a village (v0.35). Two ways it can end today:
     extinct    no one is left, in play or in the crowd
     collapse   fewer than 5 people for a whole month (32 days), after the first year and a half
   (a third, being absorbed by a rival, comes with the rivals in a later release).
   The sim only records it as w.over; the screen that shows it, and offers to carry on or start again, is in overui.js.
   Carrying on is always allowed: `ack` just means the player has seen it.
   ========================================================================== */
const OVER = { low: 5, days: 32, grace: 48, graceDays: 1 };       // v0.44: when a collapse is due the village gets one more day (graceDays) to be saved by a birth, a return or a newcomer
function gameoverDay(w) {
  if (w.over) return;
  const pop = w.pop;
  if (pop <= 0) { w.over = { kind: 'extinct', day: w.day, year: w.year, last: w.lastGone ? w.lastGone.name : null, lastKey: w.lastGone ? w.lastGone.key : null, lastAge: w.lastGone ? w.lastGone.age : null, lastSeason: w.lastGone ? w.lastGone.season : null, ack: false }; w.emit('event', w.lastGone ? `${w.lastGone.name} was the last. The village is empty.` : 'The village is empty.', { kind: 'gameover' }); return }
  if (w.day < OVER.grace) { w.lowDays = 0; return }
  if (pop < OVER.low) w.lowDays = (w.lowDays || 0) + 1; else { w.lowDays = 0; if (w.graceFrom != null) { w.graceFrom = null; w.emit('event', `The village is saved: ${pop} people now.`, { kind: 'saved' }) } }
  if (w.lowDays >= OVER.days) {
    if (w.graceFrom == null) { w.graceFrom = w.day; w.emit('event', `With ${pop === 1 ? 'one soul' : pop + ' people'} left, the village has one day to find its feet. If no one comes, it ends.`, { kind: 'lastday' }); return }
    if (w.day - w.graceFrom < OVER.graceDays) return;
    const left = w.vills.map(v => v.name);
    w.over = { kind: 'collapse', day: w.day, year: w.year, left, ack: false };
    w.emit('event', `With only ${pop === 1 ? 'one soul' : pop + ' people'} left, ${left.length ? left.join(', ') : 'the village'} can no longer keep the village alive.`, { kind: 'gameover' });
  }
}

/* ==========================================================================
   v0.47 (#337) why a village ended: a deterministic ranking from the record the village already keeps.
   Reads only: the deaths of the last two years by kind (w.dyr), the stock series (4-day samples), the hardship and society event tallies, people who left, the council record.
   No random numbers, nothing is changed. endingCause(w) gives the data (ids and numbers); endingText(cause) turns it into the short lines the ending report shows.
   ========================================================================== */
/* v0.49 (#261): how the last villager went, in one plain sentence: who, how old, and what took them (nothing is invented: it reads the death record) */
function lastVillagerLine(o) {
  if (!o || !o.last) return '';
  const a = { name: o.last, n: o.lastAge == null ? '?' : o.lastAge, s: o.lastSeason != null ? i18n(SEASONS[o.lastSeason]).toLowerCase() : '' };
  const T = {
    age: '{name} was the last, aged {n}, and died of old age in {s}.', starved: '{name} was the last, aged {n}, and died of hunger in {s}.', cold: '{name} was the last, aged {n}, and froze in the {s} cold.',
    wolf: '{name} was the last, aged {n}, and was lost to the wolves in {s}.', fever: '{name} was the last, aged {n}, and died of a fever in {s}.', plague: '{name} was the last, aged {n}, and died of the plague in {s}.',
    sickness: '{name} was the last, aged {n}, and died of illness in {s}.', sea: '{name} was the last, aged {n}, and was lost to the sea in {s}.', fight: '{name} was the last, aged {n}, and died in a fight in {s}.'
  };
  return o.lastKey && T[o.lastKey] && a.s ? i18n(T[o.lastKey], a) : i18n('{name} was the last.', { name: o.last });
}
const CAUSE_IDS = ['famine', 'cold', 'disease', 'war', 'wild', 'exodus', 'strife', 'fire', 'fading', 'absorbed'];
function endingCause(w) {
  const S = typeof ST === 'function' ? ST(w) : null, yr = Math.max(1, w.year), ys = yr > 1 ? [yr - 1, yr] : [yr];
  const d = {}; let died = 0; for (const y of ys) for (const k in DEATH_KINDS) { const c = (w.dyr && w.dyr[y] && w.dyr[y][k]) || 0; d[k] = (d[k] || 0) + c; died += c }
  const ev = (key, yrs) => { const e = S && S.ev && S.ev[key]; if (!e) return 0; let n = 0; for (const y of (yrs || ys)) n += e.y[y - 1] || 0; return n };
  const ser = (id, n) => { const a = S && S.s && S.s[id]; return a ? a.slice(-n) : [] };
  const pops = ser('pop', 24), foods = ser('food', 24), woods = ser('wood', 24), sick = ser('sick', 24);
  const frac = (xs, test) => xs.length ? xs.filter((x, i) => test(x, pops[i] || 1)).length / xs.length : 0;
  const foodLow = frac(foods, (f, p) => f < Math.max(2, p * 0.5)), woodLow = frac(woods, (f, p) => f < Math.max(1, p * 0.3));
  const left = ev('left'), born = ev('born'), share = k => died ? (d[k] || 0) / died : 0, unnatural = died - (d.age || 0);
  const sc = {};
  sc.famine = 60 * share('starved') + 40 * foodLow + 8 * Math.min(3, ev('famine'));
  sc.cold = 70 * share('cold') + 30 * woodLow * (share('cold') > 0 ? 1 : 0.3) + 4 * Math.min(2, ev('harsh_winter'));
  sc.disease = 80 * (share('fever') + share('plague') + share('sickness')) + (sick.length && Math.max(...sick) > 0 ? 8 : 0) + 6 * Math.min(2, ev('plague'));
  sc.war = 75 * share('fight') + 6 * Math.min(2, ev('civil_strife') + ev('raid'));
  sc.wild = 60 * (share('wolf') + share('sea'));
  sc.exodus = (left + died) ? 70 * left / (left + died) : 0;
  sc.strife = 12 * Math.min(3, ev('coup') + ev('uprising') + ev('civil_strife') + ev('secession'));
  sc.fire = 8 * Math.min(4, ev('fire') + ev('collapse'));
  sc.fading = (died ? 55 * (d.age || 0) / died : 25) + (born <= 1 ? 35 : born <= 3 ? 15 : 0);
  if (w.over && w.over.kind === 'absorbed') sc.absorbed = 200;
  const rank = CAUSE_IDS.filter(id => sc[id] > 0).map(id => ({ id, score: Math.round(sc[id] * 10) / 10 })).sort((a, b) => b.score - a.score || CAUSE_IDS.indexOf(a.id) - CAUSE_IDS.indexOf(b.id));
  if (!rank.length) rank.push({ id: 'fading', score: 1 });
  // the turning point: the day the population peaked, as the series saw it
  let turn = null; const P = S && S.s && S.s.pop, D = S && S.days; if (P && D && P.length) { let bi = 0; P.forEach((v, i) => { if (v >= P[bi]) bi = i }); turn = { day: D[bi], year: Math.floor((D[bi] - 1) / (CFG.DPS * 4)) + 1, pop: Math.round(P[bi]) } }
  const rec = typeof councilRecord === 'function' ? councilRecord(w) : null;
  return { primary: rank[0], others: rank.slice(1, 3).filter(r => r.score >= 10), rank, died, unnatural, deaths: d, left, born, foodLow: Math.round(foodLow * 100) / 100, woodLow: Math.round(woodLow * 100) / 100, turning: turn, orders: ev('concern_response', ys), critical: ev('concern_critical', ys), council: rec ? { total: rec.total, bad: rec.n && rec.n.bad || 0, open: rec.open || 0 } : null };
}
/* the lines: a title, one line saying what happened, and what could have been done (never blaming; only things the village could really have done) */
function endingText(c) {
  const n = (k) => c.deaths[k] || 0, T = {
    famine: [i18n('Famine'), i18n('Food ran short: {n} died of hunger in the last two years, and the stores were low for much of that time.', { n: n('starved') }), i18n('Fields, a storehouse and rationing in good time, and sending more hands to the fields, would have bought time.')],
    cold: [i18n('The cold'), i18n('The winters were too hard: {n} froze, and firewood ran low.', { n: n('cold') }), i18n('Stocking firewood before winter, building warm homes and a woodcutter or two would have kept them alive.')],
    disease: [i18n('Sickness'), i18n('Illness took {n} people in the last two years.', { n: n('fever') + n('plague') + n('sickness') }), i18n('Quarantine, medicine, clean water and full stores to help the weak recover would have saved many.')],
    war: [i18n('War and raids'), i18n('Fighting took {n} lives in the last two years.', { n: n('fight') }), i18n('A watch, a watchtower and barracks, the muster order, or buying peace with the neighbour could have turned it.')],
    wild: [i18n('Wild beasts and the sea'), i18n('Wolves, bears and the sea took {n} people.', { n: n('wolf') + n('sea') }), i18n('Hunting the packs, a stronger watch and fewer voyages in storm seasons would have saved them.')],
    exodus: [i18n('People left'), i18n('{n} people left the village in the last two years, more than died.', { n: c.left }), i18n('Better homes, full stores and a calmer council might have made them stay.')],
    strife: [i18n('Strife'), i18n('Quarrels, uprisings and splits tore the village apart.'), i18n('Reconciling the factions and easing the laws early could have kept the village together.')],
    fire: [i18n('Fire and ruin'), i18n('Fires and collapses wore the village down.'), i18n('A fire watch, a brigade and keeping the buildings repaired could have saved the homes.')],
    fading: [i18n('Fading away'), i18n('Too few children were born to replace the old, and the village slowly emptied.'), i18n('More homes, food in the stores and a council that encouraged families would have helped.')],
    absorbed: [i18n('Absorbed by a rival'), i18n('A stronger neighbour took the village.'), i18n('Tribute, an alliance, a stronger watch or an appeal to a third people could have held it off.')]
  };
  const lines = id => T[id] || T.fading, p = lines(c.primary.id);
  return { title: p[0], what: p[1], could: p[2], also: c.others.map(o => lines(o.id)[0]) };
}
