/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   absorb.js — being absorbed by a stronger people (v0.47, #146). The third way a village can end.
   Only when the raids setting is on (peace is the default). Heavy raids by the same hostile people build "pressure"; when the pressure is high and that
   people's raiding party clearly outweighs the village's defence, a countdown starts (A.cur). It shows as a concern ("A rival is closing in") with the orders
   that really lower the danger: tribute (buy peace), fortify, muster, build defences, or an alliance. In its last stage the game slows to 1x once (UI, nothing is
   locked) and, in Play, one last-chance decision card is asked (it pauses or slows by the player's alert setting, as every decision does). In Watch the council answers.
   If the countdown runs out the village is absorbed: w.over = { kind: 'absorbed', ... } and the ending report tells why.
   No random numbers: everything follows from the record.
   ========================================================================== */
const ABSORB = { hits: 2, window: 40, final: 12, last: 3, start: 1.3, safe: 1.0, decay: 30 };
function ABS(w) { return w.absorb || (w.absorb = { press: {}, cur: null, saved: 0, slowSeen: 0 }) }
/* how much their raiding party outweighs the village's defence (same sums as a raid) */
function absorbOdds(w, n) { const attackers = 2 + Math.floor(n.strength / 10) + (n.grudge > 0.3 ? 1 : 0); return (attackers * 1.1 + (n.grudge > 0.3 ? 0.5 : 0)) / Math.max(0.5, defenseScore(w)) }
/* called after each raid on the village (war.js afterRaid) */
function absorbRaid(w, n, outcome) {
  if (!w.settings || !w.settings.raids) return; const A = ABS(w), p = A.press[n.id] || (A.press[n.id] = { v: 0, d: w.day });
  p.v = outcome === 'heavy' ? p.v + 1 : outcome === 'partial' ? p.v + 0.5 : Math.max(0, p.v - 1); p.d = w.day
}
function absorbLeft(w) { const A = w.absorb; return A && A.cur ? Math.max(0, A.cur.due - w.day) : null }
function absorbDay(w) {
  if (w.over || !w.settings || !w.settings.raids || !w.neigh) return;
  const A = ABS(w); if (!w.neigh.length) return;
  for (const id in A.press) { const p = A.press[id]; if (p.v > 0 && w.day - p.d >= ABSORB.decay) { p.v = Math.max(0, p.v - 1); p.d = w.day } }
  if (!A.cur) {
    const cand = w.neigh.filter(n => n.met && n.kind === 'raiders' && n.rel < -10 && n.pact !== 2 && n.tribute <= w.day && (A.press[n.id] || { v: 0 }).v >= ABSORB.hits && absorbOdds(w, n) >= ABSORB.start).sort((a, b) => absorbOdds(w, b) - absorbOdds(w, a) || a.id - b.id)[0];
    if (!cand) return;
    A.cur = { nid: cand.id, name: cand.name, start: w.day, due: w.day + ABSORB.window, stage: 'warning', asked: false };
    w.emit('event', `${cand.name} is closing in. Unless the village can hold them off or buy peace, it will be taken in ${ABSORB.window} days.`, { kind: 'absorb' }); statCount(w, 'absorb_warning');
    return
  }
  const c = A.cur, n = w.neigh.find(x => x.id === c.nid);
  if (!n || n.pact === 2 || n.tribute > w.day || absorbOdds(w, n) < ABSORB.safe) {
    const how = !n ? 'The threat passes.' : n.pact === 2 ? `${n.name} is now a friend of the village.` : n.tribute > w.day ? `Tribute has bought peace with ${n.name} for now.` : `The village is strong enough to hold ${n.name} off.`;
    if (n) { const p = ABS(w).press[n.id]; if (p) p.v = Math.min(p.v, ABSORB.hits - 1) } A.cur = null; A.saved++; w.emit('event', how, { kind: 'absorb_saved' }); statCount(w, 'absorb_saved'); return
  }
  const left = c.due - w.day;
  if (left <= ABSORB.final && c.stage === 'warning') { c.stage = 'final'; A.slowReq = w.day; w.emit('event', `${n.name} is at the gates in ${left} days. The village must act now.`, { kind: 'absorb_final' }) }
  if (left <= ABSORB.last && !c.asked) { c.asked = true; absorbLastChance(w, n) }
  if (left <= 0) {
    const left2 = w.vills.map(v => v.name);
    w.over = { kind: 'absorbed', day: w.day, year: w.year, by: n.name, nid: n.id, left: left2, ack: false }; A.cur = null;
    w.emit('event', `${n.name} takes the village. Its people are absorbed, and the old ways end.`, { kind: 'gameover' }); statCount(w, 'absorbed')
  }
}
/* the last chance: in Play the player answers (the card pauses or slows by the alert setting); in Watch the council answers */
function absorbLastChance(w, n) {
  const pay = { food: Math.min(Math.round(w.stock.food * 0.4), 120), wood: Math.min(Math.round(w.stock.wood * 0.3), 60), stone: Math.min(Math.round(w.stock.stone * 0.3), 40) };
  ask(w, { kind: 'diplomacy', player: true, urgent: true, topic: `${n.name} will take the village in ${Math.max(1, absorbLeft(w))} days. Their warriors outweigh ours. What does the council do?`,
    options: [{ id: 'pay', text: `Pay a great tribute (${pay.food} food, ${pay.wood} firewood, ${pay.stone} stone) to buy peace` }, { id: 'fortify', text: 'Man the walls: call everyone to arms and raise the watch' }, { id: 'yield', text: 'Yield: the village joins them, and carries on no more' }], default: 'pay',
    apply: (id, sp, reason, src) => {
      const A = ABS(w);
      if (id === 'pay') { for (const k of ['food', 'wood', 'stone']) give(w, k, pay[k]); n.tribute = w.day + 40; n.rel += 20; recordDecision(w, `to buy peace with ${n.name} with a great tribute.`, sp, src); dlog(w, n, `A great tribute is sent to ${n.name}. They agree to wait.`, 'tribute') }
      else if (id === 'fortify') { const W = WAR(w); w.fortifyUntil = w.day + 24; w.gov.policy.defense = Math.max(w.gov.policy.defense, 0.8); W.alertUntil = Math.max(W.alertUntil, w.day + 24); recordDecision(w, `to man the walls against ${n.name}.`, sp, src) }
      else { recordDecision(w, `to yield to ${n.name}.`, sp, src); if (A.cur) A.cur.due = w.day }
    } });
}
