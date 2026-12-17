/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   treasury.js (v0.41): what the village's coins pay for.
   Until v0.40 coins came in from trade and went out on a few deals; nothing was spent on the town itself. Now the treasury has books
   and a budget, all plain data in w.econ.budget (so it saves, tests and replays like the rest):
     income   tax on households (the tax policy sets the rate), the tax on trade, stall fees, the crowd's services, dues and estates
     wages    guards and scholars are paid from the treasury; paid well they work better, unpaid they work worse
     relief   in a famine the treasury buys food from outside, so people do not starve with coins in the chest
     works    a share of each day's income is set aside for public works: paved roads, wells, walls and festivals
   The council sets the budget each season (Watch). In Play the player sets it (the switch "Treasury" in Play; first time in Play the
   council hands it over). Every coin that comes in or goes out is booked by kind, this year and last year, for the Treasury card.
   Nothing here uses a random number, so a run with the same seed stays the same.
   ========================================================================== */
const TREAS = { head: 0.1, wageGuard: 0.8, wageScholar: 0.9, crowdGuard: 0.02, crowdScholar: 0.015, meetEvery: 16, workEvery: 6, maxWells: 8, maxWalls: 4, houses: 8, famine: 0.3, fest: 8 };
const BUDGETS = {
  balanced: { name: 'Balanced', works: 0.3, wages: 'full', relief: 'on', blurb: 'a third of each day\'s income to public works, full wages, relief when food runs low' },
  works: { name: 'Public works first', works: 0.5, wages: 'half', relief: 'on', blurb: 'half the income to public works, half wages, relief when food runs low' },
  wages: { name: 'Pay well', works: 0.15, wages: 'full', relief: 'on', blurb: 'full wages for the watch and the scholars, little for works' },
  frugal: { name: 'Save up', works: 0.1, wages: 'half', relief: 'famine', blurb: 'keep the chest full: half wages, almost nothing for works, relief only in a real famine' }
};
const WORKS = {
  roads: { name: 'Paved roads', base: 30, tech: ['masonry', 'roads'], what: 'the worn paths are paved and surfaced faster for a while' },
  wells: { name: 'A well', base: 40, tech: [], what: 'everyday illness falls a little', cap: 'maxWells' },
  walls: { name: 'Walls', base: 70, tech: ['masonry'], what: 'wolves and raiders find the village harder to bother', cap: 'maxWalls' },
  festival: { name: 'A festival', base: 25, tech: [], what: 'a feast, and a lift in mood' }
};
const INCOME_KINDS = { people: 'Household tax', trade: 'Tax on trade', market: 'Stall fees', services: 'Crowd services', dues: 'Dues and estates', other: 'Other' };
const SPEND_KINDS = { wages: 'Wages', relief: 'Famine relief', works: 'Public works', deals: 'Deals and lessons', other: 'Other' };

function budgetOf(w) {
  const E = w.econ; if (!E) return null;
  return E.budget || (E.budget = { preset: 'balanced', works: BUDGETS.balanced.works, wages: 'full', relief: 'on', focus: 'auto', pot: 0, next: 0, nextWork: 0, arrears: 0, lastFeast: -99, lastRelief: -99, wells: 0, walls: 0, roadUntil: -1, snap: E.treasury, yr: null, prev: null, log: [], set: 0, by: 'rules', perDay: 0 });
}
/* the books: this year's and last year's income and spending by kind, rolled over on the new year */
function booksOf(w) {
  const B = budgetOf(w), y = w.year;
  if (!B.yr || B.yr.y !== y) { if (B.yr) B.prev = B.yr; B.yr = { y, in: {}, out: {} } }
  return B.yr;
}
function treasuryIn(w, kind, x) {
  const E = w.econ; if (!E || !(x > 0)) return 0; E.treasury += x; const B = budgetOf(w), K = booksOf(w); K.in[kind] = (K.in[kind] || 0) + x; B.cr = (B.cr || 0) + x; return x;
}
function treasuryOut(w, kind, x) {
  const E = w.econ; if (!E || !(x > 0)) return 0; const paid = Math.min(E.treasury, x); E.treasury -= paid; const B = budgetOf(w), K = booksOf(w); K.out[kind] = (K.out[kind] || 0) + paid; B.db = (B.db || 0) + paid; return paid;
}
/* coins that came or went at a place that does not book them (older code paths): booked as "other" once a day so the card's totals match the chest */
function reconcile(w) {
  const E = w.econ, B = budgetOf(w), K = booksOf(w), booked = (B.cr || 0) - (B.db || 0), diff = E.treasury - B.snap - booked;
  if (diff > 0.001) K.in.other = (K.in.other || 0) + diff; else if (diff < -0.001) K.out.other = (K.out.other || 0) - diff;
  B.snap = E.treasury; B.cr = 0; B.db = 0;
}
const sumOf = o => Object.values(o || {}).reduce((a, b) => a + b, 0);

/* ---------- income, wages, relief ---------- */
function peopleTax(w) { return TREAS.head * w.houses().length * (taxRate(w) / 0.25) }
const guardsAndScholars = w => {
  let g = 0, s = 0; for (const v of w.vills) { if (!v.alive || !v.isAdult()) continue; const t = v.trade, u = v.side; if (t === 'guard' || u === 'guard') g++; else if (t === 'scholar' || u === 'scholar' || t === 'teacher' || u === 'teacher') s++ }
  const sv = w.crowd && w.crowd.workers ? w.crowd.workers.serve : 0;
  return { g, s, cg: w.has('watchtowers') ? sv * TREAS.crowdGuard : 0, cs: w.has('libraries') ? sv * TREAS.crowdScholar : 0 };
};
const wageRate = B => B.wages === 'full' ? 1 : B.wages === 'half' ? 0.5 : 0;
function wagesDue(w) { const B = budgetOf(w), n = guardsAndScholars(w); return (n.g * TREAS.wageGuard + n.s * TREAS.wageScholar + n.cg * TREAS.wageGuard + n.cs * TREAS.wageScholar) * wageRate(B) }
/* how well the paid workers work: full pay lifts them, no pay (or pay behind) slows them; every other trade is unchanged */
function wageMul(w, id) {
  if (id !== 'guard' && id !== 'scholar' && id !== 'teacher') return 1; const B = w.econ && w.econ.budget; if (!B || !w.has('coinage')) return 1;
  if (B.arrears >= 3 || B.wages === 'none') return 0.85; return B.wages === 'full' ? 1.15 : 1;
}
function payWages(w) {
  const B = budgetOf(w), due = wagesDue(w); if (due <= 0) { B.arrears = Math.max(0, B.arrears - 1); return }
  const paid = treasuryOut(w, 'wages', due); B.arrears = paid < due * 0.999 ? B.arrears + 1 : 0;
  const n = guardsAndScholars(w), mine = n.g + n.s, share = (n.g * TREAS.wageGuard + n.s * TREAS.wageScholar) / Math.max(0.001, n.g * TREAS.wageGuard + n.s * TREAS.wageScholar + n.cg * TREAS.wageGuard + n.cs * TREAS.wageScholar);
  if (mine && paid > 0) { const each = paid * share / mine; for (const v of w.vills) { if (!v.alive || !v.isAdult()) continue; const t = v.trade, u = v.side; if (t === 'guard' || u === 'guard' || t === 'scholar' || u === 'scholar' || t === 'teacher' || u === 'teacher') { v.coins = (v.coins || 0) + each; v.earned = (v.earned || 0) + each } } }
  if (B.arrears === 3) w.emit('treasury', 'The treasury is behind with the wages of the watch and the scholars, and they are working less.', { kind: 'arrears' });
}
function relief(w) {
  const B = budgetOf(w), E = w.econ; if (B.relief === 'off' || !w.of('market').length && !w.has('trade')) return;
  const { tgt } = resourceTargets(w), have = w.stock.food + (w.inbound ? w.inbound.food || 0 : 0), line = (B.relief === 'famine' ? TREAS.famine * 0.4 : TREAS.famine) * tgt.food;
  if (have >= line || E.treasury < 8) return;
  const price = E.prices.food * 1.3, buy = Math.min(Math.ceil(0.2 * tgt.food), Math.floor(E.treasury * 0.6 / price), Math.ceil(line - have)); if (buy < 3) return;
  const paid = treasuryOut(w, 'relief', buy * price), got = Math.floor(paid / price); if (got < 1) return; w.stock.food = Math.min(w.capOf('food') + 40, w.stock.food + got);
  if (w.day - B.lastRelief >= TREAS.fest) w.emit('treasury', `The treasury buys ${got} food from outside for ${Math.round(paid)} coins: stores were low.`, { kind: 'relief', got });
  B.lastRelief = w.day; B.reliefTotal = (B.reliefTotal || 0) + got;
}

/* ---------- public works ---------- */
const worksCost = (w, k) => Math.round(WORKS[k].base * (1 + Math.sqrt(w.houses().length) / 3));      // grows with the town, but slower than the town's income
function worksAllowed(w, k) {
  const B = budgetOf(w), W = WORKS[k]; if (W.tech.length && !W.tech.some(t => w.has(t))) return false;
  if (k === 'wells' && B.wells >= TREAS.maxWells) return false; if (k === 'walls' && B.walls >= TREAS.maxWalls) return false; if (k === 'festival' && w.day - B.lastFeast < TREAS.fest) return false; return true;
}
/* how much each kind of work is wanted right now, 0 to 1: used when the focus is automatic */
function worksNeed(w, k) {
  const B = budgetOf(w), houses = w.houses().length, mood = w.vills.length ? w.vills.reduce((s, v) => s + v.mood, 0) / w.vills.length : 60;
  if (k === 'festival') return clamp((62 - mood) / 30, 0, 1) * 0.9;
  if (k === 'walls') return clamp(0.15 + 0.3 * lesson(w, 'wolves') + 0.4 * lesson(w, 'raids') - 0.2 * B.walls, 0, 1);
  if (k === 'wells') return clamp(0.2 + houses / 60 - 0.1 * B.wells, 0, 1);
  return clamp(0.25 + houses / 120, 0, 1) * (w.day < B.roadUntil ? 0.3 : 1);
}
function doWorks(w, k) {
  const B = budgetOf(w), cost = worksCost(w, k), paid = treasuryOut(w, 'works', cost); B.pot = Math.max(0, B.pot - paid);
  if (k === 'roads') B.roadUntil = w.day + 8; else if (k === 'wells') B.wells++; else if (k === 'walls') B.walls++;
  else { B.lastFeast = w.day; w.forceFeast = true; for (const v of w.vills) if (v.alive) v.mood = Math.min(100, v.mood + 3) }
  B.log.unshift({ day: w.day, kind: k, cost: Math.round(paid) }); if (B.log.length > 12) B.log.pop();
  w.emit('treasury', `Public works: ${WORKS[k].name.toLowerCase()} (${Math.round(paid)} coins). ${WORKS[k].what.charAt(0).toUpperCase() + WORKS[k].what.slice(1)}.`, { kind: 'works', work: k });
}
function worksDay(w) {
  const B = budgetOf(w); if (w.day < B.nextWork) return; B.nextWork = w.day + TREAS.workEvery;
  if (typeof ordersOf === 'function' && ordersOf(w).save) return;       // v0.51 (#306): "Save for the colony": nothing goes into public works while the order stands
  const opts = Object.keys(WORKS).filter(k => worksAllowed(w, k)); if (!opts.length) return;
  const pick = B.focus !== 'auto' && opts.includes(B.focus) ? B.focus : opts.slice().sort((a, b) => worksNeed(w, b) - worksNeed(w, a) || (a < b ? -1 : 1))[0], cost = worksCost(w, pick);
  if (B.pot >= cost && w.econ.treasury >= cost) doWorks(w, pick);
}
/* the roads hook: while a paving works runs, the village paves and surfaces faster (city.js asks) */
const treasuryRoads = w => !!(w.econ && w.econ.budget && w.day < w.econ.budget.roadUntil);
const wellsMul = w => w.econ && w.econ.budget ? 1 - Math.min(0.4, 0.04 * w.econ.budget.wells) : 1;
const wallsLevel = w => w.econ && w.econ.budget ? w.econ.budget.walls : 0;

/* ---------- the budget ---------- */
function applyBudget(w, id, by) {
  const B = budgetOf(w), P = BUDGETS[id]; if (!P) return false; B.preset = id; B.works = P.works; B.wages = P.wages; B.relief = P.relief; B.set = w.day; B.by = by || 'rules'; return true;
}
/* the player's hands: one setting at a time (works share, wages, relief, focus) or a whole preset */
function treasurySet(w, key, val) {
  const B = budgetOf(w); if (!B || !w.has('coinage')) return false;
  if (key === 'preset') return applyBudget(w, val, 'player');
  if (key === 'works') { B.works = clamp(+val || 0, 0, 0.6); B.preset = 'custom' } else if (key === 'wages' && ['full', 'half', 'none'].includes(val)) { B.wages = val; B.preset = 'custom' }
  else if (key === 'relief' && ['on', 'famine', 'off'].includes(val)) { B.relief = val; B.preset = 'custom' } else if (key === 'focus' && (val === 'auto' || WORKS[val])) B.focus = val; else return false;
  B.set = w.day; B.by = 'player'; return true;
}
function meetBudget(w) {
  const B = budgetOf(w), E = w.econ, per = B.perDay;
  const { tgt } = resourceTargets(w), low = w.stock.food < 0.5 * tgt.food, def = E.treasury < 60 ? 'frugal' : low || w.vills.some(v => v.alive && v.mood < 40) ? 'balanced' : w.day - B.set > 0 && E.treasury > 400 ? 'works' : 'balanced';
  const options = Object.keys(BUDGETS).map(id => ({ id, text: `${BUDGETS[id].name}: ${BUDGETS[id].blurb}` }));
  B.next = w.day + 9999;       // set again when the council has answered
  ask(w, { kind: 'budget', topic: `The treasury holds ${Math.round(E.treasury)} coins and takes in about ${Math.round(per)} a day. It pays the watch and the scholars, buys food in a famine, and can fund public works. How should it be spent this season?`, options, default: def,
    apply: (id, sp, reason, src) => {
      B.next = w.day + TREAS.meetEvery; if (!BUDGETS[id]) id = def; const same = B.preset === id; applyBudget(w, id, 'council');
      recordDecision(w, same ? `to keep the budget as it is: ${BUDGETS[id].name.toLowerCase()}.` : `to set the budget to "${BUDGETS[id].name.toLowerCase()}": ${BUDGETS[id].blurb}.`, sp, src);
    } });
}

/* ---------- the day ---------- */
function treasuryDay(w) {
  if (!w.econ || !w.has('coinage')) return; const B = budgetOf(w), K = booksOf(w); reconcile(w);
  treasuryIn(w, 'people', peopleTax(w));
  const now = sumOf(K.in), day = now - (B.inY === K.y ? B.inSeen : 0); B.perDay = B.perDay ? B.perDay * 0.9 + 0.1 * day : day;
  B.pot = Math.min(w.econ.treasury, B.pot + B.works * day);                 // the works share is set aside from everything that came in since the last day
  payWages(w); relief(w); worksDay(w);
  B.pot = Math.min(B.pot, w.econ.treasury); B.inY = K.y; B.inSeen = sumOf(K.in);
  if (w.houses().length >= TREAS.houses && w.day >= B.next && autoOn(w, 'treasury')) meetBudget(w);
  B.snap = w.econ.treasury; B.cr = 0; B.db = 0;
}
/* what the Treasury card shows */
function treasuryView(w) {
  const B = budgetOf(w), K = booksOf(w); if (!B) return null;
  const rows = (cur, prev, names) => Object.keys(names).map(k => ({ k, name: names[k], now: Math.round(cur[k] || 0), was: Math.round(prev && prev[k] || 0) })).filter(r => r.now || r.was);
  return { treasury: Math.round(w.econ.treasury), perDay: Math.round(B.perDay || 0), preset: B.preset, budget: BUDGETS[B.preset] || { name: 'Custom', blurb: 'set by hand' }, works: B.works, wages: B.wages, relief: B.relief, focus: B.focus, pot: Math.round(B.pot), by: B.by, set: B.set,
    income: rows(K.in, B.prev && B.prev.in, INCOME_KINDS), spending: rows(K.out, B.prev && B.prev.out, SPEND_KINDS), year: K.y, inTotal: Math.round(sumOf(K.in)), outTotal: Math.round(sumOf(K.out)), prevIn: Math.round(sumOf(B.prev && B.prev.in)), prevOut: Math.round(sumOf(B.prev && B.prev.out)),
    log: B.log.slice(0, 6), wells: B.wells, walls: B.walls, arrears: B.arrears, reliefTotal: Math.round(B.reliefTotal || 0), due: Math.round(wagesDue(w)), next: B.next };
}
