/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* aftersound.js — v0.58 (#359): the music of the days after a disaster, once the fires are out and nobody is left under the ruins: light and airy, while people carry off the wreckage.
   28 slow bars in F major with open notes left hanging: a tune on an electric piano; an answer that climbs, with a deep soft bass and a slow pattern under it; the tune again with a second voice; and a quiet end.
   Original; made in code; called from disastersound.js, one sixteenth at a time. */
const AFT_BEAT = 60 / 66 / 4, AFT_BARS = 28;
const AFT_CH = [[53, 60, 64, 67], [57, 60, 64, 71], [58, 62, 65, 72], [55, 60, 62, 67], [53, 60, 64, 69], [50, 57, 60, 65], [58, 62, 65, 69], [53, 60, 65, 67],
  [50, 57, 60, 64], [58, 62, 65, 69], [57, 60, 65, 67], [48, 55, 60, 64], [55, 58, 62, 69], [57, 60, 64, 67], [58, 62, 65, 72], [48, 55, 60, 65],
  [53, 60, 64, 67], [57, 60, 64, 71], [58, 62, 65, 72], [55, 60, 62, 67], [53, 60, 64, 69], [50, 57, 60, 65], [58, 62, 65, 69], [48, 55, 60, 64],
  [58, 62, 65, 72], [57, 60, 65, 67], [55, 58, 62, 65], [53, 60, 64, 67]];
const AFT_T1 = [[0, 72, 1], [1.5, 76, 0.8], [2.5, 79, 0.9], [6, 76, 0.6], [8, 74, 0.9], [9.5, 72, 0.7], [10.5, 71, 0.7], [14, 72, 0.5], [16, 72, 1], [17.5, 76, 0.8], [18.5, 81, 1], [21, 79, 0.7], [23, 77, 0.6], [24, 74, 0.9], [25.5, 77, 0.7], [27, 76, 0.7], [28, 72, 1]];
const AFT_T2 = [[0, 81, 0.95], [1.5, 79, 0.7], [2.5, 76, 0.75], [4, 77, 0.8], [6, 74, 0.6], [8, 84, 1], [9.5, 81, 0.75], [10.5, 79, 0.8], [12, 79, 0.8], [14, 76, 0.6], [16, 82, 0.95], [17.5, 81, 0.75], [18.5, 77, 0.8], [20, 79, 0.8], [21.5, 76, 0.65], [23, 72, 0.6], [24, 74, 0.8], [25, 77, 0.75], [26, 81, 0.85], [27, 84, 0.95], [28, 82, 0.8], [30, 79, 0.7]];
const AFT_V2 = [[4, 67, 0.55], [6, 69, 0.5], [12, 67, 0.55], [20.5, 69, 0.55], [22, 72, 0.5], [29.5, 67, 0.5], [30.5, 64, 0.5]], AFT_END = [[0, 81, 0.85], [2, 77, 0.65], [4, 79, 0.8], [6, 76, 0.6], [8, 74, 0.7], [9.5, 77, 0.6], [11, 76, 0.6], [12, 72, 0.85], [13.5, 79, 0.45], [14.5, 84, 0.4]], AFT_BELL = [[4.5, 84], [12.5, 79], [20, 88], [26, 84]];
const AFT_NOTES = (() => { const m = new Map(), put = (at, b, l) => { for (const e of l) { const k = Math.round((b * 4 + e[0]) * 4); if (!m.has(k)) m.set(k, []); m.get(k).push([at, e[1], e[2] ?? 0.5]) } }; put('ep', 0, AFT_T1); put('ep', 8, AFT_T2); put('ep', 16, AFT_T1.slice(0, -1)); put('ep', 16, [[28, 76, 0.9], [30, 74, 0.6]]); put('v2', 16, AFT_V2); put('ep', 24, AFT_END); put('bell', 0, AFT_BELL); put('bell', 16, AFT_BELL); return m })();
function aftOut(pan, a, e) { const c = SND.ctx, q = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), g = c.createGain(), d = c.createGain(); if (q.pan) q.pan.value = pan; g.gain.value = a; d.gain.value = e; q.connect(g); g.connect(SND.bus); q.connect(d); d.connect(DIS.out); return q }
function aftFm(t, f, d, ratio, i0, i1, di, to, det) { const mg = SND.ctx.createGain(); sndOsc('sine', f * ratio, t, d, mg); const c = sndOsc('sine', f, t, d, to, det || 0); mg.gain.setValueAtTime(i0 * f * ratio, t); mg.gain.exponentialRampToValueAtTime(Math.max(0.001, i1) * f * ratio, t + di); mg.connect(c.frequency) }
function aftPiano(t, m, v, pan) {
  const g = SND.ctx.createGain(), f = mtof(m), d = 1.7; sndEnv(g, t, [[0, 0], [0.004, 0.2 * v], [0.35, 0.12 * v], [d, 0.055 * v], [d + 1.6, 0]]); aftFm(t, f, d + 1.6, 1, 1.5 * v, 0.25, 1.1, g, -3); aftFm(t, f, d + 1.6, 1, 1.1 * v, 0.2, 0.8, g, 4);
  const k = SND.ctx.createGain(); sndEnv(k, t, [[0, 0], [0.002, 0.03 * v], [0.22, 0]]); aftFm(t, f, 0.25, 14, 0.5, 0.05, 0.12, k); const o = aftOut(pan, 0.95, 0.3); g.connect(o); k.connect(o);
}
function aftAir(t, ms, d, v) { ms.forEach((m, i) => { const g = SND.ctx.createGain(); sndEnv(g, t, [[0, 0], [d * 0.42, 0.05 * v], [d * 0.75, 0.043 * v], [d + 2.4, 0]]); sndOsc('sine', mtof(m), t, d + 2.4, g, -5); sndOsc('sine', mtof(m + 12), t, d + 2.4, g, 3); const h = SND.ctx.createGain(); h.gain.value = 0.45; h.connect(g); sndOsc('triangle', mtof(m), t, d + 2.4, h, 6); g.connect(aftOut([-0.5, 0.45, -0.15, 0.25][i % 4], 0.8, 0)) }) }
function aftBell(t, m, v) { const g = SND.ctx.createGain(); sndEnv(g, t, [[0, 0], [0.002, 0.06 * v], [0.5, 0.018 * v], [2.2, 0]]); aftFm(t, mtof(m), 2.3, 3.5, 1.6, 0.05, 0.9, g); g.connect(aftOut(0.5, 0.7, 0.5)) }
function aftLow(t, m, d, v) { const g = SND.ctx.createGain(); sndEnv(g, t, [[0, 0], [0.12, 0.11 * v], [d * 0.7, 0.085 * v], [d + 0.4, 0]]); sndOsc('sine', mtof(m), t, d + 0.4, g); const h = SND.ctx.createGain(); h.gain.value = 0.35; h.connect(g); sndOsc('triangle', mtof(m), t, d + 0.4, h); g.connect(aftOut(0, 0.9, 0)) }
/* one sixteenth; n counts from the start of the piece */
function aftStep(n, t) {
  const s = n % 16, bar = (n / 16) | 0, c = AFT_CH[bar]; if (!c) return; const full = bar >= 8 && bar < 24;
  if (s === 0) { aftAir(t, c, AFT_BEAT * 16, bar === 27 ? 1.15 : full ? 0.85 : 1); if (full) aftLow(t, c[0] - 12, AFT_BEAT * 15, bar < 10 ? 0.7 : 1); if (bar === 0 || bar === 24) { const g = SND.ctx.createGain(); sndEnv(g, t, [[0, 0], [3, 0.03], [9, 0.012], [14, 0]]); sndNz(t, 14, g, 'bandpass', 700, 900, 0.5); g.connect(aftOut(0.2, 0.7, 0)) } }
  if (full && s % 2 === 0 && (bar > 9 || s % 4 === 0)) aftPiano(t + (s % 4 ? 0.012 : 0), [c[0], c[2], c[1], c[3], c[2], c[1], c[3], c[2]][s / 2] + 12 - (c[3] > 69 ? 12 : 0), 0.17, s % 4 ? 0.45 : -0.45);
  for (const [k, m, v] of AFT_NOTES.get(n) || []) if (k === 'bell') aftBell(t, m, 0.55); else aftPiano(t, m, k === 'v2' ? v * 0.8 : v * 0.95, k === 'v2' ? 0.35 : n % 8 ? 0.2 : -0.15);
}
