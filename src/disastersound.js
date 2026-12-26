/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* v0.58 (#359): the sound of a disaster. It follows what happens on the map, not a fixed length.
   1 waiting: almost nothing, and nothing that goes round. A low drone rubbed by the note a half step above, a heart that quickens, a few uneven koto notes, a climb, one breath of silence; then it hits and rings on.
   2 while it lasts and the fires burn: "dark", slow heavy drums under a low growl; or "sad", a slow and beautiful tune, for a second disaster soon after another, one of many, or a very strong one.
   3 the end of the worst: a quiet chord with four koto notes after "dark"; a warm turn to the major after "sad".
   4 while people clear up: a light, airy piece of a minute and a half (aftersound.js); left out when nothing was hit.
   The faster tune this had first, "Red Sky Alert", is in the history at commit 087867c, kept for happier events (#425).
   All original; made in code, on the music switch and volume; display only. */
const DIS = { w: null, hurt: false, c: null, hitAt: 0, bars: 0, drone: null, rise: null, crk: 0, id: 0, phase: 0, step: 0, nextT: 0, air: null, out: null, boom: 0, fell: 0, crashAt: 0, end: 0, rr: null, sad: false, was: 0, heart: 0, free: 0 };
const DIS_16 = 0.1, DIS_BEAT = { dark: 60 / 96 / 4, sad: 60 / 80 / 4, warm: 60 / 82 / 4 };       // seconds to a sixteenth
const DIS_OPEN = [[8.9, 62, 0.75], [7.45, 63, 0.5], [7.15, 62, 0.35], [5.3, 69, 0.7], [4.55, 70, 0.6], [3.05, 67, 0.55], [2.8, 63, 0.7], [1.55, 74, 0.6], [1.3, 75, 0.75], [0.85, 75, 0.5]];       // the last notes before the blow: seconds left, note, loudness
const DIS_CH = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55], [43, 46, 50], [50, 53, 57], [45, 49, 52], [50, 53, 57]];       // "sad": D minor, B flat, F, C, G minor, D minor, A, D minor
const DIS_SAD = [[0, 69, 6], [6, 74, 2], [8, 77, 8], [16, 74, 6], [22, 72, 2], [24, 70, 8], [32, 72, 6], [38, 69, 2], [40, 65, 8], [48, 67, 6], [54, 69, 2], [56, 67, 8], [64, 70, 6], [70, 74, 2], [72, 79, 8], [80, 77, 6], [86, 76, 2], [88, 74, 8], [96, 76, 8], [104, 73, 8], [112, 74, 14]];
const DIS_SAD2 = [[4, 81, 1], [6, 77, 0.8], [20, 77, 0.9], [22, 74, 0.8], [36, 81, 0.9], [38, 77, 0.8], [52, 76, 0.9], [54, 72, 0.8], [68, 82, 1], [70, 79, 0.8], [84, 81, 0.9], [86, 77, 0.8], [100, 81, 0.9], [102, 76, 0.8], [116, 81, 0.8], [120, 77, 0.7]];       // the koto answers, second time round
const DIS_WARM = [[53, 57, 60], [58, 62, 65], [60, 64, 67], [53, 57, 60]], DIS_WARMK = [[0, 65, 1], [3, 69, 0.8], [6, 67, 0.7], [8, 72, 1], [16, 74, 1], [19, 72, 0.7], [20, 70, 0.9], [24, 65, 0.8], [32, 67, 0.9], [35, 72, 0.8], [38, 70, 0.7], [40, 67, 0.9], [44, 64, 0.7], [48, 65, 1], [52, 72, 0.6], [56, 77, 0.7]];

function disOut(pan, gain) { const c = SND.ctx, g = c.createGain(); g.gain.value = gain; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(DIS.out) } else g.connect(DIS.out); return g }
function disGraph() {
  const c = SND.ctx; if (DIS.out && DIS.ctx === c) return; DIS.ctx = c; DIS.air = null;
  const o = DIS.out = c.createGain(), d = c.createDelay(1), fb = c.createGain(), w = c.createGain(), hp = c.createBiquadFilter(); o.gain.value = 0.9; d.delayTime.value = 0.3; fb.gain.value = 0.3; w.gain.value = 0.16; hp.type = 'highpass'; hp.frequency.value = 700;
  o.connect(SND.master); o.connect(hp); hp.connect(d); d.connect(fb); fb.connect(d); d.connect(w); w.connect(SND.master);
  const n = Math.round(2.4 * c.sampleRate), ir = c.createBuffer(2, n, c.sampleRate), R = sndRng(9), cv = c.createConvolver(), rg = c.createGain(), rh = c.createBiquadFilter(); for (let ch = 0; ch < 2; ch++) { const D = ir.getChannelData(ch); for (let i = 0; i < n; i++) D[i] = (R() * 2 - 1) * Math.pow(1 - i / n, 3.2) }       // a wide hollow room round it
  rh.type = 'highpass'; rh.frequency.value = 260; cv.buffer = ir; rg.gain.value = 0.2; o.connect(rh); rh.connect(cv); cv.connect(rg); rg.connect(SND.master);
}
/* instruments */
function disKick(t, v) { const g = disOut(0, 0), o = sndOsc('sine', 165, t, 0.32, g); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); sndEnv(g, t, [[0, 0], [0.003, 0.62 * v], [0.09, 0.4 * v], [0.28, 0]]) }
function disTaiko(t, v, f) { const g = disOut(-0.12, 0), o = sndOsc('sine', f || 105, t, 0.7, g); o.frequency.exponentialRampToValueAtTime((f || 105) * 0.52, t + 0.22); sndEnv(g, t, [[0, 0], [0.004, 0.6 * v], [0.12, 0.3 * v], [0.65, 0]]); const n = disOut(-0.12, 0); sndEnv(n, t, [[0, 0.2 * v], [0.05, 0]]); sndNz(t, 0.06, n, 'lowpass', 1100, 300, 0.7) }
function disLead(t, m, d, v) {
  const c = SND.ctx, lp = c.createBiquadFilter(), g = disOut(0.04, 0), L = d * 0.94; lp.type = 'lowpass'; lp.Q.value = 1.5; lp.frequency.setValueAtTime(5200, t); lp.frequency.linearRampToValueAtTime(3000, t + L); lp.connect(g); sndEnv(g, t, [[0, 0], [0.012, 0.2 * v], [L * 0.7, 0.15 * v], [L + 0.05, 0]]);
  const os = [sndOsc('sawtooth', mtof(m), t, L + 0.08, lp, -8), sndOsc('sawtooth', mtof(m), t, L + 0.08, lp, 8), sndOsc('square', mtof(m), t, L + 0.08, lp)];
  if (d > 0.3) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = 6; a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(0, t + 0.16); a.gain.linearRampToValueAtTime(16, t + 0.34); l.connect(a); for (const o of os) a.connect(o.detune); l.start(t); l.stop(t + L + 0.1) }
}
function disKoto(t, m, v) { const g = disOut(-0.3, 0), lp = SND.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5600, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.28); lp.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); const o = sndOsc('sawtooth', mtof(m) * 1.022, t, 0.72, lp); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.03); sndOsc('triangle', mtof(m), t, 0.72, lp) }
function disPad(t, ms, d, v, f = 1100) { for (const [i, m] of ms.entries()) { const lp = SND.ctx.createBiquadFilter(), g = disOut(i % 2 ? 0.45 : -0.45, 0); lp.type = 'lowpass'; lp.frequency.value = f; lp.connect(g); sndEnv(g, t, [[0, 0], [Math.min(0.6, d * 0.35), 0.05 * v], [d * 0.8, 0.042 * v], [d + 0.5, 0]]); sndOsc('sawtooth', mtof(m), t, d + 0.5, lp, -7); sndOsc('sawtooth', mtof(m), t, d + 0.5, lp, 7) } }
function disSoft(t, m, d, v) {
  const c = SND.ctx, lp = c.createBiquadFilter(), g = disOut(0.05, 0); lp.type = 'lowpass'; lp.frequency.value = 2400; lp.connect(g); sndEnv(g, t, [[0, 0], [0.05, 0.15 * v], [d * 0.7, 0.12 * v], [d + 0.18, 0]]); const os = [sndOsc('triangle', mtof(m), t, d + 0.2, lp), sndOsc('sawtooth', mtof(m), t, d + 0.2, lp, 6)];
  if (d > 0.45) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = 5.2; a.gain.setValueAtTime(0, t + 0.2); a.gain.linearRampToValueAtTime(11, t + 0.5); l.connect(a); for (const o of os) a.connect(o.detune); l.start(t); l.stop(t + d + 0.2) }
}
function disClang(t, v) { const g = disOut(0.3, 0); sndEnv(g, t, [[0, 0], [0.002, 0.09 * v], [0.4, 0.035 * v], [1.9, 0]]); for (const f of [211, 337, 523, 811]) sndOsc('triangle', f, t, 2, g) }
function disGrowl(t, m, d, v) { const lp = SND.ctx.createBiquadFilter(), g = disOut(0, 0); lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(140, t); lp.frequency.linearRampToValueAtTime(620, t + d * 0.55); lp.frequency.linearRampToValueAtTime(160, t + d); lp.connect(g); sndEnv(g, t, [[0, 0], [0.08, 0.2 * v], [d * 0.8, 0.16 * v], [d, 0]]); sndOsc('sawtooth', mtof(m), t, d, lp, -9); sndOsc('sawtooth', mtof(m), t, d, lp, 9); sndOsc('square', mtof(m - 12), t, d, lp) }

const disBeat = () => DIS.phase === 1 ? DIS_16 : DIS.phase === 4 ? AFT_BEAT : DIS.sad ? (DIS.phase === 3 ? DIS_BEAT.warm : DIS_BEAT.sad) : DIS_BEAT.dark;
/* one sixteenth of the music; n counts from the start of the part */
function disStep(ph, n, t) { if (ph === 4) return aftStep(n, t); const s = n % 16, bar = (n / 16) | 0; if (ph === 3) (DIS.sad ? disWarm : disRest)(n, s, bar, t); else (DIS.sad ? disSad : disDark)(n, s, bar, t) }
const DIS_DRUM = [[[0, 1, 74], [6, 0.7, 88], [8, 0.9, 74], [11, 0.5, 100]], [[0, 1, 74], [3, 0.6, 92], [6, 0.8, 80], [10, 0.9, 74], [12, 0.5, 104], [13, 0.55, 104], [14, 0.7, 96]], [[0, 1, 74], [4, 0.45, 96], [7, 0.75, 84], [10, 0.6, 92]], [[0, 1, 74], [2, 0.4, 104], [6, 0.8, 80], [9, 0.6, 96], [12, 0.85, 74], [15, 0.6, 104]]];
const DIS_LOW = [[32, 62, 10], [48, 63, 12], [96, 62, 8], [104, 65, 8], [112, 61, 14]], DIS_LOW2 = [[16, 57, 1], [19, 58, 0.7], [24, 57, 0.8], [56, 63, 0.9], [59, 62, 0.7], [80, 65, 0.9], [83, 63, 0.8], [88, 62, 0.8], [120, 61, 0.9]];
function disDark(n, s, bar, t) {       // eight bars; the second time round other drums, and the koto speaks where the low voice did
  const q = DIS_BEAT.dark, again = (bar >> 3) % 2, b = bar % 8, h = DIS_DRUM[(again ? 2 : 0) + b % 2].find(e => e[0] === s); if (h) { disTaiko(t, h[1], h[2]); if (h[1] > 0.85) disKick(t, 0.7) }
  if (s === 0) disGrowl(t, (again ? [38, 36, 34, 37] : [38, 38, 39, 37])[b % 4], q * 15, 0.9); if (s === 8 && b % 2) disClang(t, 0.9); if (s === 0 && b % 2 === 0) disPad(t, again && b === 4 ? [50, 53, 58] : [50, 51, 57], q * 30, 0.5, 700); if (s % 4 === 2 && bar > 3) disTick(t, 0.8);
  if (again) { for (const [at, m, v] of DIS_LOW2) if (at === n % 128) disKoto(t, m + 12, v) } else for (const [at, m, d] of DIS_LOW) if (at === n % 128) disLead(t, m - 12, d * q, 0.5);
}
function disRest(n, s, bar, t) {       // the last drum dies away over the open chord; when the light piece follows, the harmony walks towards it (D minor, B flat, C, and home to F) and two notes lead into its tune
  if (n === 0) disPad(t, [50, 57, 62], DIS.hurt ? 6.5 : 5, 0.6, 700); for (const [at, m, v] of [[3, 62, 0.8], [12, 57, 0.6], [21, 65, 0.6], [29, 62, 0.7]]) if (at === n) disKoto(t, m, v); if (!DIS.hurt) return;
  if (s === 0 || (s === 8 && bar < 2)) disTaiko(t, [0.6, 0.4, 0.24, 0.12][bar] * (s ? 0.55 : 1), 74); if (n === 0) { const g = SND.ctx.createGain(); sndEnv(g, t, [[0, 0], [6, 0.02], [13, 0]]); sndNz(t, 13, g, 'bandpass', 600, 800, 0.5); g.connect(aftOut(-0.2, 0.7, 0)) }
  if (n === 26) { aftAir(t, [58, 62, 65, 69], 3.4, 0.8); aftLow(t, 46, 3, 0.7) } if (n === 48) { aftAir(t, [55, 60, 64, 67], 2.5, 0.9); aftLow(t, 48, 2.3, 0.6) } for (const [at, m, v] of [[40, 77, 0.4], [54, 67, 0.55], [59, 69, 0.65]]) if (at === n) aftPiano(t, m, v, 0.1);
}
function disSad(n, s, bar, t) {
  const q = DIS_BEAT.sad, again = (bar >> 3) % 2, c = DIS_CH[bar % 8], k = n % 128; if (s === 0) { disPad(t, c.map(m => m + 12), q * 15.5, 1.05, 1300); disSub(t, c[0] - 12, q * 14, 0.9); disTaiko(t, 0.5, 78) } if (s === 0 || s === 3 || (bar > 3 && (s === 8 || s === 11))) disHeart(t, s % 8 ? 0.35 : 0.6);
  if (s % 2 === 0) disKoto(t, [c[0], c[2], c[0] + 12, c[1] + 12, c[2] + 12, c[1] + 12, c[0] + 12, c[2]][s / 2] + 12, 0.36); if (again && s === 8) disTaiko(t, 0.35, 96);
  for (const [at, m, d] of DIS_SAD) if (at === k) disSoft(t, m, d * q * 0.95, 1.15); if (again) for (const [at, m, v] of DIS_SAD2) if (at === k) disKoto(t, m, v);
}
function disWarm(n, s, bar, t) { if (n === 48 && DIS.hurt) aftAir(t, [53, 60, 64, 69], 4, 0.8); if (s === 0 && DIS_WARM[bar]) disPad(t, DIS_WARM[bar], DIS_BEAT.warm * 15, 1.2, 900); for (const [at, m, v] of DIS_WARMK) if (at === n) disKoto(t, m, v * 1.7) }
/* waiting for it: nothing goes round. Far from the blow a lone note now and then, never the same distance apart; the last nine seconds are written out. L: seconds left (still: the clock is stopped, only the quiet part) */
function disWait(t, L, still) {
  const last = DIS.was; DIS.was = L; if (!still && last - L < 0.6) for (const [at, m, v] of DIS_OPEN) if (last > at && L <= at) disKoto(t, m, v);
  if ((still || L > 10.4) && t >= DIS.free) { const m = [62, 69, 57, 63, 70, 67, 62, 74][(DIS.rr() * 8) | 0]; disKoto(t, m, 0.4 + 0.25 * DIS.rr()); if (DIS.rr() < 0.35) disKoto(t + 0.26 + 0.2 * DIS.rr(), m === 62 ? 63 : m - 1, 0.3); if (DIS.rr() < 0.3) disSub(t, 38, 1.1, 0.6); DIS.free = t + 2.1 + DIS.rr() * 2.6 }
  if (t >= DIS.heart && (still || L > 0.6)) { const q = still ? 0 : Math.max(0, Math.min(1, 1 - L / 9.6)), v = 0.55 + 0.45 * q; disHeart(t, v); disHeart(t + 0.2, v * 0.6); DIS.heart = t + 1.5 - 0.88 * Math.pow(q, 0.8) }
  if (!still) for (const at of [6.2, 4, 2.2]) if (last > at && L <= at && last - L < 0.6) disSub(t, L < 5 ? 39 : 38, 1.1, 0.8);
}
function disHeart(t, v) { const g = disOut(0, 0), o = sndOsc('sine', 78, t, 0.3, g); o.frequency.exponentialRampToValueAtTime(41, t + 0.12); sndEnv(g, t, [[0, 0], [0.012, 0.6 * v], [0.1, 0.3 * v], [0.28, 0]]) }
function disSub(t, m, d, v) { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.03, 0.2 * v], [d * 0.7, 0.14 * v], [d, 0]]); sndOsc('triangle', mtof(m), t, d + 0.02, g); sndOsc('sine', mtof(m - 12), t, d + 0.02, g) }
function disTick(t, v) { const g = disOut(0.3, 0), o = sndOsc('triangle', 1180, t, 0.05, g); o.frequency.exponentialRampToValueAtTime(760, t + 0.03); sndEnv(g, t, [[0, 0], [0.001, 0.07 * v], [0.04, 0]]) }
function disSweep(t, d, v) { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [d * 0.6, 0.12 * v], [d, 0.4 * v], [d + 0.03, 0]]); sndNz(t, d + 0.05, g, 'bandpass', 500, 7000, 1.1) }
/* held under the waiting, and the climb before the blow: both follow the village clock, so pausing or speeding up never leaves them behind */
function disHeld() {
  if (DIS.drone) return; const c = SND.ctx, mk = (type, ms, f, q, pan) => { const lp = c.createBiquadFilter(), g = disOut(pan, 0); lp.type = 'lowpass'; lp.frequency.value = f; lp.Q.value = q; lp.connect(g); return { lp, g, os: ms.map(([m, dt]) => { const o = c.createOscillator(); o.type = type; o.frequency.value = mtof(m); o.detune.value = dt; o.connect(lp); o.start(0); return o }) } };
  DIS.drone = [mk('sawtooth', [[38, -6], [38, 6], [45, 0]], 190, 2, 0), mk('triangle', [[62, 0], [63, 0]], 1400, 0.7, -0.3), mk('sine', [[86, 0], [87, 4]], 6000, 0.7, 0.35)];
  const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = disOut(0, 0); s.buffer = SND.noise; s.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.3; s.connect(bp); bp.connect(g); s.start(0); DIS.rise = { s, bp, g, saw: mk('sawtooth', [[50, -10], [50, 10], [57, 0]], 900, 3, 0) };
}
function disHeldSet(t, wait, near, q) {       // wait: 0 or 1; q: how far up the climb is, 0 to 1
  disHeld(); const D = DIS.drone, set = (p, v, k) => p.setTargetAtTime(v, t, k), sw = 0.5 + 0.5 * Math.sin(t * 0.9), k = wait ? 0.35 : 0.06;
  set(D[0].g.gain, wait * (0.1 + 0.07 * near), k); set(D[0].lp.frequency, 170 + 260 * near + 60 * sw, 0.3); set(D[1].g.gain, wait * (0.012 + 0.03 * near) * (0.3 + 0.7 * sw), k); set(D[2].g.gain, wait * Math.max(0, near - 0.5) * 0.02 * (0.5 + 0.5 * Math.sin(t * 23)), k === 0.06 ? k : 0.04);
  const R3 = DIS.rise, v = wait * q * q; set(R3.g.gain, v * 0.42, 0.06); set(R3.bp.frequency, 320 * Math.pow(2, q * 4.4), 0.06); set(R3.saw.g.gain, v * 0.1, 0.06); set(R3.saw.lp.frequency, 500 * Math.pow(2, q * 3.2), 0.06); for (const [i, o] of R3.saw.os.entries()) set(o.frequency, mtof([50, 50, 57][i] + 13 * q * q), 0.06);
}
function disHeldOff(t) { if (!DIS.drone) return; for (const d of [...DIS.drone, DIS.rise.saw]) { d.g.gain.setTargetAtTime(0, t, 0.3); for (const o of d.os) try { o.stop(t + 2) } catch (e) { } } DIS.rise.g.gain.setTargetAtTime(0, t, 0.1); try { DIS.rise.s.stop(t + 1) } catch (e) { } DIS.drone = DIS.rise = null }
/* effects */
function disImpact(t) {
  { const g = disOut(0, 0), o = sndOsc('sine', 92, t, 3, g); o.frequency.exponentialRampToValueAtTime(24, t + 1.6); sndEnv(g, t, [[0, 0], [0.006, 1.1], [0.5, 0.75], [2.8, 0]]) }
  { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.004, 0.95], [0.14, 0.5], [1.2, 0.14], [2.6, 0]]); sndNz(t, 2.7, g, 'lowpass', 5200, 160, 0.6) }
  { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.3, 0.34], [2.5, 0.2], [6.5, 0]]); sndNz(t, 6.6, g, 'lowpass', 130, 60, 0.9) }
  for (let i = 0; i < 34; i++) { const at = t + 0.5 + DIS.rr() * 2.6, g = disOut(DIS.rr() * 1.4 - 0.7, 0); sndEnv(g, at, [[0, 0], [0.003, 0.05 + DIS.rr() * 0.1], [0.07, 0]]); sndNz(at, 0.08, g, 'bandpass', 500 + DIS.rr() * 1700, 400, 1.5) }
}
/* a tornado touches down: not a bang but a slam of air, a drum and a long shimmer */
function disSlam(t) {
  { const g = disOut(0, 0), o = sndOsc('sine', 110, t, 1.6, g); o.frequency.exponentialRampToValueAtTime(30, t + 0.7); sndEnv(g, t, [[0, 0], [0.006, 0.9], [0.3, 0.5], [1.5, 0]]) } disTaiko(t, 1, 76);
  { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.004, 0.5], [0.25, 0.2], [2, 0]]); sndNz(t, 2.1, g, 'highpass', 2600, 5200, 0.5) } { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.01, 0.6], [0.9, 0]]); sndNz(t, 1, g, 'lowpass', 1800, 160, 0.7) }
}
/* the blow of an earthquake: one deep thud with stone in it, and a rumble that rolls away under the music */
function disQuake(t, s) {
  { const g = disOut(0, 0), o = sndOsc('sine', 84, t, 2.2, g); o.frequency.exponentialRampToValueAtTime(27, t + 0.5); sndEnv(g, t, [[0, 0], [0.004, 1.15], [0.18, 0.8], [0.7, 0.35], [2.1, 0]]) } { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.002, 0.85], [0.06, 0.4], [0.5, 0.12], [1.3, 0]]); sndNz(t, 1.4, g, 'lowpass', 1900, 140, 0.8) }
  disTaiko(t, 1, 66); { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.05, 0.6], [1.4, 0.42 + 0.2 * s], [4.5, 0]]); sndNz(t, 4.6, g, 'lowpass', 150, 70, 1.1) }
  for (let i = 0; i < 16; i++) { const at = t + 0.03 + DIS.rr() * 0.7, g = disOut(DIS.rr() * 1.2 - 0.6, 0); sndEnv(g, at, [[0, 0], [0.002, 0.07 + DIS.rr() * 0.1], [0.06, 0]]); sndNz(at, 0.07, g, 'bandpass', 350 + DIS.rr() * 900, 260, 1.4) }
}
function disCrackle(t, n) { for (let i = 0; i < n; i++) { const at = t + DIS.rr() * 0.12, g = disOut(DIS.rr() * 1.2 - 0.6, 0); sndEnv(g, at, [[0, 0], [0.001, 0.05 + 0.1 * DIS.rr()], [0.015 + 0.03 * DIS.rr(), 0]]); sndNz(at, 0.05, g, 'bandpass', 1200 + DIS.rr() * 3800, 900, 1.8) } }
function disCrash(t, v) {
  { const g = disOut(DIS.rr() * 0.8 - 0.4, 0); sndEnv(g, t, [[0, 0], [0.008, 0.4 * v], [0.2, 0.15 * v], [0.75, 0]]); sndNz(t, 0.8, g, 'lowpass', 2200, 220, 0.8) }
  for (let i = 0; i < 8; i++) { const at = t + DIS.rr() * 0.4, g = disOut(DIS.rr() - 0.5, 0), o = sndOsc('triangle', 170 + DIS.rr() * 360, at, 0.07, g); o.frequency.exponentialRampToValueAtTime(90, at + 0.06); sndEnv(g, at, [[0, 0], [0.002, 0.16 * v], [0.06, 0]]); const n = disOut(DIS.rr() - 0.5, 0); sndEnv(n, at, [[0, 0.16 * v], [0.03, 0]]); sndNz(at, 0.04, n, 'bandpass', 1500 + DIS.rr() * 1500, 900, 1.6) }
}
function disAir() {       // one breath of noise for the whole disaster, shaped as it goes: a howl over a low roar
  if (DIS.air) return DIS.air; const c = SND.ctx, mk = (type, f, q, pan) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = disOut(pan, 0); s.buffer = SND.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(0); return { s, b, g } };
  return (DIS.air = [mk('lowpass', 240, 0.8, 0), mk('bandpass', 620, 5, -0.35), mk('bandpass', 980, 7, 0.35)]);
}
/* thunder: a dry crack when it is close, then a long roll that breaks up as it dies */
function disThunder(t, v, close) {
  if (close) { const g = disOut(0.1, 0); sndEnv(g, t, [[0, 0], [0.004, 0.55 * v], [0.05, 0.22 * v], [0.11, 0.4 * v], [0.32, 0]]); sndNz(t, 0.35, g, 'highpass', 900, 2600, 0.5) }
  const g = disOut(-0.1, 0), p = [[0, 0], [0.03, 0.75 * v]]; let x = 0.03; while (x < 3.1) { x += 0.12 + DIS.rr() * 0.3; p.push([x, v * (0.2 + 0.55 * DIS.rr()) * Math.pow(1 - x / 3.6, 1.3)]) } p.push([3.7, 0]); sndEnv(g, t, p); sndNz(t, 3.8, g, 'lowpass', close ? 420 : 210, 70, 0.6);
}
function disAirOff(t) { if (DIS.air) for (const a of DIS.air) { a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, 0.5); try { a.s.stop(t + 4) } catch (e) { } } DIS.air = null }
function disBlow(w, c, ph, t, still) {       // how loud and how high the air sounds right now
  const A = disAir(); let low = 0, howl = 0, f = 1;
  if (c.k === 'tornado') { const q = ph === 'warn' ? 0.35 * Math.max(0, (w.tick - c.t0) / (c.t1 - c.t0)) : ph === 'strike' ? 1 : Math.max(0, 1 - (w.tick - c.t2) / 130); low = 0.4 * q; howl = 0.3 * q; f = 0.8 + 0.4 * q }
  else if (c.k === 'quake') { const up = Math.max(0, Math.min(1, (w.tick + 3 - c.t0) / (c.t1 - c.t0))); if (ph === 'warn') howl = 0.1 + 0.55 * up * up; low = ph === 'warn' ? 0.8 + 4.2 * Math.pow(up, 1.4) : ph === 'strike' ? (0.62 + 0.3 * c.s) * Math.max(0.55, 1 - (w.tick - c.t1) / 260) : Math.max(0, 0.4 - (w.tick - c.t2) / 200); f = ph === 'warn' ? 0.45 : 0.5 }       // a roar from below
  else if (c.k === 'flood') { const lv = fldLevel(w, c), rain = calEase((w.tick - c.t0) / 160) * (1 - calEase((w.tick - c.t2 - 120) / 420)); low = 0.13 * rain + (ph === 'strike' ? 0.1 + 0.18 * lv : ph === 'after' ? 0.07 * lv : 0); howl = 0.1 * rain; f = 1.9 }       // rain, wind and rushing water
  else if (ph !== 'after') { const near = 0.085 / (Math.max(0, (c.t2 - w.tick) / 450) + 0.085); low = 0.5 * near * near; howl = 0.4 * near * near; f = 0.7 + 2.2 * near }
  if (still) low = howl = 0;
  A[0].g.gain.setTargetAtTime(low, t, 0.15); A[0].b.frequency.setTargetAtTime(240 * f, t, 0.2);
  A[1].g.gain.setTargetAtTime(howl * (0.7 + 0.3 * Math.sin(t * 2.1)), t, 0.15); A[1].b.frequency.setTargetAtTime(560 * f * (1 + 0.28 * Math.sin(t * 1.3) + 0.12 * Math.sin(t * 3.7)), t, 0.12);
  A[2].g.gain.setTargetAtTime(howl * 0.7 * (0.6 + 0.4 * Math.sin(t * 1.7 + 2)), t, 0.15); A[2].b.frequency.setTargetAtTime(900 * f * (1 + 0.24 * Math.sin(t * 1.9 + 1)), t, 0.12);
}
/* called with the music pump; true while the disaster owns the music. `now` is the audio clock.
   Before the blow the part follows the village clock, looked at a moment ahead, so the breath before it falls in the right place at any speed. After it, parts change on the bar line. */
const DIS_TAIL = { dark: 32, sad: 24 };       // bars at the very most, a little over a minute, however long it burns
function disEnd(now) { if (DIS.phase) { disAirOff(now); disHeldOff(now); DIS.end = now + 2.5 } DIS.phase = 0; DIS.c = null; return now < DIS.end }
function disPump(w, now) {
  if (!w || w.over || (typeof tt !== 'undefined' && tt) || sndFast()) return disEnd(now);
  const cur = w.cal && w.cal.cur; if (DIS.w !== w) { DIS.w = w; DIS.c = null; DIS.id = cur && w.tick > (cur.k === 'meteor' ? cur.t2 + 200 : cur.t2) ? cur.id : 0 }
  if (cur && cur.called && w.tick >= cur.t0 && cur.id !== DIS.id) {       // a new one begins, or an old one was loaded half way
    const hit = cur.k === 'meteor' ? cur.t2 : cur.t1; Object.assign(DIS, { id: cur.id, c: cur, hit, step: 0, nextT: now + 0.12, phase: 1, bars: 0, sad: !!cur.again || cur.s >= 0.7, was: 1e9, heart: 0, free: 0, rr: sndRng(cur.id * 331 + 7), boom: w.tick > hit ? 1 : 0, bolt: 0, fell: cur.tally.homes + cur.tally.stores + cur.tally.other });
    if (DIS.boom) DIS.phase = 2;
  }
  const c = DIS.c; if (!c) return disEnd(now); disGraph();
  const film = DIS.film, rate = film ? CFG.TPS : (typeof speed !== 'undefined' ? speed : 1) * CFG.TPS, still = !rate, left = t => still ? 9 : (DIS.hit - w.tick) / rate - (t - now), before = !DIS.boom, secs = before ? Math.max(0, left(now)) : 0;
  const near = still && before ? 0.4 : Math.max(0, Math.min(1, 1 - (DIS.hit - w.tick) / CFG.TPS / 14)), hold = before && !still && secs < 0.42;
  disBlow(w, c, w.tick < c.t1 ? 'warn' : w.tick < c.t2 ? 'strike' : 'after', now + 0.05, still);
  disHeldSet(now + 0.03, (before || (still && DIS.phase)) && !hold && c.k !== 'quake' ? 1 : 0, near, before && !still && c.k !== 'quake' ? Math.max(0, Math.min(1, 1 - (secs - 0.42) / 3.4)) : 0);
  if (before && (w.tick >= DIS.hit || (!still && secs < 0.36))) { DIS.boom = 1; const at = now + Math.max(0.01, secs + 0.05); if (c.k === 'quake') disQuake(at, c.s); else (c.k === 'meteor' ? disImpact : disSlam)(at);       // booked a moment ahead, so that it is heard exactly when it is seen
    DIS.phase = 2; DIS.step = 0; DIS.nextT = at + (c.k === 'meteor' ? 2.7 : 1.1) }       // it lands, and rings on alone for a moment
  if (c.k === 'flood' && !still) for (const b of fldBolts(c)) if (b.t <= w.tick && b.t > (DIS.bolt || 0) && b.t > c.t0) { DIS.bolt = b.t; if (w.tick - b.t < 40) disThunder(now + (b.big ? 0.02 : b.far ? 1.1 : 0.25), b.big ? 1 : b.far ? 0.35 : 0.6, b.big || !b.far) }
  const fell = c.tally.homes + c.tally.stores + c.tally.other; if (c.k !== 'meteor' && fell > DIS.fell && now > DIS.crashAt) { disCrash(now + 0.02, Math.min(1, 0.7 + 0.15 * (fell - DIS.fell))); DIS.fell = fell; DIS.crashAt = now + 0.25 }
  const fires = burningOf(w).length; if (fires && !still && now >= DIS.crk) { disCrackle(now + 0.02, Math.min(7, 1 + ((DIS.rr() * (1 + fires)) | 0))); DIS.crk = now + 0.12 }
  if (DIS.nextT < now) DIS.nextT = now + 0.05;
  while (DIS.nextT < now + 0.4) {
    const t = DIS.nextT, L = left(t);
    if (still) disWait(t, 99, true);       // paused: only the quiet part goes round
    else if (DIS.phase === 1) {
      if (L > 0.42 && c.k !== 'quake') { disWait(t, L); if (L < 3.6 && (DIS.step % 4 === 0 || (L < 2.4 && DIS.step % 2 === 0) || L < 1.3)) disTaiko(t, 0.12 + 0.62 * Math.pow(1 - (L - 0.42) / 3.2, 1.6), 96 + (DIS.step % 4) * 9) } DIS.step++;       // the roll quickens, then stops for a breath
    } else {
      if (DIS.step % 16 === 0) {
        const bars = DIS.step / 16, busy = fires > 0 || w.tick < c.t2 || calTrapped(w) > 0, hurt = c.tally.dead + c.tally.homes + c.tally.stores + c.tally.other > 0;       // the heavy part stays until the worst is over
        if (DIS.phase === 2 && bars >= (hurt ? 16 : 8) && bars % (DIS.sad ? 8 : 4) === 0 && (!busy || bars >= DIS_TAIL[DIS.sad ? 'sad' : 'dark'])) { DIS.phase = 3; DIS.step = 0; DIS.hurt = hurt } else if (DIS.phase === 3 && bars >= (DIS.sad || hurt ? 4 : 2)) { if (!hurt) return disEnd(now); DIS.phase = 4; DIS.step = 0 } else if (DIS.phase === 4 && bars >= AFT_BARS + 1) return disEnd(now);
      }
      disStep(DIS.phase, DIS.step++, t);
    }
    DIS.nextT += still ? DIS_16 : disBeat();
  }
  return true;
}
