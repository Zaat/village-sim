/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* v0.58 (#359): the sound of a disaster, in five parts that follow what happens rather than a fixed length.
   1 waiting: almost nothing. A low drone rubbed by the note a half step above, a slow heartbeat, one short koto phrase, then a bar of rest. Layers join as the danger nears.
   Then a sweep climbs over a drum roll, everything stops for a breath, and it hits.
   4 picking itself up: drums and bass come back while the filters open. 2 "Red Sky Alert", the fast tune, while people fight the fires. 3 calming down.
   All original; made in code, on the music switch and volume; display only. */
const DIS = { w: null, c: null, hitAt: 0, bars: 0, drone: null, rise: null, crk: 0, id: 0, phase: 0, step: 0, nextT: 0, air: null, out: null, boom: 0, fell: 0, crashAt: 0, end: 0, rr: null };
const DIS_BPM = 152, DIS_16 = 60 / DIS_BPM / 4;
const DIS_CH = [[46, 50, 53], [48, 52, 55], [45, 48, 52], [50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52], [50, 53, 57]];       // B flat, C, A minor, D minor; the second time round A major leads home
const DIS_LEAD = [[0, 77, 3], [3, 76, 3], [6, 74, 2], [8, 77, 4], [12, 79, 4], [16, 79, 3], [19, 77, 3], [22, 76, 2], [24, 72, 4], [28, 74, 2], [30, 76, 2], [32, 76, 6], [38, 72, 2], [40, 69, 4], [44, 72, 4], [48, 74, 10], [60, 69, 2], [62, 72, 2],
  [64, 74, 3], [67, 77, 3], [70, 81, 2], [72, 82, 4], [76, 81, 4], [80, 79, 3], [83, 77, 3], [86, 79, 2], [88, 84, 4], [92, 82, 2], [94, 79, 2], [96, 81, 6], [102, 79, 2], [104, 77, 2], [106, 76, 2], [108, 73, 4], [112, 74, 10], [124, 74, 2], [126, 76, 2]];
const DIS_KOTO = [74, 0, 75, 74, 0, 70, 69, 0, 67, 69, 0, 70, 69, 0, 63, 62, 0, 62, 63, 0, 67, 69, 0, 70, 74, 75, 0, 79, 75, 74, 70, 69];       // D, E flat, G, A, B flat

function disOut(pan, gain) { const c = SND.ctx, g = c.createGain(); g.gain.value = gain; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(DIS.out) } else g.connect(DIS.out); return g }
function disGraph() {
  const c = SND.ctx; if (DIS.out && DIS.ctx === c) return; DIS.ctx = c; DIS.air = null;
  const o = DIS.out = c.createGain(), d = c.createDelay(1), fb = c.createGain(), w = c.createGain(), hp = c.createBiquadFilter(); o.gain.value = 0.9; d.delayTime.value = DIS_16 * 3; fb.gain.value = 0.3; w.gain.value = 0.16; hp.type = 'highpass'; hp.frequency.value = 700;
  o.connect(SND.master); o.connect(hp); hp.connect(d); d.connect(fb); fb.connect(d); d.connect(w); w.connect(SND.master);
}
/* instruments */
function disKick(t, v) { const g = disOut(0, 0), o = sndOsc('sine', 165, t, 0.32, g); o.frequency.exponentialRampToValueAtTime(46, t + 0.09); sndEnv(g, t, [[0, 0], [0.003, 0.62 * v], [0.09, 0.4 * v], [0.28, 0]]) }
function disSnare(t, v) { const g = disOut(0.05, 0); sndEnv(g, t, [[0, 0], [0.002, 0.75 * v], [0.05, 0.34 * v], [0.19, 0]]); sndNz(t, 0.18, g, 'bandpass', 2600, 1700, 0.5); const b = disOut(0, 0), o = sndOsc('triangle', 240, t, 0.12, b); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); sndEnv(b, t, [[0, 0], [0.002, 0.45 * v], [0.1, 0]]) }
function disHat(t, v, open) { const g = disOut(0.25, 0), d = open ? 0.16 : 0.045; sndEnv(g, t, [[0, 0], [0.002, 0.3 * v], [d, 0]]); sndNz(t, d + 0.01, g, 'highpass', 7600, 8800, 0.6) }
function disTaiko(t, v, f) { const g = disOut(-0.12, 0), o = sndOsc('sine', f || 105, t, 0.7, g); o.frequency.exponentialRampToValueAtTime((f || 105) * 0.52, t + 0.22); sndEnv(g, t, [[0, 0], [0.004, 0.6 * v], [0.12, 0.3 * v], [0.65, 0]]); const n = disOut(-0.12, 0); sndEnv(n, t, [[0, 0.2 * v], [0.05, 0]]); sndNz(t, 0.06, n, 'lowpass', 1100, 300, 0.7) }
function disBass(t, m, d, v) { const c = SND.ctx, lp = c.createBiquadFilter(), g = disOut(0, 0); lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(1300, t); lp.frequency.exponentialRampToValueAtTime(260, t + d); lp.connect(g); sndEnv(g, t, [[0, 0], [0.005, 0.17 * v], [d * 0.8, 0.11 * v], [d, 0]]); sndOsc('sawtooth', mtof(m), t, d + 0.02, lp); sndOsc('square', mtof(m), t, d + 0.02, lp, 6) }
function disArp(t, m, v, pan) { const g = disOut(pan, 0), lp = SND.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3800; lp.connect(g); sndEnv(g, t, [[0, 0], [0.003, 0.13 * v], [0.1, 0]]); sndOsc('square', mtof(m), t, 0.11, lp) }
function disLead(t, m, d, v) {
  const c = SND.ctx, lp = c.createBiquadFilter(), g = disOut(0.04, 0), L = d * 0.94; lp.type = 'lowpass'; lp.Q.value = 1.5; lp.frequency.setValueAtTime(5200, t); lp.frequency.linearRampToValueAtTime(3000, t + L); lp.connect(g); sndEnv(g, t, [[0, 0], [0.012, 0.2 * v], [L * 0.7, 0.15 * v], [L + 0.05, 0]]);
  const os = [sndOsc('sawtooth', mtof(m), t, L + 0.08, lp, -8), sndOsc('sawtooth', mtof(m), t, L + 0.08, lp, 8), sndOsc('square', mtof(m), t, L + 0.08, lp)];
  if (d > 0.3) { const l = c.createOscillator(), a = c.createGain(); l.frequency.value = 6; a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(0, t + 0.16); a.gain.linearRampToValueAtTime(16, t + 0.34); l.connect(a); for (const o of os) a.connect(o.detune); l.start(t); l.stop(t + L + 0.1) }
}
function disKoto(t, m, v) { const g = disOut(-0.3, 0), lp = SND.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(5600, t); lp.frequency.exponentialRampToValueAtTime(700, t + 0.28); lp.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * v, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); const o = sndOsc('sawtooth', mtof(m) * 1.022, t, 0.72, lp); o.frequency.exponentialRampToValueAtTime(mtof(m), t + 0.03); sndOsc('triangle', mtof(m), t, 0.72, lp) }
function disStab(t, ms, d, v) { for (const [i, m] of ms.entries()) { const lp = SND.ctx.createBiquadFilter(), g = disOut(i % 2 ? 0.4 : -0.4, 0); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + d); lp.connect(g); sndEnv(g, t, [[0, 0], [0.006, 0.14 * v], [d, 0]]); sndOsc('sawtooth', mtof(m), t, d + 0.02, lp, -9); sndOsc('sawtooth', mtof(m), t, d + 0.02, lp, 9) } }

/* one sixteenth of the music. n counts from the start of the part; near, 0 to 1, is how close the danger is */
function disStep(ph, n, t, near) {
  const s = n % 16, bar = (n / 16) | 0, ch = DIS_CH[bar % 8], late = bar % 4 === 3;
  if (ph === 1) return disWait(n, s, bar, t, near || 0);
  if (ph === 3) {
    if (s === 0) { disStab(t, ch.map(m => m + 12), DIS_16 * 15, 0.7); disBass(t, ch[0] - 12, DIS_16 * 12, 0.7); disTaiko(t, 0.5) }
    if (s % 2 === 0) disKoto(t, [ch[0], ch[2], ch[1] + 12, ch[2], ch[0] + 12, ch[2], ch[1] + 12, ch[2]][s / 2] + 12, 0.6); return;
  }
  if (ph === 4) {       // after the blow: pulse first, then drums, then a fill into the tune
    const q = Math.min(1, n / (DIS.build * 16)), last = bar === DIS.build - 1;
    if (s % 4 === 0) disKick(t, 0.6 + 0.4 * q); disBass(t, (bar % 2 ? 39 : 38) - (s % 4 === 2 ? 0 : 12), DIS_16 * 0.9, 0.55 + 0.45 * q);
    if (s % 2 === 0) disHat(t, 0.3 + 0.7 * q, s % 4 === 2 && q > 0.5); const k = DIS_KOTO[n % 32]; if (k) disKoto(t, k, 0.45 + 0.4 * q);
    if (s === 0 || (s === 10 && bar % 2)) disTaiko(t, 0.9, s ? 118 : 88); if (bar && (s === 4 || s === 12)) disSnare(t, 0.7);
    if (last && s >= 8) disSnare(t, 0.25 + 0.75 * (s - 8) / 7); if (last && s === 8) disSweep(t, DIS_16 * 8, 0.5); return;
  }
  if (s % 4 === 0) disKick(t, 1); if (s === 4 || s === 12 || (late && s >= 13)) disSnare(t, 1); disHat(t, s % 4 === 2 ? 1 : 0.45, s % 4 === 2);
  if (bar % 2 === 0) for (const [at, v, f] of [[0, 1, 88], [6, 0.65, 118], [10, 0.8, 100], [14, 0.6, 128], [15, 0.7, 128]]) if (s === at) disTaiko(t, v * 0.55, f);
  disBass(t, ch[0] - (s % 4 === 2 ? 0 : 12), DIS_16 * 0.9, s % 4 === 0 ? 0.7 : 1);
  disArp(t, [ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1] + 12][n % 6] + 24, 0.9, s % 2 ? 0.5 : -0.5);
  if (s === 0 || s === 3 || s === 6 || s === 11) disStab(t, ch.map(m => m + 12), DIS_16 * 1.8, 0.8);
  for (const [at, m, d] of DIS_LEAD) if (at === n % 128) disLead(t, m, d * DIS_16, 1);
  if (s % 2 === 0 && late) { const k = DIS_KOTO[((n / 2) | 0) % 32]; if (k) disKoto(t, k + 12, 1) }
}
/* waiting for it: sparse, low and a little wrong */
function disWait(n, s, bar, t, near) {
  if (s === 0 || s === 3 || (near > 0.55 && (s === 8 || s === 11))) disHeart(t, (s % 8 ? 0.6 : 1) * (0.55 + 0.45 * near));
  if (bar % 2 === 0) { const k = DIS_KOTO[s]; if (k && (near > 0.3 || bar % 4 === 0 || s < 8)) disKoto(t, k, 0.42 + 0.2 * near) } else if (s === 8) disKoto(t, near > 0.5 ? 63 : 62, 0.3);       // question, then silence
  if (near > 0.3 && s % 4 === 0 && bar % 2) disSub(t, s < 8 ? 38 : 39, DIS_16 * 3.4, 0.5 + 0.5 * near);
  if (near > 0.45 && s % 4 === 2) disTick(t, 0.5 + 0.5 * near); if (near > 0.72 && s % 2 === 1) disTick(t, 0.35);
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
function disCrackle(t, n) { for (let i = 0; i < n; i++) { const at = t + DIS.rr() * 0.12, g = disOut(DIS.rr() * 1.2 - 0.6, 0); sndEnv(g, at, [[0, 0], [0.001, 0.05 + 0.1 * DIS.rr()], [0.015 + 0.03 * DIS.rr(), 0]]); sndNz(at, 0.05, g, 'bandpass', 1200 + DIS.rr() * 3800, 900, 1.8) } }
function disCrash(t, v) {
  { const g = disOut(DIS.rr() * 0.8 - 0.4, 0); sndEnv(g, t, [[0, 0], [0.008, 0.4 * v], [0.2, 0.15 * v], [0.75, 0]]); sndNz(t, 0.8, g, 'lowpass', 2200, 220, 0.8) }
  for (let i = 0; i < 8; i++) { const at = t + DIS.rr() * 0.4, g = disOut(DIS.rr() - 0.5, 0), o = sndOsc('triangle', 170 + DIS.rr() * 360, at, 0.07, g); o.frequency.exponentialRampToValueAtTime(90, at + 0.06); sndEnv(g, at, [[0, 0], [0.002, 0.16 * v], [0.06, 0]]); const n = disOut(DIS.rr() - 0.5, 0); sndEnv(n, at, [[0, 0.16 * v], [0.03, 0]]); sndNz(at, 0.04, n, 'bandpass', 1500 + DIS.rr() * 1500, 900, 1.6) }
}
function disAir() {       // one breath of noise for the whole disaster, shaped as it goes: a howl over a low roar
  if (DIS.air) return DIS.air; const c = SND.ctx, mk = (type, f, q, pan) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = disOut(pan, 0); s.buffer = SND.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(g); s.start(0); return { s, b, g } };
  return (DIS.air = [mk('lowpass', 240, 0.8, 0), mk('bandpass', 620, 5, -0.35), mk('bandpass', 980, 7, 0.35)]);
}
function disAirOff(t) { if (DIS.air) for (const a of DIS.air) { a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, 0.5); try { a.s.stop(t + 4) } catch (e) { } } DIS.air = null }
function disBlow(w, c, ph, t, still) {       // how loud and how high the air sounds right now
  const A = disAir(); let low = 0, howl = 0, f = 1;
  if (c.k === 'tornado') { const q = ph === 'warn' ? 0.35 * Math.max(0, (w.tick - c.t0) / (c.t1 - c.t0)) : ph === 'strike' ? 1 : Math.max(0, 1 - (w.tick - c.t2) / 130); low = 0.4 * q; howl = 0.3 * q; f = 0.8 + 0.4 * q }
  else if (ph !== 'after') { const near = 0.085 / (Math.max(0, (c.t2 - w.tick) / 450) + 0.085); low = 0.5 * near * near; howl = 0.4 * near * near; f = 0.7 + 2.2 * near }
  if (still) low = howl = 0;
  A[0].g.gain.setTargetAtTime(low, t, 0.15); A[0].b.frequency.setTargetAtTime(240 * f, t, 0.2);
  A[1].g.gain.setTargetAtTime(howl * (0.7 + 0.3 * Math.sin(t * 2.1)), t, 0.15); A[1].b.frequency.setTargetAtTime(560 * f * (1 + 0.28 * Math.sin(t * 1.3) + 0.12 * Math.sin(t * 3.7)), t, 0.12);
  A[2].g.gain.setTargetAtTime(howl * 0.7 * (0.6 + 0.4 * Math.sin(t * 1.7 + 2)), t, 0.15); A[2].b.frequency.setTargetAtTime(900 * f * (1 + 0.24 * Math.sin(t * 1.9 + 1)), t, 0.12);
}
/* called with the music pump; true while the disaster owns the music. `now` is the audio clock.
   Before the blow the part follows the village clock, looked at a moment ahead, so the breath before it falls in the right place at any speed. After it, parts change on the bar line. */
const DIS_TAIL = 40;       // bars of the fast tune at the very most, however long it burns
function disEnd(now) { if (DIS.phase) { disAirOff(now); disHeldOff(now); DIS.end = now + 2.5 } DIS.phase = 0; DIS.c = null; return now < DIS.end }
function disPump(w, now) {
  if (!w || w.over || (typeof tt !== 'undefined' && tt) || sndFast()) return disEnd(now);
  const cur = w.cal && w.cal.cur; if (DIS.w !== w) { DIS.w = w; DIS.c = null; DIS.id = cur && w.tick > (cur.k === 'tornado' ? cur.t2 : cur.t2 + 200) ? cur.id : 0 }
  if (cur && cur.called && w.tick >= cur.t0 && cur.id !== DIS.id) {       // a new one begins, or an old one was loaded half way
    const hit = cur.k === 'tornado' ? cur.t1 : cur.t2; Object.assign(DIS, { id: cur.id, c: cur, hit, step: 0, nextT: now + 0.12, phase: 1, bars: 0, build: cur.k === 'tornado' ? 4 : 2, rr: sndRng(cur.id * 331 + 7), boom: w.tick > hit ? 1 : 0, fell: cur.tally.homes + cur.tally.stores + cur.tally.other });
    if (DIS.boom) DIS.phase = 4;
  }
  const c = DIS.c; if (!c) return disEnd(now); disGraph();
  const film = DIS.film, rate = film ? CFG.TPS : (typeof speed !== 'undefined' ? speed : 1) * CFG.TPS, still = !rate, left = t => still ? 9 : (DIS.hit - w.tick) / rate - (t - now), before = !DIS.boom, secs = before ? Math.max(0, left(now)) : 0;
  const near = still && before ? 0.4 : Math.max(0, Math.min(1, 1 - (DIS.hit - w.tick) / CFG.TPS / 14)), hold = before && !still && secs < 0.42;
  disBlow(w, c, w.tick < c.t1 ? 'warn' : w.tick < c.t2 ? 'strike' : 'after', now + 0.05, still);
  disHeldSet(now + 0.03, (before || (still && DIS.phase)) && !hold ? 1 : 0, near, before && !still ? Math.max(0, Math.min(1, 1 - (secs - 0.42) / 3.4)) : 0);
  if (before && w.tick >= DIS.hit) { DIS.boom = 1; (c.k === 'meteor' ? disImpact : disSlam)(now + 0.02); DIS.phase = 4; DIS.step = 0; DIS.nextT = now + (c.k === 'meteor' ? 2.7 : 1.1) }       // it lands, and rings on alone for a moment
  const fell = c.tally.homes + c.tally.stores + c.tally.other; if (c.k === 'tornado' && fell > DIS.fell && now > DIS.crashAt) { disCrash(now + 0.02, Math.min(1, 0.7 + 0.15 * (fell - DIS.fell))); DIS.fell = fell; DIS.crashAt = now + 0.25 }
  const fires = burningOf(w).length; if (fires && !still && now >= DIS.crk) { disCrackle(now + 0.02, Math.min(7, 1 + ((DIS.rr() * (1 + fires)) | 0))); DIS.crk = now + 0.12 }
  if (DIS.nextT < now) DIS.nextT = now + 0.05;
  while (DIS.nextT < now + 0.4) {
    const t = DIS.nextT, L = left(t);
    if (still) { disStep(1, DIS.step, t, 0.35); DIS.step = (DIS.step + 1) % 128 }       // paused: only the quiet part goes round
    else if (DIS.phase === 1) {
      if (L > 0.42) { disStep(1, DIS.step, t, near); if (L < 3.6 && (DIS.step % 4 === 0 || (L < 2.4 && DIS.step % 2 === 0) || L < 1.3)) disTaiko(t, 0.12 + 0.62 * Math.pow(1 - (L - 0.42) / 3.2, 1.6), 96 + (DIS.step % 4) * 9) } DIS.step++;       // the roll quickens, then stops for a breath
    } else {
      if (DIS.step % 16 === 0) {
        const bars = DIS.step / 16, busy = fires > 0 || w.tick < c.t2;
        if (DIS.phase === 4 && bars >= DIS.build) { DIS.phase = 2; DIS.step = 0 } else if (DIS.phase === 2 && bars >= 8 && bars % 4 === 0 && (!busy || bars >= DIS_TAIL)) { DIS.phase = 3; DIS.step = 0 } else if (DIS.phase === 3 && bars >= 4) return disEnd(now);
      }
      disStep(DIS.phase, DIS.step++, t, 1);
    }
    DIS.nextT += DIS_16;
  }
  return true;
}
