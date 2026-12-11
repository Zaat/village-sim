/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   decisions.js (v0.45) — questions that wait for the player, and what the
   village can do about its neighbours.

   1. A decision queue. A question flagged `player: true` (a neighbour's plea,
      a treaty, a tribute demand ...) goes to the player in Play when the
      Alerts setting allows it ("Just notify" is the uninterrupted mode: the
      council always answers, nothing asks and nothing pauses). One question at
      a time and a short breather after each answer, so prompts never stack; a
      question nobody answers within a game year is answered by the council,
      with a notice. Everything else, and everything in Watch, is as before.
   2. Neighbour moves: gift, demand tribute, spy, steal. The player picks them
      from the neighbour card; in Watch the council picks one now and then, at a
      pace set by an average time between moves per neighbour (longer with no
      channel, shorter with a pact or a quarrelsome neighbour), like a mean
      time to happen in a strategy game.
   Determinism: the queue is plain data kept off the save (a question open at
   save time is answered by the council on load); all random draws come from the moves' own stream (moveR).
   ========================================================================== */
const DEC = { breather: 10, windowDays: () => CFG.DPS * 4 };           // game days: about a minute at 10x

/* the moves draw from their own stream (seed, day, neighbour and a counter), so making or timing one never shifts the village's main random numbers */
const moveR = (w, n, salt) => { n.mv = (n.mv | 0) + 1; let h = (w.seed ^ 0x4D0E5A17 ^ Math.imul(w.day + 1, 0x9E3779B1) ^ Math.imul((n.id | 0) * 977 + n.mv + (salt | 0) + 5, 0x85EBCA6B)) | 0; h = Math.imul(h ^ h >>> 16, 0x45D9F3B); h = Math.imul(h ^ h >>> 16, 0x45D9F3B); const r = mulberry32((h ^ h >>> 16) >>> 0); r(); r(); return r() };
const decState = w => w.dec || (w.dec = { q: [], rest: 0, n: 0 });
const playerDecides = (w, req) => !!(req.player && w.askOn && w.play && w.play.on);

/* the same finish step deliberate() uses, for a request that waits for the player */
function decFinish(w, req) {
  let done = false;
  req.finish = (id, speeches, reason, source) => { if (done) return; done = true; if (!req.options.some(o => o.id === id)) { id = req.default; source = 'rules' } req.apply(id, speeches || [], reason || '', source || 'rules') };
}
/* true when the question now waits for the player; false when the caller should let the council answer */
function queueDecision(w, req) {
  const D = decState(w); if (D.q.length || (w.day < D.rest && !req.urgent)) return false;
  decFinish(w, req); D.q.push({ id: ++D.n, req, day: w.day, until: w.day + DEC.windowDays() });
  w.emit('decision', null, { id: D.n, topic: req.topic }); return true;
}
function pendingDecision(w) { return w.dec && w.dec.q[0] || null }
function answerDecision(w, id, optId, bySelf) {
  const D = decState(w), i = D.q.findIndex(d => d.id === id); if (i < 0) return false;
  const d = D.q.splice(i, 1)[0]; D.rest = w.day + DEC.breather;
  d.req.finish(bySelf === false ? d.req.default : optId, [], bySelf === false ? '' : 'your decision', bySelf === false ? 'rules' : 'player'); return true;
}
/* nobody answered in time: the council does, and says so */
function decisionsDay(w) {
  const D = w.dec; if (!D || !D.q.length) return;
  for (const d of D.q.slice()) if (w.day >= d.until) { w.say('No answer came in time, so the council decided.'); answerDecision(w, d.id, d.req.default, false) }
}

/* ===== neighbour moves ===== */
const MOVES = {
  gift: { label: 'Send a gift', cd: 20, blurb: 'Food and firewood to win goodwill.' },
  demand: { label: 'Demand tribute', cd: 40, blurb: 'Only works on a weaker neighbour; leaves a grudge.' },
  spy: { label: 'Send a spy', cd: 30, blurb: 'Learn their strength and perhaps a secret; costs food, risks a quarrel.' },
  steal: { label: 'Steal by night', cd: 45, blurb: 'Take goods without a war; if caught, relations collapse.' }
};
const moveCost = (w, n, act) => act === 'gift' ? { food: Math.min(40, 12 + Math.round(w.pop * 0.1)), wood: 10 } : act === 'spy' ? { food: 10, wood: 6 } : {};
const ourPower = w => defenseScore(w) * 8;
function canMove(w, n, act) {
  if (!n || !n.met) return i18n('not met yet');
  if (!byLand(n) && !w.of('dock').length) return i18n('needs a dock');
  const cd = (n.moveCd || {})[act] || 0; if (w.day < cd) return i18n('wait {n} more days', { n: cd - w.day });
  if (act === 'demand' && n.pact) return i18n('not from a friend under a treaty');
  if (act === 'steal' && n.pact) return i18n('not from a friend under a treaty');
  const c = moveCost(w, n, act); for (const k in c) if (w.stock[k] < c[k]) return i18n('needs {n} {k}', { n: c[k], k: i18n(k) });
  return '';
}
function moveOdds(w, n, act) {
  if (act === 'demand') return clamp(0.5 + (ourPower(w) - n.strength) / 40, 0.05, 0.9);
  if (act === 'spy') return clamp(0.62 - 0.3 * n.temper + (w.has('writing') ? 0.12 : 0), 0.15, 0.85);
  if (act === 'steal') return clamp(0.5 - 0.25 * n.temper - 0.2 * (n.strength / Math.max(10, ourPower(w) + 10)) + (w.has('watchtowers') ? 0 : 0.05), 0.1, 0.8);
  return 1;
}
/* do it. Returns the outcome text (also logged against the neighbour, with a place on the map). */
function doMove(w, n, act, who) {
  const why = canMove(w, n, act); if (why) return '';
  n.moveCd = n.moveCd || {}; n.moveCd[act] = w.day + MOVES[act].cd;
  const by = who === 'player' ? 'You' : 'The council', c = moveCost(w, n, act); for (const k in c) give(w, k, c[k]);
  let text = '';
  if (act === 'gift') {
    n.rel += n.kind === 'raiders' ? 9 : 14; n.gifts++; n.owes++;
    text = `${by === 'You' ? 'You send' : 'The council sends'} a gift of ${c.food} food and ${c.wood} firewood to ${n.name}. They are touched.`; dlog(w, n, text, 'gift');
  } else if (act === 'demand') {
    const ok = moveR(w, n) < moveOdds(w, n, 'demand');
    if (ok) { const g = { food: Math.min(30, Math.round(n.pop * 0.7)), wood: Math.min(15, Math.round(n.pop * 0.35)) }; for (const k in g) w.stock[k] = Math.min(w.capOf(k), w.stock[k] + g[k]); n.rel -= 14; n.grudge = (n.grudge || 0) + 0.15; n.owes = 0; text = `${n.name} bows to the village's demand and sends ${g.food} food and ${g.wood} firewood, but is not forgiving.` }
    else { n.rel -= 8; n.grudge = (n.grudge || 0) + 0.2; text = `${n.name} laughs off the demand for tribute. Relations sour.` }
    dlog(w, n, text, 'demand');
  } else if (act === 'spy') {
    const ok = moveR(w, n) < moveOdds(w, n, 'spy');
    if (ok) {
      n.intel = { day: w.day, strength: n.strength, pop: n.pop, knows: n.knows.slice() }; text = `A spy returns from ${n.name}: about ${n.pop} people, strength ${n.strength} against ours ${Math.round(ourPower(w))}.`;
      const avail = techAvailableRaw(w).filter(id => n.knows.includes(id)).sort((a, b) => TECHS[a].cost - TECHS[b].cost);
      if (avail.length && moveR(w, n) < 0.3) { w.tech.points += TECHS[avail[0]].cost * 0.25; text += ` The spy also brings back a secret of ${TECHS[avail[0]].name.toLowerCase()}.` }
    } else { n.rel -= 14; n.grudge = (n.grudge || 0) + 0.15; text = `A spy is caught in ${n.name}. They are furious.` }
    dlog(w, n, text, 'spy');
  } else if (act === 'steal') {
    const ok = moveR(w, n) < moveOdds(w, n, 'steal');
    if (ok) { const g = { food: Math.round(8 + n.pop * 0.5), wood: Math.round(4 + n.pop * 0.25), stone: Math.round(n.pop * 0.15) }; for (const k in g) w.stock[k] = Math.min(w.capOf(k), w.stock[k] + g[k]); n.rel -= 5; n.grudge = (n.grudge || 0) + 0.08; text = `Thieves bring back ${g.food} food, ${g.wood} firewood and ${g.stone} stone from ${n.name}, and are not seen.` }
    else { n.rel -= 24; n.grudge = (n.grudge || 0) + 0.35; n.raidCd = Math.min(n.raidCd || 0, w.day + 8); text = `Thieves are caught in ${n.name}. Their people will remember it.` }
    dlog(w, n, text, 'steal');
  }
  return text;
}

/* ===== the council (or the player) is given the chance to make a move now and then ===== */
const MEAN_YEARS = { none: 40, messenger: 16, pact: 8, friend: 6 };
function moveInterval(w, n) {
  const ch = n.pact === 2 ? 'friend' : n.pact === 1 ? 'pact' : n.tradeCount > 0 || n.gifts > 0 ? 'messenger' : 'none';
  let m = MEAN_YEARS[ch] * CFG.DPS * 4 * (1.3 - 0.6 * n.temper) * (n.rel < -20 ? 0.7 : 1);
  return Math.max(30, Math.round(-Math.log(1 - moveR(w, n)) * m));
}
function pickMove(w, n) {
  const brave = avgTrait(w, 'brave'), kind = avgTrait(w, 'kind'), tough = w.regime && w.regime.ax && w.regime.ax.cohes > 0.6 ? 0.1 : 0;
  const opts = [];
  const add = (act, wt) => { if (!canMove(w, n, act)) opts.push([act, wt]) };
  add('gift', 2 + 3 * kind + (n.rel < 10 ? 1 : 0) + (n.owes ? 1 : 0)); add('spy', 1.5 + (w.has('writing') ? 1 : 0));
  if (n.rel < 25) add('demand', ourPower(w) > n.strength * 1.3 ? 2 + 3 * brave + tough * 10 : 0.2);
  if (n.rel < 15) add('steal', 0.5 + 2 * brave + (w.stock.food < w.pop * 1.5 ? 2 : 0));
  const tot = opts.reduce((s, o) => s + o[1], 0); if (!tot) return null; let r = moveR(w, n) * tot; for (const [a, wt] of opts) { r -= wt; if (r <= 0) return a } return opts[0][0];
}
function neighMoveDay(w) {
  if (!w.neigh) return;
  for (const n of w.neigh) {
    if (!n.met || w.pop < 20) continue; if (n.nextMove === undefined) { n.nextMove = w.day + moveInterval(w, n); continue }
    if (w.day < n.nextMove) continue; n.nextMove = w.day + moveInterval(w, n);
    if (w.visit || (decState(w).q.length) || w.dipDay === w.day) continue;
    const act = pickMove(w, n); if (!act) continue;
    const odds = act === 'gift' ? '' : ` (about ${Math.round(100 * moveOdds(w, n, act))}% to work)`, cost = Object.entries(moveCost(w, n, act)).map(([k, v]) => `${v} ${k}`).join(' and ');
    ask(w, {
      kind: 'diplomacy', player: true, topic: `The council could ${MOVES[act].label.toLowerCase()} to ${n.name} (${NEIGH_KINDS[n.kind].label}, ${relLabel(n.rel)} toward us)${cost ? ', costing ' + cost : ''}${odds}. ${MOVES[act].blurb}`,
      options: [{ id: 'go', text: `${MOVES[act].label}${cost ? ' (' + cost + ')' : ''}` }, { id: 'no', text: 'Not now' }],
      default: act === 'gift' || (act === 'spy' && n.temper < 0.5) || (act === 'steal' && avgTrait(w, 'brave') > 0.6) || (act === 'demand' && avgTrait(w, 'brave') > 0.55) ? 'go' : 'no',
      apply: (id, sp, reason, src) => { if (id === 'go') { const t = doMove(w, n, act, src === 'player' ? 'player' : 'council'); if (t) recordDecision(w, `to ${MOVES[act].label.toLowerCase()} to ${n.name}.`, sp, src) } else recordDecision(w, `not to ${MOVES[act].label.toLowerCase()} to ${n.name} for now.`, sp, src); w.gov.nextMeeting = w.day + 4 }
    }); w.dipDay = w.day;
  }
}
