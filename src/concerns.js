/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* ==========================================================================
   concerns.js (v0.24.1, states in 0.24.2a): the village watches itself.

   Once a day the village looks at its own numbers and raises a CONCERN when
   something is going wrong: people leaving or dying faster than they are born,
   food or firewood running short, a divided village, a faction or outpost
   about to break away. Each concern has a severity (watch or critical), a
   plain-language reason with the cause, and a few RESPONSES the player may
   try. The village still runs itself: responses are nudges and orders with
   costs and cooldowns, and the council decides whether to heed a nudge.

   Nothing here touches the page. The interface reads w.concerns.list and
   w.concerns.pending, and calls respond(w, id, concernKey).
   ========================================================================== */

const CONCERN_KINDS = {
  pop_fall: 'Population falling fast',
  pop_slide: 'A long decline',
  pop_tiny: 'The village is dying out',
  food: 'Food is running low',
  fuel: 'Not enough firewood for winter',
  stone: 'Building is held up for want of stone',
  power: 'The power stations are short of fuel',
  metal: 'Building is held up for want of metal',
  housing: 'Not enough homes',
  unity: 'The village is divided',
  mood: 'People are unhappy and worn out',
  faction: 'A rival faction',
  outpost: 'An outpost is slipping away',
  plague: 'A plague is spreading',
  disaster: 'Disaster',
  defence: 'The village is poorly defended',
  army: 'The army is going hungry',
  research: 'Research is held up',
  age: 'The next age is held back',
  launch: 'The colony ship cannot launch yet',
};

function initConcerns(w) {
  w.concerns = { v: 1, list: [], hist: [], pending: [], pop: [], led: [], snap: [], cd: {}, orders: {}, muted: {}, lowUnity: 0, raised: 0, critical: 0, used: 0, nid: 1, log: [] };
}
const CN = w => { const C = w.concerns || (initConcerns(w), w.concerns); if (!C.log) C.log = []; return C };

/* what the boats have done about it, and what stopped them (timber.js) */
function timberNote(w) {
  const t = w.timber; if (!w.has('boats')) return ' Boats would let woodcutters fetch timber from far shores.';
  if (!t) return ''; const a = t.runs ? ` Boats have brought ${t.wood} loads of timber in ${t.runs} runs.` : '';
  return a + (t.why ? ` No timber run now: ${t.why}.` : '');
}
/* the firewood a winter will take (shared with the winter upkeep in world.js) */
function winterWood(w) { return fuelMix(w).wood }      // v0.40: what is left for wood after power, coal and peat (energy.js); heatNeed is the whole heat
/* what technology saves on firewood: stone hearths, brick chimneys, glazed windows; never below 30 percent. Coal, peat and power are the fuel ladder in energy.js (v0.40) */
function fuelFx(w) {
  let k = 1; if (w.has('masonry')) k -= 0.08; if (w.has('brickwork')) k -= 0.08; if (w.has('glass')) k -= 0.06;
  return Math.max(0.3, k);
}

/* which standing orders are in force right now */
function ordersOf(w) {
  const O = w.concerns ? w.concerns.orders : null; if (!O) return NO_ORDERS;
  return { ration: (O.ration || 0) > w.day, food: (O.food || 0) > w.day, fuel: (O.fuel || 0) > w.day, stone: (O.stone || 0) > w.day, allhands: (O.allhands || 0) > w.day, build: (O.build || 0) > w.day, muster: (O.muster || 0) > w.day, fortify: (w.fortifyUntil || 0) > w.day, save: (O.save || 0) > w.day };
}
const NO_ORDERS = { ration: false, food: false, fuel: false, stone: false, allhands: false, build: false, muster: false, fortify: false, save: false };
/* v0.47: days an order has left (0 = not in force), for the "in force" chips; orders that are one-off (feast, asks) have none */
function orderLeft(w, id) {
  const O = w.concerns ? w.concerns.orders : null; if (!O) return 0;
  const end = id === 'ration' ? O.ration : id === 'hands_food' ? O.food : id === 'hands_fuel' ? O.fuel : id === 'hands_stone' ? O.stone : id === 'hands_build' ? O.build : id === 'allhands' ? O.allhands : id === 'muster' ? O.muster : id === 'fortify' ? w.fortifyUntil : id === 'save_colony' ? O.save : id === 'feast' ? O.feast : id === 'prospect' ? (w.energy && w.energy.prospect) : id.startsWith('d_') ? O[id] : 0;
  return Math.max(0, (end || 0) - w.day);
}

/* ----- the ledger: what happened to the population in the last weeks ----- */
function ledgerSince(w, C, days) {
  const first = C.led.find(e => e.d >= w.day - days) || C.led[0], last = C.led[C.led.length - 1];
  if (!first || !last) return { born: 0, died: 0, left: 0, arrived: 0 };
  return { born: last.born - first.born, died: last.died - first.died, left: last.left - first.left, arrived: last.arrived - first.arrived };
}
function causesSince(w, C, days) {
  let snap = null; for (const s of C.snap) if (s.d <= w.day - days) snap = s; if (!snap) snap = C.snap[0]; if (!snap) return [];
  const out = []; for (const k in w.causes) { const n = w.causes[k] - (snap.c[k] || 0); if (n > 0) out.push([k, n]) }
  return out.sort((a, b) => b[1] - a[1]);
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function popWhy(w, C, days) {
  const L = ledgerSince(w, C, days), why = causesSince(w, C, days), S = w.strife, bits = [];
  if (L.left > 0) bits.push(S && w.day - S.lastSecede <= days + 2 ? `${plural(L.left, 'person', 'people')} left with a faction that broke away to found its own settlement` : `${plural(L.left, 'person', 'people')} left (outposts, exile)`);
  if (L.died > 0) bits.push(`${plural(L.died, 'death', 'deaths')}${why.length ? ' (' + why.slice(0, 2).map(([k, n]) => n + ' ' + k.replace(/^was /, '').replace(/^passed away peacefully of /, '')).join(', ') + ')' : ''}`);
  bits.push(`${plural(L.born, 'birth', 'births')}${L.arrived ? ', ' + plural(L.arrived, 'newcomer', 'newcomers') : ''}`);
  return bits.join('; ') + '.';
}

/* ----- the rules ----- */
function popRules(w, C, found) {
  const pop = w.pop;
  { const D = w.decline; if (D && D.quiet && pop >= 8) found.push({ key: 'ghost', sev: 1, title: 'Many homes stand empty', text: `${D.ghosts} homes stand empty (${Math.round(D.share * 100)}% of all homes) since the village shrank.`, why: `The village has fallen to ${pop} from a peak of ${D.peak}. Empty homes wear out unseen and then collapse; the town pulls down the worst of them and gives the ground back. Families and newcomers fill them again.`, m: { v: Math.round(D.share * 100), ok: 10, bad: 30 }, at: D.at || undefined, fix: ['nudge_family', 'feast'] }) }
  if (pop < 8 && pop > 0 && w.day >= 24) {            // v0.39: a tiny village gets a warning long before the end; homes and food are the way out
    const homes = w.beds() - pop;
    found.push({ key: 'pop_tiny', sev: pop <= OVER.low + 1 ? 2 : 1, text: `Only ${pop} ${pop === 1 ? 'person is' : 'people are'} left. The village ends when the last one is gone.`,
      why: homes < 2 ? 'There are no spare beds, so travellers have nowhere to stay: build homes first.' : w.stock.food < pop * 3.5 ? 'The stores are thin: food first, then travellers can be fed.' : 'Travellers are more likely to join a village with room and food; keep both.', m: { v: pop, ok: 12, bad: OVER.low }, fix: ['feast', 'nudge_family', 'nudge_work'] });
  }
  if (pop < 12 || C.pop.length < 8) return;
  const win = C.pop.slice(-32), hi = Math.max(...win), drop = hi - pop, rel = hi ? drop / hi : 0;
  let sudden = false;
  if (hi >= 24 && drop >= 6 && rel >= 0.15) {
    sudden = true; const sev = (rel >= 0.25 && drop >= 12) || (rel >= 0.18 && drop >= 30) ? 2 : 1;
    found.push({ key: 'pop_fall', sev, text: `The village has fallen from ${hi} to ${pop} people in about a year.`, why: popWhy(w, C, 32), m: { v: pop, ok: hi, bad: hi * 0.7 }, fix: ['feast', 'nudge_family', 'nudge_reconcile'] });
  }
  const peak = Math.max(...C.pop);
  if (!sudden && peak >= 40 && C.pop.length >= 96 && pop < 0.65 * peak) {
    const L = ledgerSince(w, C, 64), sev = pop < 0.45 * peak ? 2 : 1;
    found.push({ key: 'pop_slide', sev, text: `The village is down to ${pop} people from a recent peak of ${peak}.`, why: `Over the last two months ${plural(L.born, 'birth', 'births')} against ${plural(L.died, 'death', 'deaths')}${L.left ? ', ' + L.left + ' left' : ''}.`, m: { v: pop, ok: 0.65 * peak, bad: 0.35 * peak }, fix: ['nudge_family', 'feast', 'nudge_work'] });
  }
}
function foodRules(w, C, found) {
  const pop = w.pop; if (pop < 8) return;
  const cover = w.stock.food / pop, starved = causesSince(w, C, 16).filter(([k]) => k === 'starved').reduce((s, [, n]) => s + n, 0);
  const limit = w.season === 3 ? 3 : 2.5, sev = cover < 1.5 || starved > 0 ? 2 : cover < limit ? 1 : 0; if (!sev) return;
  const farms = w.of('farm').length, farmers = w.vills.filter(v => v.role === 'farmer').length;
  found.push({ key: 'food', sev, text: `Only ${Math.floor(w.stock.food)} food is stored for ${pop} people (${cover.toFixed(1)} each).${starved ? ' ' + plural(starved, 'person has', 'people have') + ' starved lately.' : ''}${leftText(w, 'food')}`,
    why: `${farms} farms with ${farmers} farmers${w.season === 3 ? '; the fields are frozen' : ''}${w.drought ? '; a drought has dried the fields' : ''}${w.harsh ? '; the winter is harsh' : ''}.${flowText(w, 'food')}`, m: { v: cover, ok: limit, bad: 0.5 }, fix: ['ration', 'hands_food', 'allhands', 'nudge_work'] });
}
/* winterWood is the burn per winter DAY; a whole winter is DPS days of it. fuelWant(w, f) is f of a winter's worth, never more than the stores can hold */
function fuelWant(w, f) { return Math.min(winterWood(w) * CFG.DPS * f, w.capOf('wood') * 0.85) }
/* wood that builders leave in the stores so the winter is not burnt on new houses (a village of 40 or more): a little in spring, more in summer, most in autumn, and in winter the days still to come */
function woodReserve(w) { return w.pop < 40 ? 0 : w.season === 0 ? fuelWant(w, 0.2) : w.season === 1 ? fuelWant(w, 0.5) : w.season === 2 ? fuelWant(w, 1) : winterWood(w) * Math.max(1, CFG.DPS - w.seasonDay + 1) }
/* v0.42 wording from the ledger: how long a stock lasts at its current rate, and where its flows come from (the shortage autopsy) */
const TAG_NAME = { work: 'villagers and building', crowd: 'the crowd', upkeep: 'heating, spoilage and storage limits' };
function leftText(w, k) { const d = typeof daysLeft === 'function' ? daysLeft(w, k) : null; if (d == null || d >= 60) return ''; const n = Math.max(1, Math.round(d)); return ` About ${n} day${n === 1 ? '' : 's'} left at the current rate.` }
function flowText(w, k) {
  const r = ledgerRate(w, k); if (r.n < 3) return '';
  const top = (sign) => Object.entries(r.by).filter(([, v]) => v * sign > 0.05).sort((a, b) => b[1] * sign - a[1] * sign).slice(0, 2).map(([t, v]) => `${TAG_NAME[t] || t} ${Math.abs(v).toFixed(1)}`).join(', ');
  return ` Over the last ${r.n} days it gained ${r.in.toFixed(1)} a day (${top(1) || 'nothing much'}) and lost ${r.out.toFixed(1)} a day (${top(-1) || 'nothing much'}).`;
}
/* v0.42 shortage by use: a stock is short when the buildings waiting for it need more than the stores hold, for several days running (not when it is merely low against a storage cap) */
const SHORT = { days: 6, res: ['stone', 'metal'] };
function waitingNeed(w, res) {
  let need = 0, sites = 0, first = null;
  for (const b of w.bps) { if (!b.alive || !b.cost || b.type === 'upgrade') continue;       /* v0.53 (#344): a home upgrade waits quietly; only new buildings, services and projects count as blocked */
    const n = (res === 'metal' ? (matOf(b.type, b.toStyle || b.style) === 'iron' ? matQty(b.type, b.toStyle || b.style) : 0) : (b.cost[res] || 0) - ((b.have && b.have[res]) || 0)); if (n > 0) { need += n; sites++; if (!first) first = b } }
  return { need, sites, first };
}
function shortageRules(w, C, found) {
  if (w.pop < 20) return; C.short = C.short || {};
  for (const res of SHORT.res) {
    const stock = w.stock[res] || 0, { need, sites, first } = waitingNeed(w, res);
    if (res === 'metal' && !w.has('ironwork')) { C.short[res] = 0; continue }
    C.short[res] = need > stock + 1 && sites ? (C.short[res] || 0) + 1 : 0;       // v0.53 (#344): the card closes the day nothing is waiting any more (it used to fall by two a day and could stand with 0 buildings waiting for 0 metal)
    C.shortNote = C.shortNote || {};
    if (C.short[res] < SHORT.days) continue;
    const E = EN(w), s = res === 'stone' ? E.stone : E.iron, miners = w.vills.filter(v => v.role === 'miner').length, days = C.short[res];
    /* v0.53 (#344): a concern needs a fix that can work. With every ore body mined out and no foundry able to smelt more, nothing the council orders can help; merchants and scrap are what is left, so it is a notice, at most once in 40 days */
    if (res === 'metal' && !(E.iron && E.iron.left > 1)) { if (w.day - (C.shortNote[res] === undefined ? -99 : C.shortNote[res]) >= 40) { C.shortNote[res] = w.day; w.say(`${plural(sites, 'building is', 'buildings are')} waiting for ${Math.ceil(need)} metal and there is no ore left to mine. Merchants may bring some, and old towers pulled down for rebuilding give some back.`) } continue }
    const why = res === 'stone'
      ? `${miners} miners at work; ${s && s.start > 0 ? Math.round(100 * s.left / s.start) + '% of the near rock is left' : 'the near rock is thin'}${E.deepOut ? ', deep rock is being worked slowly' : ''}${w.has('boats') ? (E.runs ? '; boats are fetching stone from far shores' : E.runWhy ? '; no stone run now: ' + E.runWhy : '') : '; with no boats nothing comes from far shores'}.`
      : `${Math.round(E.iron.left)} ore is left in the ground, ${foundryCount(w)} foundr${foundryCount(w) === 1 ? 'y' : 'ies'} at work${E.smeltWhy ? '; smelting stopped: ' + E.smeltWhy : ''}.`;
    found.push({ key: res, sev: days >= 24 ? 2 : 1, text: `${plural(sites, 'building is', 'buildings are')} waiting for ${Math.ceil(need)} ${res}; the stores hold ${Math.floor(stock)}.${leftText(w, res)}`, why: why + flowText(w, res), m: { v: stock, ok: need, bad: 0 }, fix: res === 'stone' ? ['hands_stone', 'prospect', 'nudge_work'] : ['prospect', 'nudge_work'], at: first ? { x: first.x, y: first.y } : null });
  }
}
function fuelRules(w, C, found) {
  const per = winterWood(w), all = per * CFG.DPS, have = Math.floor(w.stock.wood);
  if (w.season < 1) { if (w.pop < 40 || have >= per * 8) return; found.push({ key: 'fuel', sev: have < per * 3 ? 2 : 1, text: `${have} firewood is stored; that is under ${Math.max(1, Math.ceil(have / Math.max(1, per)))} days of winter burn (${per} a day).${leftText(w, 'wood')}`, why: `${w.vills.filter(v => v.role === 'woodcutter').length} woodcutters at work${w.trees < w.trees0 * 0.3 ? '; the woods are thin (' + w.trees + ' trees)' : ''}; ${w.houses().length} homes to heat for ${w.pop} people.${timberNote(w)}`, m: { v: have, ok: per * 8, bad: 0 }, fix: ['hands_fuel', 'allhands', 'nudge_work'] }); return }       // v0.42: it speaks up in spring too, when the stores are nearly empty (the Y242 save was silent)
  if (w.season === 3) { if (w.cold) found.push({ key: 'fuel', sev: 2, text: 'The firewood has run out and the village is freezing.', why: `The winter burns about ${per} firewood a day (${all} in all); the stores ran dry.${timberNote(w)}${flowText(w, 'wood')}`, m: { v: have, ok: per * 2, bad: 0 }, fix: ['hands_fuel', 'allhands', 'nudge_work'] }); return }
  const goal = fuelWant(w, w.season === 2 ? 0.9 : 0.55), sev = w.season === 2 && have < fuelWant(w, 0.6) ? 2 : have < goal ? 1 : 0; if (!sev) return;
  found.push({ key: 'fuel', sev, text: `${have} firewood is stored and a winter will burn about ${all}.${leftText(w, 'wood')}`, why: `${w.vills.filter(v => v.role === 'woodcutter').length} woodcutters at work; ${w.houses().length} homes to heat for ${w.pop} people.${timberNote(w)}`, m: { v: have, ok: goal, bad: 0 }, fix: ['hands_fuel', 'allhands', 'nudge_work'] });
}
function housingRules(w, C, found) {
  const P = w.priv; if (!P || !w.houses().length) return;
  const ad = Math.max(1, w.vills.filter(v => v.isAdult()).length), out = P.out, crowd = P.crowd, winter = w.season === 3;
  const sev = out >= Math.max(4, ad * 0.12) && winter ? 2 : out >= Math.max(3, ad * 0.08) || crowd >= ad * 0.3 ? 1 : 0; if (!sev) return;
  found.push({ key: 'housing', sev, text: out >= 3 ? `${out} people have no bed of their own${winter ? ' and are sleeping in the cold' : ''}.` : `${crowd} people are sharing a roof against their nature.`,
    why: `${w.beds()} beds for ${w.pop} people${crowd ? '; ' + crowd + ' are crowded in with people they would rather not live with' : ''}${w.bps.some(b => b.type === 'house') ? '; new homes are being built' : ''}${(() => { try { const h = housingDiag(w); return h.why.length ? '; ' + h.why.join('; ') : w.sprawl ? '; homes are now going up further out' : '' } catch (e) { return '' } })()}.`, m: { v: ad - out, ok: ad, bad: ad * 0.8 }, fix: ['hands_build', 'allhands'] });
}
/* v0.49 (#272): four things that can leave a village stuck without a word: no room to build, research with nothing to study, an age waiting on a missing input, a colony ship that cannot go.
   When the village can do something about it (build, mine, prospect, settle, wait for stocks) it is a concern like any other (watch, then critical when it stands long; graded in the council record), and says what is in the way and what could open it.
   v0.50 (#291): what holds the village's growth back (no room, no timber, too little order, research with no way forward) is one muted "is not expanding" card above the list, not a concern and not a feed notice: see limitRules.
   When nothing can be done (a technology that needs neighbours who do not exist), it feeds that card. */
const GATE_CAN = g => g !== 'contact';           // a neighbour cannot be ordered; everything else (build it, mine it, grow to it, prospect for it) can be worked on
function stuckRules(w, C, found) {
  const T = C.stuck || (C.stuck = { land: 0, research: 0, age: 0, launch: 0 }), G = C.gate = {};
  const up = (k, on) => { T[k] = on ? T[k] + 1 : Math.max(0, T[k] - 2); return T[k] };
  const sev = d => d >= 60 ? 2 : 1;
  // no room: the home ground is full and no settlement, bridge or island has opened more
  { const out = w.noRoom != null && w.day - w.noRoom < 16, f = out ? placeFunnel(w, 'house', true) : null, on = !!(out && f && f.reach < 8 && w.pop >= 30), d = up('land', on);
    if (d >= 8) G.land = { d, bridge: w.has('carpentry'), boats: w.has('boats') } }
  // research: nothing at all can be studied now
  { let none = false, held = [];
    try { none = !techAvailable(w).length && Object.keys(w.tech.known).length < Object.keys(TECHS).length; held = techBlocked(w) } catch (e) { }
    const doable = held.filter(id => techGaps(w, id).every(GATE_CAN)), d = up('research', none && held.length > 0);
    if (d >= 12 && !doable.length) G.research = techGaps(w, held[0]).map(g => GATES[g].name).join(' and ');
    else if (d >= 12) { const id = doable[0], T0 = TECHS[id], gaps = techGaps(w, id).map(g => GATES[g].name);
      held = doable; found.push({ key: 'research', sev: sev(d), text: `The scholars have nothing they can study: ${held.length} ${held.length === 1 ? 'technology waits' : 'technologies wait'} on something the village lacks.`, why: `${T0.name} needs ${gaps.join(' and ')}${held.length > 1 ? `; ${held.length - 1} more are held up the same way` : ''}.`, m: { v: 0, ok: 1, bad: 0 }, fix: ['prospect', 'nudge_work'] }) } }
  // the age: the rest of this age's technologies are all held up
  { let held = [], all = [], need = 0, got = 0, a = 0;
    try { a = techEra(w); if (a < AGES.length - 1) { held = techBlocked(w).filter(id => TECHS[id].age === a); all = held; held = held.filter(id => techGaps(w, id).every(GATE_CAN)); got = AGE_IDS[a].filter(id => w.tech.known[id]).length; need = AGE_NEED[a] } } catch (e) { }
    const open = (() => { try { return techAvailable(w).filter(id => TECHS[id].age === a).length } catch (e) { return 1 } })(), d = up('age', all.length > 0 && got < need && open === 0);
    if (d >= 16 && !held.length) G.age = { next: AGES[a + 1], need: techGaps(w, all[0]).map(g => GATES[g].name).join(' and ') };
    else if (d >= 16) { const id = held[0], gaps = techGaps(w, id).map(g => GATES[g].name);
      found.push({ key: 'age', sev: sev(d), text: `The ${AGES[a + 1]} cannot begin yet: ${need - got} more ${AGES[a]} technologies must be learned, and the ones left are held up.`, why: `${TECHS[id].name} needs ${gaps.join(' and ')}.`, m: { v: got, ok: need, bad: need * 0.5 }, fix: ['prospect', 'nudge_work'] }) } }
  // the colony ship (v0.51 #306: each thing in the way offers the order that could help, with the real gate for the launch site)
  { let gaps = []; try { gaps = w.has('offworld') && !coloniesAlive(w).length ? colonyGaps(w) : [] } catch (e) { }
    const d = up('launch', gaps.length > 0);
    if (d >= 24) { const bl = gaps.map(g => g.text), fix = []; for (const g of gaps) if (g.fix && !fix.includes(g.fix)) fix.push(g.fix); if (!fix.length) fix.push('nudge_work');
      found.push({ key: 'launch', sev: sev(d), text: `The village knows how to settle another world, but the colony ship cannot launch: ${bl[0]}${bl.length > 1 ? ` (and ${bl.length - 1} more)` : ''}.`, why: `Missing: ${bl.slice(0, 3).join('; ')}${bl.length > 3 ? `; and ${bl.length - 3} more` : ''}.`, m: { v: 0, ok: 1, bad: 0 }, fix }) } }
}
/* v0.50 (#291, #293): the limit card. One cause at a time, in this order: no room, no timber, too little order for the size, a research gate nothing can open.
   It says what the cause is and what could change it; it has no buttons that act. "Got it" (C.limit.got) folds it until the cause changes. A cause must stand 12 days before the card changes to it, so it never flickers. */
/* v0.52 (#326): is growth held back by order, and which levers are still open (so the limit card never names one that is used up) */
const orderStrained = w => !!(w.orderKeep && w.pop > w.orderKeep * 1.25 && (w.order || 1) < 0.75);
function orderLevers(w) {
  const c = typeof orderCapacity === 'function' ? orderCapacity(w) : null, lv = []; if (!c) return lv;
  if (w.has('lawcodes') && c.cov < 1.5) lv.push('more watch houses or police stations');
  if (w.has('telegraph') && w.pop >= 400 && c.halls < 5) lv.push(`district halls (${c.halls} of 5 built, 10% each)`);
  if (c.def < 3) lv.push('more defence knowledge');
  return lv;
}
const limitName = pop => pop < 120 ? 'Village' : pop < 450 ? 'Town' : 'City';
function limitCause(w, C) {
  const G = C.gate || {}, h = C.pop, n = h.length, past = n > 48 ? h[n - 49] : null, flat = past != null && w.pop >= 30 && w.pop <= past * 1.03;
  if (flat && G.land) return { id: 'land', text: `No free ground is left to build on${G.land.d >= 40 ? ` (${G.land.d} days now)` : ''}.`, todo: `${G.land.bridge ? 'A bridge across narrow water' : 'Carpentry, for bridges,'}, ${G.land.boats ? 'a settlement on another island' : 'boats to reach other islands'}, or a new settlement at the edge of town would open more. Or start a new world with more land.` };
  if (flat && w.stock.wood < 15 && w.trees < Math.max(60, w.trees0 * 0.1)) return { id: 'wood', text: 'The woods are cut and the village is out of timber.', todo: `${w.has('boats') ? 'Timber can come from far shores by boat.' : 'Boats would let woodcutters fetch timber from far shores.'} Or start a new world with more forest.` };
  if (flat && orderStrained(w)) { const lv = orderLevers(w); if (lv.length) return { id: 'order', text: `Order is the limit: the village keeps about ${w.orderKeep} people in line, and ${w.pop} live here.`, todo: lv.join(', ').replace(/^./, c => c.toUpperCase()) + (lv.length > 1 ? ' would raise it.' : ' would raise it.') } }       // v0.52 (#326): the card only appears while something can still be done; with no lever left the growth line says it plainly instead
  if (G.research) return { id: 'research', text: `The scholars have run out of things to study: what is left needs ${G.research}.`, todo: 'Nothing the village does can bring that. It may come through neighbours, or in a new world.' };
  if (G.age) return { id: 'age', text: `The ${G.age.next} cannot begin yet: the technologies left need ${G.age.need}.`, todo: 'The village cannot get that by itself. A new world may offer it.' };
  return null;
}
function limitRules(w, C) {
  const c = limitCause(w, C), L = C.limit;
  if (!c) { if (L && L.gone++ >= 12) C.limit = null; else if (L) L.size = limitName(w.pop); return }
  if (L && L.id === c.id) { L.text = c.text; L.todo = c.todo; L.size = limitName(w.pop); L.gone = 0; L.pend = null; return }
  if (L && L.pend && L.pend.id === c.id) { if (++L.pend.n < 12) return } else if (L) { L.pend = { id: c.id, n: 1 }; return }
  C.limit = { id: c.id, text: c.text, todo: c.todo, size: limitName(w.pop), since: w.day, got: false, gone: 0, pend: null };
}
function unityRules(w, C, found) {
  const R = w.regime, S = w.strife; if (!R || w.pop < 14) return;
  const u = R.ax.cohes; C.lowUnity = u < 0.25 ? C.lowUnity + 1 : 0;
  if (S && S.civil) found.push({ key: 'faction', sev: 2, text: 'Civil strife has broken out: neighbours are fighting each other.', why: 'The divisions were not healed in time; peace may only come through a truce, a split or a victory.', m: { v: 0, ok: 1, bad: 0 }, fix: ['nudge_reconcile', 'feast'] });
  else if (S && S.shadow) found.push({ key: 'faction', sev: S.shadow.days >= 8 && u < 0.45 ? 2 : 1, text: `${S.shadow.name} run a rival council under ${S.shadow.leaderName}; the village has two governments.`, why: `They have held out for ${S.shadow.days} days. Left alone they may fight, leave by boat, or fade. Unity is ${u.toFixed(2)}.`, m: { v: u, ok: 0.5, bad: 0.1 }, fix: ['nudge_reconcile', 'nudge_ease', 'feast'] });
  if (C.lowUnity >= 12) {
    const parts = R.divParts || [], names = DIV_NAMES, top = parts.map((x, i) => [x, names[i]]).filter(([x]) => x > 0.04).sort((a, b) => b[0] - a[0]).slice(0, 2).map(([, n]) => n);
    found.push({ key: 'unity', sev: u < 0.12 && C.lowUnity >= 24 ? 2 : 1, text: `Unity is ${u.toFixed(2)}: people no longer pull together.`, why: top.length ? `Mostly from ${top.join(' and ')}.` : 'Many small quarrels add up.', m: { v: u, ok: 0.25, bad: 0.05 }, fix: ['feast', 'nudge_ease', 'nudge_reconcile'] });
  }
  /* v0.52 (#324): orders have a price. Ration, all hands, muster and the work orders cost a little mood while they are in force; when the mood of the adults sinks low, this is the concern, and low mood already feeds the strikes and unrest of strife.js. */
  { const ad = w.vills.filter(v => v.isAdult()), mood = ad.length >= 6 ? ad.reduce((a, v) => a + v.mood, 0) / ad.length : 60;
    if (mood < 45) {
      const O = ordersOf(w), on = [O.ration && 'rationing', O.allhands && 'all hands', O.muster && 'the muster', (O.food || O.fuel || O.stone || O.build) && 'extra work orders'].filter(Boolean);
      found.push({ key: 'mood', sev: mood < 35 ? 2 : 1, text: `People are unhappy and worn out: the mood of the grown people is ${Math.round(mood)} out of 100.`, why: on.length ? `Orders in force cost mood: ${on.join(', ')}.` : 'Hard times and little leisure add up.', m: { v: mood, ok: 55, bad: 35 }, fix: ['feast'] });
    }
  }
}
function outpostRules(w, C, found) {
  if (!w.out) return;
  for (const o of w.out.list) if (o.state === 'active' && o.pop >= 6 && o.loyalty < 0.3)
    found.push({ key: 'outpost:' + o.id, sev: o.loyalty < 0.2 ? 2 : 1, title: `${o.name} is slipping away`, text: `${o.name} (${o.pop} people) feels little loyalty to the village (${Math.round(o.loyalty * 100)}%).`, why: 'Outposts that feel forgotten or overtaxed break away and take their people with them.', m: { v: o.loyalty, ok: 0.3, bad: 0.1 }, fix: ['nudge_ease', 'feast'] });
}

function plagueRules(w, C, found) {
  const n = typeof plagueSick === 'function' ? plagueSick(w) : 0; if (!n) return;
  found.push({ key: 'plague', sev: n >= 6 ? 2 : 1, title: 'A plague is spreading', text: `${n} villagers are ill${w.cul.plague.quarantine ? ' (the sick are quarantined)' : ''}.`, why: 'Sickness spreads where people gather; the old and the very young suffer most.', m: { v: n, ok: 0, bad: 8 }, fix: ['ration'] });
}
function warRules(w, C, found) {
  if (!w.war || !w.settings || !w.settings.raids) return; const W = w.war, t = threatLevel(w), n = soldiersHome(w).length, tg = targetSize(w);
  if (t >= 0.35 && n < Math.max(3, tg * 0.5)) found.push({ key: 'defence', sev: t > 0.7 ? 2 : 1, title: 'The village is poorly defended', text: `Hostile neighbours are near, but only ${n} villagers stand in arms (the council wants about ${tg}).`, why: 'A raid on a village with few defenders ends in loot, burning and death.', m: { v: n, ok: Math.max(3, tg * 0.5), bad: 1 }, fix: ['muster', 'fortify', 'buy_peace', 'build_defences'] });
  if (w.absorb && w.absorb.cur) { const c = w.absorb.cur, left = Math.max(0, c.due - w.day); found.push({ key: 'absorb', sev: c.stage === 'final' ? 2 : 1, urgent: c.stage === 'final', title: 'A rival is closing in', text: `${c.name} is gathering to take the village: ${left} day${left === 1 ? '' : 's'} left.`, why: 'Their raiders have beaten the village before and outweigh its defence. A people that takes a village keeps nothing of its old ways.', m: { v: left, ok: ABSORB.window, bad: 3 }, at: null, fix: ['buy_peace', 'fortify', 'muster', 'build_defences'] }) }
  if (W.morale < 0.35 && Object.keys(W.rolls).length >= 3) found.push({ key: 'army', sev: W.morale < 0.2 ? 2 : 1, title: 'The army is going hungry', text: `The ranks are demoralised (${Math.round(W.morale * 100)}%): too little food or too many defeats.`, why: 'Soldiers who are hungry or beaten desert, and the village is left open.', m: { v: W.morale, ok: 0.5, bad: 0.2 }, fix: ['hands_food', 'ration'] });
}

/* v0.42 tech advisor: the cheapest technology open to research now whose name or description speaks to the trouble (or what blocks it) */
const ADVICE = { stone: /stone|quarr|rock|mining|explosive|drill|excavat/i, metal: /iron|steel|metal|smelt|furnace|foundry|ore/i, power: /coal|oil|gas|electric|power|prospect|generator|nuclear|solar|wind/i, fuel: /wood|forest|timber|coal|peat|fuel/i, food: /farm|crop|fish|food|harvest|granar|irrigat|fertil/i, housing: /home|house|brick|build|architect|concrete/i };
function techAdvice(w, topic) {
  const re = ADVICE[topic]; if (!re || !w.tech) return null; let best = null, bestCost = Infinity;
  for (const id of techAvailable(w)) { const T = TECHS[id]; if (!re.test(T.name + ' ' + T.desc)) continue; const c = techCost(w, id); if (c < bestCost) { best = id; bestCost = c } }
  if (!best) return null; const T = TECHS[best]; return { id: best, name: T.name, cost: bestCost };
}
/* where to look on the map for a concern (the Locate button): the thing it is about, else nothing (v0.48.1: no button rather than a jump to the middle of town) */
function concernSpot(w, key) {
  const k = key.split(':')[0]; try {
    if (k === 'outpost' && w.out) { const o = w.out.list.find(x => x.id === key.split(':')[1] || String(x.id) === key.split(':')[1]); if (o) return { x: o.x, y: o.y, o: o.id } }
    const of = t => { const l = w.of(t); return l.length ? { x: l[0].x, y: l[0].y, b: l[0].id } : null };       // v0.53 (#347): beside the spot, what is there: Locate selects it and opens the inspector
    if (k === 'food') return of('farm'); if (k === 'fuel') return of('logcamp') || of('store'); if (k === 'power') return of('power'); if (k === 'stone') return of('minecamp');
    if (k === 'housing') { const b = w.bps.find(x => x.alive && x.type === 'house'); if (b) return { x: b.x, y: b.y } }
  } catch (e) { }
  return null;
}
/* ----- keeping the list: raise, update, resolve ----- */
function concernTitle(k, c) { return c && c.title ? c.title : CONCERN_KINDS[k.split(':')[0]] || k }
/* open a concern, or bring one that is open up to date (v0.58: a disaster opens its own at once, quakeflood.js) */
function concernPut(w, C, f) {
  let c = C.list.find(x => x.key === f.key);
  if (!c) {
    c = { adv: techAdvice(w, f.key.split(':')[0]), id: C.nid++, key: f.key, title: concernTitle(f.key, f), sev: f.sev, max: f.sev, since: w.day, text: f.text, why: f.why, fix: f.fix, m: f.m || null, trail: [], acts: [], miss: 0, at: f.at || concernSpot(w, f.key), base: concernBase(w), deep: 0 }; C.list.push(c); C.raised++; statCount(w, 'concern');
    if (!f.quiet) announce(w, C, c, true);
  } else {
    const up = f.sev > c.sev; if (f.quiet) c.title = f.title; c.sev = f.sev; c.max = Math.max(c.max, f.sev); c.text = f.text; c.why = f.why; c.fix = f.fix; c.m = f.m || null; c.at = f.at || c.at || concernSpot(w, f.key); if (w.day % 8 === 0) c.adv = techAdvice(w, f.key.split(':')[0]); c.miss = 0; c.deep = Math.max(c.deep || 0, concernGauge(c).frac);
    if (up && f.sev === 2 && !f.quiet) announce(w, C, c, false);
  }
}
function concernsDay(w) {
  try { ledgerDay(w) } catch (e) { w.fault && w.fault('ledger', e) }
  const C = CN(w), pop = w.pop;
  C.led.push({ d: w.day, born: w.births, died: w.deaths, left: (w.flow && w.flow.tot.left) || 0, arrived: (w.flow && w.flow.tot.arrived) || 0 }); if (C.led.length > 70) C.led.shift();
  C.pop.push(pop); if (C.pop.length > 192) C.pop.shift();
  if (w.day % 4 === 0) { C.snap.push({ d: w.day, c: { ...w.causes } }); if (C.snap.length > 12) C.snap.shift() }
  if (w.day < 12) return;
  const found = []; popRules(w, C, found); foodRules(w, C, found); fuelRules(w, C, found); shortageRules(w, C, found); energyRules(w, C, found); housingRules(w, C, found); unityRules(w, C, found); outpostRules(w, C, found); warRules(w, C, found); plagueRules(w, C, found); { const f = calConcern(w); if (f) found.push(f) } stuckRules(w, C, found); limitRules(w, C);
  const seen = new Set();
  for (const f of found) {
    seen.add(f.key); concernPut(w, C, f);
  }
  for (const c of C.list) if (seen.has(c.key)) { c.trail = c.trail || []; c.trail.push(c.m ? c.m.v : 0); if (c.trail.length > 16) c.trail.shift(); settleActs(w, c); c.urgent = concernUrgent(w, c) }
  try { councilSelfDay(w, C) } catch (e) { w.fault && w.fault('councilself', e) }
  for (let i = C.list.length - 1; i >= 0; i--) {
    const c = C.list[i]; if (seen.has(c.key)) continue;
    if (++c.miss >= 3) { C.list.splice(i, 1); const rec = concernRecord(w, C, c); const made = (c.acts || []).filter(a => a.status !== 'declined' && a.status !== 'lapsed'), by = !made.length ? 'self' : made.some(a => !a.self) ? 'you' : 'council', h = { key: c.key, title: c.title, sev: c.max, since: c.since, end: w.day, text: c.text, out: rec.out, pts: rec.pts, by, days: w.day - c.since, did: (c.acts || []).map(a => a.label).filter((x, j, a) => a.indexOf(x) === j) }; C.hist.unshift(h); if (C.hist.length > 12) C.hist.pop(); (C.done = C.done || []).push({ id: c.id, title: c.title, out: rec.out, by, days: h.days, did: h.did }); if (C.done.length > 6) C.done.shift(); w.say(`Concern eased: ${c.title.toLowerCase()} (${settleWhy(h).toLowerCase()}).`) }
  }
  for (const k in C.muted) if (C.muted[k] <= w.day) delete C.muted[k];
}

/* ----- v0.40 council record: how each concern ended, what it was worth, and a rating over the whole run -----
   Severity points 1 to 5 (watch is 1; critical 3; +1 if it ran a month or more; +1 if the gauge went to the bottom). The outcome multiplies them:
   answered 1.0 (a response was tried and the trouble went), eased on its own 0.5, ended badly -1.0 (a circle sailed away, an outpost was lost, or a fifth of the village was gone).
   Nothing here draws a random number: it only reads the world and writes record fields. */
const CN_BAND = [[0.85, 'Steady hand'], [0.68, 'Sure footed'], [0.5, 'Getting by'], [0.3, 'Slow to act'], [0, 'Asleep at the table']];
function concernBase(w) { const S = w.strife; return { sec: S ? S.secessions || 0 : 0, op: typeof outpostsAlive === 'function' && w.out ? outpostsAlive(w).length : 0, pop: w.pop } }
function concernPoints(c, endDay) { return Math.min(5, (c.max >= 2 ? 3 : 1) + (endDay - c.since >= 32 ? 1 : 0) + ((c.deep || 0) >= 0.95 ? 1 : 0)) }
/* v0.43 (#218): why a concern ended, in a few words */
function settleWhy(h) { return h.out === 'bad' ? 'ended badly' : h.by === 'you' ? 'your order' + (h.did && h.did.length ? ': ' + h.did[0].replace(/ \(council\)$/, '') : '') : h.by === 'council' ? 'the council acted' : !h.by && h.out === 'answered' ? 'answered' : 'settled on its own' }
function concernRecord(w, C, c) {
  const b = c.base || concernBase(w), S = w.strife, op = typeof outpostsAlive === 'function' && w.out ? outpostsAlive(w).length : 0;
  const bad = (S && (S.secessions || 0) > b.sec) || op < b.op || (b.pop >= 20 && w.pop <= b.pop * 0.8);
  const tried = (c.acts || []).some(a => a.status !== 'declined' && a.status !== 'lapsed');
  if (c.mine) return { out: tried ? 'answered' : 'eased', pts: 0 };       // v0.58: a disaster the player started is not scored
  const out = bad ? 'bad' : tried ? 'answered' : 'eased', pts = concernPoints(c, w.day), mult = out === 'answered' ? 1 : out === 'eased' ? 0.5 : -1;
  const e = { t: c.title, k: c.key, s: c.since, d: w.day, days: w.day - c.since, sev: c.max, out, p: pts, got: pts * mult };
  C.log.push(e); if (C.log.length > 240) C.log.shift(); return { out, pts };
}
function councilRecord(w) {
  const C = CN(w), log = C.log, open = C.list.filter(c => w.day - c.since >= 24);
  let got = 0, poss = 0; const n = { answered: 0, eased: 0, bad: 0 };
  for (const e of log) { got += e.got; poss += e.p; n[e.out]++ }
  let openPts = 0; for (const c of open) { poss += concernPoints(c, w.day); openPts++ }
  const total = log.length + openPts, rating = poss > 0 ? clamp(got / poss, 0, 1) : null;
  const title = total < 3 || rating === null ? 'Too early to say' : CN_BAND.find(b => rating >= b[0])[1];
  const best = log.filter(e => e.out === 'answered').sort((a, b) => b.got - a.got || b.days - a.days)[0] || null, worst = log.filter(e => e.out === 'bad').sort((a, b) => b.p - a.p)[0] || null;
  return { total, got, poss, rating, title, n, open: C.list.length, best, worst, longest: log.slice().sort((a, b) => b.days - a.days)[0] || null };
}

/* ----- v0.40 growth status: is the village growing, slowing, holding or shrinking, and the main reasons why (read-only, from data the game already keeps) ----- */
function growthStatus(w) {
  const C = CN(w), h = C.pop, n = h.length, now = w.pop, YEAR = CFG.DPS;
  if (n < YEAR * 2 || now < 2) return { state: 'new', word: 'Settling in', rate: 0, reasons: [], col: '#8693a0' };
  const a = h[n - 1 - YEAR] || now, b = h[n - 1 - 2 * YEAR] || a, g = (now - a) / Math.max(1, a), gPrev = (a - b) / Math.max(1, b);
  const born = flowYear(w, 'born'), died = flowYear(w, 'died'), left = flowYear(w, 'left'), arrived = flowYear(w, 'arrived');
  const state = g <= -0.03 ? 'falling' : g < 0.03 ? 'flat' : gPrev - g > 0.06 ? 'slowing' : 'growing';
  const reasons = [], pop = Math.max(1, now), beds = typeof w.beds === 'function' ? w.beds() : 0, ad = w.vills.filter(v => v.isAdult()), mood = ad.length ? ad.reduce((s, v) => s + v.mood, 0) / ad.length : 60;
  if (state !== 'growing') {
    const room = w.noRoom != null && w.day - w.noRoom < 20;       // no home could be placed lately (the same window the city uses for housing pressure)
    if (room) reasons.push('no room left to build homes');
    else if (beds - now <= 0) reasons.push('homes are full');
    if (orderStrained(w) && !orderLevers(w).length) reasons.push('the town is at the size it can keep in order');       // v0.52 (#326): nothing left to do about it, so say it plainly
    if (w.stock.food < pop * 1.5) reasons.push('food is short');
    if (died > born && born + arrived >= 0) reasons.push(`deaths ${died} outnumber births ${born}`);
    if (left > arrived) reasons.push(`${left} people left`);
    if (mood < 42) reasons.push('people are unhappy');
    if (w.stock.wood < pop * 0.3 && (w.season === 3 || w.cold)) reasons.push('firewood is short');
    if (!reasons.length) reasons.push(state === 'flat' ? 'births only match deaths' : 'no single cause stands out');
  }
  const word = { growing: 'Growing', slowing: 'Slowing', flat: 'Holding', falling: 'Falling' }[state], col = { growing: '#8fd18b', slowing: '#e0c25c', flat: '#8ab4d8', falling: '#e07a5a' }[state];
  return { state, word, rate: g, reasons: reasons.slice(0, 2), col, born, died, left, arrived };
}
function announce(w, C, c, fresh) {
  if (c.sev >= 2) {
    C.critical++; statCount(w, 'concern_critical', 1, `${c.title}: ${c.text}`); w.emit('concern', `Critical: ${c.title.toLowerCase()}. ${c.text}`, { key: c.key, sev: 2 });
    C.pending.push({ id: c.id, key: c.key, sev: 2, title: c.title, text: c.text, day: w.day }); if (C.pending.length > 20) C.pending.shift();
  } else if (fresh) w.say(`Concern: ${c.title.toLowerCase()}. ${c.text}`);
}
const openConcerns = w => (w.concerns ? w.concerns.list.filter(c => !(w.concerns.muted[c.key] > w.day) || c.sev > ((w.concerns.mutedAt || {})[c.key] ?? 9)) : []);       // v0.42: a muted concern speaks up again if it gets worse
/* v0.42 significance: how serious, how far down the gauge, which way it is going, how long it has stood. Something critical that is almost at the bottom, or about to run out, is urgent. */
function concernRank(w, c) { const g = concernGauge(c); return c.sev * 100 + g.frac * 40 + (g.trend > 0 ? 15 : g.trend < 0 ? -10 : 0) + Math.min(30, (w.day - c.since) / 2) + (c.urgent ? 200 : 0) }
function concernUrgent(w, c) { const g = concernGauge(c), k = c.key.split(':')[0], d = LEDGER_KEYS.includes(k) ? daysLeft(w, k) : null; return c.sev >= 2 && (g.frac >= 0.85 || (d != null && d < 3)) }

/* ==========================================================================
   Responses: small player actions with a cost and a cooldown
   ========================================================================== */
const councilHeeds = w => { const R = w.regime, p = clamp(0.4 + 0.35 * (1 - (R ? R.ax.auth : 0.4)) + (w.gov.approval < 50 ? 0.1 : 0), 0.2, 0.9); return w.r() < p };

function askNudge(w, topic, yes, effect, act) {
  ask(w, { kind: 'nudge', topic, options: [{ id: 'yes', text: yes }, { id: 'no', text: 'Decline: leave things as they are' }], default: councilHeeds(w) ? 'yes' : 'no',
    apply: (id, sp, reason, src) => {
      if (act) { act.status = id === 'yes' ? 'heeded' : 'declined'; if (id === 'yes') act.until = w.day + 16, act.start = w.day }
      if (id === 'yes') { effect(); recordDecision(w, `to heed the request and ${yes.charAt(0).toLowerCase() + yes.slice(1)}.`, sp, src) }
      else recordDecision(w, `to decline the request: ${topic.charAt(0).toLowerCase() + topic.slice(1)}`, sp, src);
      w.gov.nextMeeting = Math.min(w.gov.nextMeeting, w.day + 3);
    } });
}
const shiftPolicy = (w, k, d) => { w.gov.policy[k] = clamp(w.gov.policy[k] + d, -1, 1); nudge(w, k, d * 0.2) };

/* v0.47 defence orders: the neighbour who threatens most, what a tribute to it costs, and the next defensive work */
function peaceTarget(w) { const hs = typeof hostileNeighbours === 'function' ? hostileNeighbours(w) : []; return hs.slice().sort((a, b) => b.strength - a.strength || a.rel - b.rel)[0] || null }
function peaceCost(w) { return { food: Math.min(Math.round(w.stock.food * 0.2), 50), wood: Math.min(Math.round(w.stock.wood * 0.15), 30), stone: Math.min(Math.round(w.stock.stone * 0.15), 20) } }
function defenceProject(w) { const av = projAvailable(w); return ['watchtower', 'barracks'].find(id => av.includes(id)) || null }
const RESPONSES = {
  feast: {
    dur: 20, label: 'Hold a feast', cd: 48, blurb: 'Everyone gathers at the fire tomorrow. Lifts mood and unity for a while.',
    cost: w => ({ food: Math.max(20, Math.round(w.pop * 1.5)), wood: Math.max(6, Math.round(w.pop * 0.3)) }),
    can: w => { const c = RESPONSES.feast.cost(w); return w.stock.food - c.food < w.pop * 1.5 ? 'Not enough food to spare' : w.stock.wood < c.wood ? 'Not enough firewood' : '' },
    run: w => {
      const c = RESPONSES.feast.cost(w); w.stock.food -= c.food; w.stock.wood -= c.wood; w.forceFeast = true; CN(w).orders.feast = w.day + RESPONSES.feast.dur;       // v0.51 (#307): the feast shows as "in force" with its days left
      for (const v of w.vills) if (v.isAdult()) v.mood = Math.min(100, v.mood + 6);
      const R = w.regime, S = w.strife; if (R) R.ax.cohes = Math.min(1, R.ax.cohes + 0.05); if (S) S.truceUntil = Math.max(S.truceUntil || 0, w.day + 20); w.gov.approval = Math.min(100, w.gov.approval + 3);
      w.emit('council', 'You call for a feast. Food and firewood are set out, and the village will gather at the fire.', {});
    } },
  ration: {
    dur: 16, label: 'Ration food', cd: 40, blurb: 'Smaller portions for 16 days: food lasts longer, but people grow irritable.',
    can: w => ordersOf(w).ration ? 'Already in force' : '',
    run: w => { CN(w).orders.ration = w.day + 16; w.emit('council', 'Food is rationed for the next sixteen days. Portions are smaller and tempers shorter.', {}) } },
  hands_food: {
    dur: 24, label: 'More hands on food', cd: 48, blurb: 'For 24 days many more people farm, hunt and fish.',
    can: w => ordersOf(w).food ? 'Already in force' : '',
    run: w => { CN(w).orders.food = w.day + 24; w.emit('council', 'More hands are sent to the fields, the woods and the water.', {}) } },
  hands_fuel: {
    dur: 16, label: 'More hands on firewood', cd: 48, blurb: 'For 16 days many more people cut wood.',
    can: w => ordersOf(w).fuel ? 'Already in force' : '',
    run: w => { CN(w).orders.fuel = w.day + 16; w.emit('council', 'Axes are handed out; every spare pair of hands goes to the woodpile.', {}) } },
  hands_stone: {
    dur: 16, label: 'More hands on stone', cd: 48, blurb: 'For 16 days many more people quarry and mine stone.',
    can: w => ordersOf(w).stone ? 'Already in force' : '',
    run: w => { CN(w).orders.stone = w.day + 16; w.emit('council', 'Picks are handed out; every spare pair of hands goes to the quarry.', {}) } },
  settle: {
    dur: 12, label: 'Look for new ground', cd: 40, blurb: 'For 12 days scouts go out every second day to lift the fog on land nobody has seen, and the council looks harder for somewhere to expand: a new settlement, an island, or a bridge across the water, decided sooner.',
    can: w => (w.concerns && w.concerns.orders.settle || 0) > w.day ? 'Already looking' : w.stock.wood < 20 ? 'Not enough wood' : '',
    run: w => { const C = CN(w); C.orders.settle = w.day + 12; if (w.city) { w.city.nextHam = Math.min(w.city.nextHam || 0, w.day); w.city.nextIsle = Math.min(w.city.nextIsle || 0, w.day) } if (w.bridges) w.bridges.nextPlan = Math.min(w.bridges.nextPlan, w.day); if (w.out) w.out.nextPlan = Math.min(w.out.nextPlan, w.day); w.emit('council', 'The council sends scouts to look for new ground to settle.', {}) } },
  hands_build: {
    dur: 20, label: 'Building drive', cd: 48, blurb: 'For 20 days more builders are put on housing and the town builds well ahead of its needs.',
    can: w => ordersOf(w).build ? 'Already in force' : w.stock.wood < 20 ? 'Not enough wood' : '',
    run: w => { CN(w).orders.build = w.day + 20; w.emit('council', 'A building drive is called: more hands go to raising homes.', {}) } },
  allhands: {
    dur: 10, label: 'All hands', cd: 64, blurb: 'For 10 days nobody idles: farming, hunting, fishing and wood all get the most hands. Costs mood.',
    can: w => ordersOf(w).allhands ? 'Already in force' : '',
    run: w => { const C = CN(w); C.orders.allhands = w.day + 10; w.emit('council', 'All hands are called to work. There will be no idling until the crisis passes.', {}) } },
  prospect: {
    dur: 30, label: 'Send prospectors', cd: 90, blurb: 'For 30 days prospectors look for new faces in the coal, oil, gas, clay, iron and peat workings and hurry the next expedition. They may open a deposit that was thought spent.',
    can: w => EN(w).prospect > w.day ? 'Already out' : '',
    run: w => { const E = EN(w); E.prospect = w.day + 30; try { const D = DISC(w); D.nextPlan = Math.min(D.nextPlan, w.day + 1); D.nextRumour = Math.min(D.nextRumour, w.day + 1) } catch (e) { } w.emit('council', 'Prospectors are sent out to look for coal, oil and peat, and for new rock.', {}) } },
  muster: {
    dur: 16, label: 'Call the muster', cd: 48, blurb: 'For 16 days more villagers take up arms and gather faster. Costs some food, and takes hands from their work.',
    cost: w => ({ food: Math.max(15, Math.round(w.pop * 0.4)) }),
    can: w => { const c = RESPONSES.muster.cost(w); return ordersOf(w).muster ? 'Already in force' : !(w.settings && w.settings.raids) ? 'Nothing to muster against' : w.stock.food - c.food < w.pop * 1.5 ? 'Not enough food to spare' : '' },
    run: w => { const c = RESPONSES.muster.cost(w); w.stock.food -= c.food; CN(w).orders.muster = w.day + 16; w.emit('council', 'The muster is called: horns sound and villagers take up arms for the days ahead.', {}) } },
  fortify: {
    dur: 32, label: 'Fortify', cd: 64, blurb: 'Raise a stronger watch and man the dock day and night: defence is up for a season, and the village is on alert.',
    cost: () => ({ wood: 10 }),
    can: w => ordersOf(w).fortify ? 'Already in force' : !(w.settings && w.settings.raids) ? 'Nothing to fortify against' : w.stock.wood < 10 ? 'Not enough wood' : '',
    run: w => { w.stock.wood -= 10; w.fortifyUntil = w.day + 32; w.gov.policy.defense = Math.max(w.gov.policy.defense, 0.5); const W = WAR(w); W.alertUntil = Math.max(W.alertUntil || 0, w.day + 32); w.emit('council', 'The village is fortified: a stronger watch is set and the dock is manned day and night.', {}) } },
  buy_peace: {
    label: 'Buy peace', cd: 40, blurb: 'Send tribute to the neighbour who threatens you most, so it holds its hand for a while. Costs food, firewood and stone.',
    cost: w => peaceCost(w),
    can: w => !peaceTarget(w) ? 'No hostile neighbour to pay' : (() => { const c = peaceCost(w); return w.stock.food < c.food + w.pop * 1.5 ? 'Not enough food to spare' : w.stock.wood < c.wood ? 'Not enough wood' : w.stock.stone < c.stone ? 'Not enough stone' : '' })(),
    run: w => {
      const n = peaceTarget(w), c = peaceCost(w); if (!n) return; for (const k of ['food', 'wood', 'stone']) give(w, k, c[k]);
      n.tribute = w.day + 24; n.rel += 14; dlog(w, n, `Tribute is sent to ${n.name}, and its envoys promise to hold back for a time.`, 'tribute'); w.emit('council', `You send tribute to ${n.name} to keep the peace.`, {}) } },
  build_defences: {
    label: 'Build defences', cd: 24, blurb: 'Start the next defensive work: a watchtower first, then a barracks. It takes many hands and days of work.',
    cost: w => { const id = defenceProject(w); return id ? PROJECTS[id].cost : null },
    can: w => { const P = w.proj; if (!P) return 'Nothing to build yet'; if (P.active) return 'A great work is already under way'; const id = defenceProject(w); if (!id) return 'No defence work left to build'; const c = PROJECTS[id].cost; return w.stock.wood < c.wood * 0.5 || w.stock.stone < c.stone * 0.35 ? 'Not enough wood and stone' : '' },
    run: w => {
      const id = defenceProject(w), P = w.proj; if (!id) return; const bp = PROJECTS[id].place ? PROJECTS[id].place(w) : placeBuilding(w, id);
      if (!bp) { w.say(`The council looks for a site for the ${PROJECTS[id].name} and finds none.`); return }
      bp.maxWorkers = 6; bp.proj = true; P.waits = 0; P.active = { type: id, since: w.day, backers: [], names: [], champ: 'The council' };
      w.emit('project', `Work begins on the ${PROJECTS[id].name}, at your order.`, { id }) } },
  save_colony: {
    dur: 24, label: 'Save for the colony', cd: 48, blurb: 'For 24 days the treasury puts nothing into public works, so the coins for the colony ship pile up faster.',
    can: w => ordersOf(w).save ? 'Already in force' : !(w.econ && w.econ.treasury < colonyCost(w).coins) ? 'The treasury already holds enough' : '',
    run: w => { CN(w).orders.save = w.day + 24; w.emit('council', 'The council holds back the public works: the coins are saved for the colony ship.', {}) } },
  ship_now: {
    label: 'Send a supply ship now', cd: 16, blurb: 'A ship leaves for the colony at once with the parts and food it needs, paid for as usual: coins and stone for the parts.',
    can: w => { const cs = coloniesAlive(w); return !cs.length ? 'There is no colony yet' : cs.every(c => c.state === 'self-sufficient' && c.parts >= 8) ? 'The colony needs nothing' : '' },
    run: w => { for (const c of coloniesAlive(w)) { if (!c.sys) continue; const a = (c.sentParts || 0) + (c.sent || 0); colShip(w, c, t => w.emit('space', t, { cid: c.id })); if ((c.sentParts || 0) + (c.sent || 0) > a) w.emit('space', `At your order, a supply ship leaves for ${c.name}.`, { cid: c.id }) } } },
  build_launch: {
    label: 'Build the launch site', cd: 24, blurb: 'Start the launch site at once, and clear ground for it if the town has none. It takes many hands and days of work.',
    cost: () => PROJECTS.launchsite.cost,
    can: w => { const P = w.proj, T = PROJECTS.launchsite; if (!P) return 'Nothing to build yet'; if (projBuilt(w, 'launchsite')) return 'It already stands'; if (w.bps.some(b => b.type === 'launchsite')) return 'It is already being built'; if (!w.has(T.tech)) return 'Rocketry is not known yet'; if (powerCount(w) === 0) return 'It needs a power station first'; if (w.pop < T.minPop) return 'The village is too small'; if (P.active) return 'A great work is already under way'; return w.stock.wood < T.cost.wood * 0.5 || w.stock.stone < T.cost.stone * 0.35 ? 'Not enough wood and stone' : '' },
    run: w => {
      const id = 'launchsite', P = w.proj, bp = placeBuilding(w, id) || placeBuilding(w, id, true) || makeRoom(w, id);
      if (!bp) { w.say('The council looks for a site for the launch site and finds none.'); return }
      bp.maxWorkers = 6; bp.proj = true; P.waits = 0; P.active = { type: id, since: w.day, backers: [], names: [], champ: 'The council' };
      w.emit('project', 'Work begins on the launch site, at your order.', { id }) } },
  nudge_family: {
    label: 'Ask: encourage families', cd: 24, blurb: 'The council may push its growth policy up, so more families raise children.',
    can: () => '', run: (w, act) => askNudge(w, 'You ask the council to do more to help families grow.', 'Encourage families', () => shiftPolicy(w, 'growth', 0.3), act) },
  nudge_work: {
    label: 'Ask: less leisure, more work', cd: 24, blurb: 'The council may cut back on rest days and leisure.',
    can: () => '', run: (w, act) => askNudge(w, 'You ask the council to put work before leisure for a while.', 'Cut back on leisure', () => shiftPolicy(w, 'labor', -0.3), act) },
  nudge_ease: {
    label: 'Ask: ease the laws', cd: 24, blurb: 'The council may loosen its strictness to calm the discontented.',
    can: () => '', run: (w, act) => askNudge(w, 'You ask the council to ease its laws and hear the discontented.', 'Ease the laws', () => { shiftPolicy(w, 'law', -0.3); if (w.regime) w.regime.ax.cohes = Math.min(1, w.regime.ax.cohes + 0.02) }, act) },
  nudge_reconcile: {
    label: 'Ask: open reconciliation', cd: 32, blurb: 'The council may open talks with those who are aggrieved.',
    can: () => '', run: (w, act) => askNudge(w, 'You ask the council to open talks with the aggrieved.', 'Open reconciliation talks', () => {
      const R = w.regime, S = w.strife; if (R) R.ax.cohes = Math.min(1, R.ax.cohes + 0.05); w.gov.approval = Math.min(100, w.gov.approval + 2);
      if (S) { S.truceUntil = Math.max(S.truceUntil || 0, w.day + 30); if (S.shadow && w.r() < 0.5) endShadow(w, 'reconciled', `The talks succeed: ${S.shadow.name} set aside their rival council.`) }
    }, act) },
};

function responseState(w, id) {
  const r = RESPONSES[id], C = CN(w), wait = Math.max(0, (C.cd[id] || 0) - w.day), why = r.can(w);
  return { id, label: r.label, blurb: r.blurb, cost: r.cost ? r.cost(w) : null, wait, why, ok: !wait && !why };
}
function respond(w, id, key) {
  const r = RESPONSES[id]; if (!r) return false; const st = responseState(w, id); if (!st.ok) return false;
  const C = CN(w), c = key ? C.list.find(x => x.key === key) : null;
  const act = { id, label: r.label, start: w.day, until: w.day + (r.dur || 0), status: r.dur ? 'active' : 'council', at: w.day, key: key || null };
  if (c) (c.acts = c.acts || []).push(act);
  C.cd[id] = w.day + r.cd; C.used++; statCount(w, 'concern_response'); try { logAction(w, 'response', id + (key ? ' for ' + key : '')) } catch (e) { } r.run(w, act); return true;
}
/* what became of the responses tried on a concern */
function settleActs(w, c) {
  for (const a of c.acts || []) if (a.status === 'council' && w.day - a.at > 40) a.status = 'lapsed';
}
const actLive = (w, a) => a.status === 'council' || ((a.status === 'active' || a.status === 'heeded') && a.until > w.day);
/* how bad (0..1) and which way it is going (-1 easing, 0 steady, 1 worsening) */
function concernGauge(c) {
  const m = c.m; if (!m) return { frac: c.sev >= 2 ? 1 : 0.5, trend: 0 };
  const f = v => clamp((m.ok - v) / (m.ok - m.bad || 1), 0, 1), frac = f(m.v), t = c.trail || [];
  const was = t.length >= 6 ? f(t[Math.max(0, t.length - 9)]) : frac, d = frac - was;
  return { frac, trend: d > 0.04 ? 1 : d < -0.04 ? -1 : 0 };
}
/* the state shown to the player: attention | responding | easing | failed */
function concernState(w, c) {
  const acts = c.acts || [], g = concernGauge(c), live = acts.filter(a => actLive(w, a));
  const state = live.length ? 'responding' : acts.length ? (g.trend < 0 ? 'easing' : 'failed') : g.trend < 0 ? 'easing' : 'attention';
  return { state, live, ...g };
}
/* v0.42 Orders panel advisor: the order that best fits the worst open concern (rules; the Claude switch may replace this in v0.45) */
const ORDER_IDS = ['ration', 'hands_food', 'hands_fuel', 'hands_stone', 'hands_build', 'allhands', 'prospect', 'feast', 'muster', 'fortify', 'buy_peace', 'build_defences', 'nudge_family', 'nudge_work', 'nudge_ease', 'nudge_reconcile', 'settle'];
function orderAdvice(w) {
  const list = openConcerns(w).slice().sort((a, b) => b.sev - a.sev || a.since - b.since);
  for (const c of list) for (const id of c.fix || []) { const st = responseState(w, id); if (st.ok && !(c.acts || []).some(a => a.id === id && actLive(w, a))) return { id, concern: c.title, why: `${c.title}: ${RESPONSES[id].blurb}` } }
  return null;
}

/* ==========================================================================
   v0.42 council self-correction (off by default: Settings > Concern alerts). With it on, the council may answer a persistent concern itself in Watch mode.
   Gates: the concern has stood at least 4 days (longer for a weaker council), its measure is not improving, at least 6 days since the council last acted,
   the player has not muted it, only orders that already exist (never the ask-the-council nudges), one action at a time, every action logged.
   The council's wisdom (curiosity, kindness and sociability of its members, less when it is divided) sets how well it chooses: a good council picks the order that
   fits best and acts promptly; a weak one waits longer, may pick the least fitting order, or dither and do nothing. Nothing is guaranteed to help.
   ========================================================================== */
const COUNCIL_SELF = { stand: 4, gap: 6, late: 8 };
function councilQuality(w) {
  const ids = (w.gov && w.gov.council ? w.gov.council : []).map(c => c.id), m = w.vills.filter(v => ids.includes(v.id)); if (!m.length) return 0.4;
  const wis = m.reduce((a, v) => a + 0.4 * v.trait.cur + 0.3 * v.trait.soc + 0.3 * v.trait.kind, 0) / m.length, coh = w.regime ? w.regime.ax.cohes : 0.5;
  return clamp(wis * (0.6 + 0.4 * coh) * 1.25, 0.05, 0.95);
}
function councilSelfDay(w, C) {
  if (!w.settings || !w.settings.councilSelf) return;
  if (w.play && w.play.on) return;                                          // in Play the player gives the orders
  if ((C.selfAt || 0) > w.day - COUNCIL_SELF.gap) return;
  if (C.list.some(c => (c.acts || []).some(a => a.self && actLive(w, a)))) return;
  const q = councilQuality(w), late = Math.round((1 - q) * COUNCIL_SELF.late);
  const cand = openConcerns(w).filter(c => w.day - c.since >= COUNCIL_SELF.stand + late && concernGauge(c).trend >= 0 && !(C.muted[c.key] > w.day)).sort((a, b) => concernRank(w, b) - concernRank(w, a));
  for (const c of cand) {
    const ch = (c.fix || []).filter(id => RESPONSES[id] && !id.startsWith('nudge_') && id !== 'd_strong' && id !== 'd_quick' && responseState(w, id).ok && !(c.acts || []).some(a => a.id === id && actLive(w, a)));
    if (!ch.length) continue;
    const good = w.r() < 0.3 + 0.65 * q; C.selfAt = w.day; (C.selfLog = C.selfLog || []).push({ day: w.day, key: c.key, q: Math.round(q * 100) });
    if (!good && ch.length === 1) { C.selfLog[C.selfLog.length - 1].did = 'dithered'; w.say(`The council talks over ${c.title.toLowerCase()} and decides nothing.`); return }
    const id = good ? ch[0] : ch[ch.length - 1]; C.selfLog[C.selfLog.length - 1].did = id + (good ? '' : ' (poor fit)');
    if (respond(w, id, c.key)) { const a = c.acts[c.acts.length - 1]; if (a) { a.self = true; a.label += ' (council)' } w.emit('council', `Without being asked, the council answers ${c.title.toLowerCase()}: ${RESPONSES[id].label.toLowerCase()}${good ? '' : ', though it is not the best fit'}.`, {}) }
    if (C.selfLog.length > 40) C.selfLog.shift(); return;
  }
}
/* what a button press did, in one line (Orders and concern cards) */
function respondText(w, id, key) {
  const r = RESPONSES[id]; if (!r) return 'Unknown order.'; const st = responseState(w, id);
  if (!st.ok) { if (st.wait) return `${r.label}: on cooldown, ready in ${st.wait} day${st.wait === 1 ? '' : 's'}.`; return `${r.label}: ${st.why.toLowerCase().replace(/^already in force$/, 'already in force' + (r.dur ? ' (' + orderLeft(w, id) + ' days left)' : ''))}.` }
  const done = respond(w, id, key); return done ? (r.label + ': ' + (r.dur ? `posted for ${r.dur} days.` : 'the council has been asked.')) : `${r.label}: that is not possible right now.`;
}
function muteConcern(w, key, days = 32) { const C = CN(w), c = C.list.find(x => x.key === key); C.muted[key] = w.day + days; (C.mutedAt = C.mutedAt || {})[key] = c ? c.sev : 0 }
