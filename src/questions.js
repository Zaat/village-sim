/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   questions.js (v0.45, #202): villagers ask. Now and then (about once a game
   decade, never in a town under 25) a villager or a family brings the council
   a question with real options: shelter for strangers, blessing a wedding across
   a feud, a feast, a shrine, a craftsman's new method. In Play the player answers
   through the decision card (decisions.js); in Watch, or with "Just notify", the
   council answers by its rules. Every draw comes from this file's own stream
   (qR), so the village's main dice are never disturbed.
   ========================================================================== */
const QS = { meanYears: 10, minPop: 25 };
const qState = w => w.qs || (w.qs = { next: 0, n: 0, last: '', done: 0 });
const qR = (w, salt) => { const Q = qState(w); let h = (w.seed ^ 0x2B3C4D5E ^ Math.imul(w.day + 1, 0x9E3779B1) ^ Math.imul((++Q.n) * 31 + (salt | 0) + 3, 0x85EBCA6B)) | 0; h = Math.imul(h ^ h >>> 16, 0x45D9F3B); h = Math.imul(h ^ h >>> 16, 0x45D9F3B); const r = mulberry32((h ^ h >>> 16) >>> 0); r(); r(); return r() };
const qPick = (w, list, salt) => list.length ? list[Math.floor(qR(w, salt) * list.length) % list.length] : null;
const qGrow = w => Math.round(-Math.log(1 - qR(w, 91)) * QS.meanYears * CFG.DPS * 4);

/* each kind: when it can be asked, and what it asks. build(w) returns null or { who, topic, options, default, apply(id) } */
const QUESTIONS = {
  shelter: {
    weight: 3, build(w) {
      const free = w.beds() - w.pop; if (free < 2 || w.stock.food < 30 || w.pop < QS.minPop) return null; const n = Math.min(free, 2 + Math.floor(qR(w, 1) * 3)), warm = avgTrait(w, 'kind');
      return { topic: i18n('{n} travellers have reached the edge of the village, tired and hungry, and ask for shelter. They would work for their keep.', { n }), options: [{ id: 'yes', text: i18n('Take them in (they cost about {c} food at first)', { c: n * 6 }) }, { id: 'no', text: i18n('Send them on their way') }], default: warm > 0.45 && w.stock.food > w.pop * 2 ? 'yes' : 'no',
        apply: (id, src) => { if (id === 'no') { for (const v of w.vills) if (v.isAdult() && v.trait.kind > 0.6) v.mood = Math.max(0, v.mood - 2); return `to turn the travellers away.` }
          const spot = ringSpot(w, 22, 30); if (!spot) return `to take the travellers in, but they found no path in.`; give(w, 'food', n * 6); const names = [];
          for (let i = 0; i < n; i++) { const v = new Villager(w, qR(w, 5 + i) < 0.5 ? 'f' : 'm', CFG.ADULT_DAYS + qR(w, 20 + i) * 22, spot.x, spot.y); v.hunger = 80; v.story('Reached the village as a stranger and was given shelter.'); v.came = { d: w.day }; w.vills.push(v); names.push(v.name) }
          noteFlow(w, 'arrived', n); w.say(`${names.join(', ')} are given shelter in the village.`, spot, 'event', { kind: 'newcomers' }); return `to take in ${n} travellers.` } }
    }
  },
  wedding: {
    weight: 2, build(w) {
      const L = LV(w), f = L.feuds.find(f => !f.over && f.heat > 0.2); if (!f) return null; const a = w.vills.find(v => f.ka.has(v.id) && v.isAdult() && v.partner == null), b = a && w.vills.find(v => f.kb.has(v.id) && v.isAdult() && v.partner == null && v.sex !== a.sex); if (!a || !b) return null;
      return { topic: i18n('{a} and {b} love each other, but their families are at feud ({c}). They ask the council to bless their wedding.', { a: a.name, b: b.name, c: f.cause }), options: [{ id: 'bless', text: i18n('Bless the wedding: it may soften the feud') }, { id: 'forbid', text: i18n('Forbid it: keep the peace between the families') }], default: (w.regime && w.regime.ax && w.regime.ax.auth > 0.6) ? 'forbid' : 'bless',
        apply: id => { if (id === 'bless') { pairUp(w, a, b); feudMarriage(w, a, b); a.mood = Math.min(100, a.mood + 10); b.mood = Math.min(100, b.mood + 10); return `to bless the wedding of ${a.name} and ${b.name} across the feud.` } f.heat = Math.min(1, f.heat + 0.15); a.mood = Math.max(0, a.mood - 12); b.mood = Math.max(0, b.mood - 12); return `to forbid the wedding of ${a.name} and ${b.name}.` } }
    }
  },
  feast: {
    weight: 2, build(w) {
      if (w.pop < QS.minPop || w.stock.food < w.pop * 1.5) return null; const cost = Math.round(w.pop * 0.8);
      return { topic: i18n('The villagers ask for a feast to lift their spirits after a hard stretch. It would use about {c} food.', { c: cost }), options: [{ id: 'yes', text: i18n('Hold the feast ({c} food)', { c: cost }) }, { id: 'no', text: i18n('Not this time') }], default: avgTrait(w, 'soc') > 0.5 ? 'yes' : 'no',
        apply: id => { if (id === 'no') return 'to refuse a feast for now.'; give(w, 'food', cost); w.forceFeast = true; for (const v of w.vills) if (v.isAdult()) v.mood = Math.min(100, v.mood + 6); return 'to hold a feast for the village.' } }
    }
  },
  shrine: {
    weight: 1.5, build(w) {
      if (w.pop < 30 || w.stock.stone < 30 || w.stock.wood < 30) return null;
      return { topic: i18n('A group of villagers ask for a small shrine on the edge of the village, a quiet place to remember the dead. It would take 20 stone and 20 firewood.'), options: [{ id: 'yes', text: i18n('Allow the shrine (20 stone, 20 firewood)') }, { id: 'no', text: i18n('The village has better uses for its stone') }], default: avgTrait(w, 'kind') > 0.5 ? 'yes' : 'no',
        apply: id => { if (id === 'no') return 'to refuse the shrine.'; give(w, 'stone', 20); give(w, 'wood', 20); for (const v of w.vills) if (v.isAdult()) v.mood = Math.min(100, v.mood + 3); const C = CUL(w); C.tales = (C.tales || 0) + 1; return 'to allow a shrine for the village.' } }
    }
  },
  method: {
    weight: 2, build(w) {
      if (w.pop < 30 || !w.tech || w.tech.focus == null || w.stock.wood < 20) return null; const T = TECHS[w.tech.focus]; if (!T) return null; const gain = Math.round(T.cost * 0.08);
      return { topic: i18n('A craftsman asks for materials and a free hand to try a new method that may bring {t} closer. It costs 20 firewood and may fail.', { t: i18n(T.name).toLowerCase() }), options: [{ id: 'yes', text: i18n('Back the craftsman (20 firewood)') }, { id: 'no', text: i18n('Keep to the old ways') }], default: avgTrait(w, 'cur') > 0.5 ? 'yes' : 'no',
        apply: id => { if (id === 'no') return 'to keep to the old ways.'; give(w, 'wood', 20); if (qR(w, 8) < 0.7) { w.tech.points += gain; w.say('The craftsman’s new method works, and speeds the learning of the village.'); return 'to back a craftsman’s new method, and it worked.' } w.say('The craftsman’s new method comes to nothing.'); return 'to back a craftsman’s new method, but it failed.' } }
    }
  }
};
function questionsDay(w) {
  const Q = qState(w); if (!w.neigh && !w.gov.council.length) return; if (w.pop < QS.minPop || !w.gov.council.length) return;
  if (!Q.next) { Q.next = w.day + Math.round(qGrow(w) * 0.5); return } if (w.day < Q.next) return;
  if (w.visit || decState(w).q.length || w.dipDay === w.day) { Q.next = w.day + 4; return }
  Q.next = w.day + qGrow(w);
  const cands = Object.keys(QUESTIONS).filter(k => k !== Q.last).map(k => { let b = null; try { b = QUESTIONS[k].build(w) } catch (e) { w.fault('questions', e) } return b ? { k, b, wt: QUESTIONS[k].weight } : null }).filter(Boolean); if (!cands.length) return;
  let r = qR(w, 77) * cands.reduce((s, c) => s + c.wt, 0), c = cands[0]; for (const x of cands) { r -= x.wt; if (r <= 0) { c = x; break } }
  Q.last = c.k; Q.done++;
  ask(w, { kind: 'question', player: true, topic: c.b.topic, options: c.b.options, default: c.b.default, apply: (id, sp, reason, src) => { const t = c.b.apply(id, src); if (t) recordDecision(w, t, sp, src); w.gov.nextMeeting = w.day + 3 } }); w.dipDay = w.day;
}
