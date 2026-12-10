/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   minds.js — v0.47 Generative minds, part 1 (#331/#154): what a villager remembers.
   Each villager keeps at most MEM_CAP memories: {d: day, k: kind, o: other's id (-1 none), n: other's name, x: a number}. The weakest and oldest
   is dropped to make room. Memories are written at the moments that already write a line in the life story (a wedding, a birth, a loss, a fire).
   Nothing here draws a random number, so the village runs exactly as it did without it; thoughts and chat lines that use a memory are chosen by a hash
   (voices.js), as every other thought is. No Claude calls: the words come from the templates below, in the player's language (i18n).
   ========================================================================== */
const MEM_CAP = 6;
/* how much each kind stays on the mind (weight), the emote, and two wordings: [recent, long ago]. {name} is the other person. */
const MEM_KINDS = {
  lost:   { w: 5, emo: '…', t: [['I cannot believe {name} is gone. It is still so fresh.', 'Missing {name}'], ['I still think of {name}. The village is not the same.', 'Remember {name}']] },
  wed:    { w: 4, emo: '♥', t: [['I fell for {name}, and I still smile about it.', '{name}'], ['I will never forget the day {name} and I came together.', 'With {name}']] },
  child:  { w: 4, emo: '♥', t: [['{name} is so new to the world. I cannot stop looking.', 'Little {name}'], ['The day {name} was born is one I will keep forever.', 'Dear {name}']] },
  friend: { w: 3, emo: '♪', t: [['I am glad {name} and I are friends now.', 'Friends'], ['{name} and I have been through a lot together.', 'Old friend']] },
  foe:    { w: 3, emo: '!', t: [['What {name} said to me still burns.', 'Grudge'], ['I have not forgiven {name}, and I do not think I will.', 'Never forgive']] },
  fire:   { w: 4, emo: '!', t: [['I can still smell the smoke. We lost our home.', 'The fire'], ['I will never forget the night our home burned.', 'The fire']] },
  dream:  { w: 3, emo: '♪', t: [['I did it. I made my dream come true!', 'My dream'], ['I once set my heart on something and reached it. Nobody can take that.', 'Done it']] },
  age:    { w: 1, emo: '♪', t: [['I am grown now. It feels strange and wonderful.', 'Grown up'], ['I remember the day I came of age.', 'Coming of age']] },
  arrive: { w: 2, emo: '…', t: [['I came here with nothing, and they took me in.', 'New home'], ['I remember arriving here, tired and hopeful.', 'Arrival']] },
  hunger: { w: 3, emo: '?', t: [['I went hungry not long ago. I do not want that again.', 'Hungry days'], ['I have known hunger. I will not forget it.', 'Never again']] },
};
const MEM_RECENT = 12;                                 // days in which a memory is still "fresh"

/* how strongly a memory is on the mind now: its weight, fading over about three months of play */
const memRecall = (w, m) => (MEM_KINDS[m.k] ? MEM_KINDS[m.k].w : 0) * (0.35 + 0.65 * Math.max(0, 1 - (w.day - m.d) / 96));

/* write a memory (pure bookkeeping, no random numbers). The same kind about the same person replaces the old one. */
function remember(w, v, kind, other, x) {
  if (!v || !MEM_KINDS[kind] || v.age < CFG.CHILD_DAYS) return;
  const m = v.mem || (v.mem = []), o = other ? other.id : -1, i = m.findIndex(q => q.k === kind && q.o === o); if (i >= 0) m.splice(i, 1);
  m.push({ d: w.day, k: kind, o, n: other ? other.name : '', x: x || 0 });
  if (m.length > MEM_CAP) { let wi = 0, ws = Infinity; for (let j = 0; j < m.length - 1; j++) { const s = memRecall(w, m[j]); if (s < ws) { ws = s; wi = j } } m.splice(wi, 1) }
}
/* the memory most on a villager's mind, or null */
function memTop(w, v) {
  let best = null, bs = 0; if (!v.mem) return null;
  for (const m of v.mem) { const s = memRecall(w, m); if (s > bs) { bs = s; best = m } }
  return best ? { m: best, s: bs } : null;
}
/* the thought for a memory: [long, short, glyph], in the player's language; the wording follows how fresh it is, and a hash picks a repeat-free variant */
function memLine(w, v, m, h) {
  const K = MEM_KINDS[m.k], t = K.t[w.day - m.d <= MEM_RECENT ? 0 : 1], vars = { name: m.n || i18n('someone') };
  return [i18n(t[0], vars), String(i18n(t[1], vars)).slice(0, 14), K.emo];
}
