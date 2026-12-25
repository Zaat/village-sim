/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* v0.58 (#359): the sound of a disaster. "Red Sky Alert" is an original tune in the manner of Japanese electronic game music: fast and minor, driving bass and drums,
   a koto in an old Japanese scale, a bright synth melody. It builds while the danger comes, opens up when it strikes, and calms down after.
   With it: wind for the tornado, a roar and a blow for the meteor, and the crash of falling buildings. Same switch and volume as the music; display only. */
const DIS = { id: 0, phase: 0, step: 0, nextT: 0, air: null, out: null, boom: 0, fell: 0, crashAt: 0, end: 0, rr: null };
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

/* one sixteenth of the tune. 1 building, 2 at full strength, 3 calming down */
function disStep(ph, n, t) {
  const s = n % 16, bar = (n / 16) | 0, ch = DIS_CH[bar % 8], late = bar % 4 === 3;
  if (ph === 3) {
    if (s === 0) { disStab(t, ch.map(m => m + 12), DIS_16 * 15, 0.7); disBass(t, ch[0] - 12, DIS_16 * 12, 0.7); disTaiko(t, 0.5) }
    if (s % 2 === 0) disKoto(t, [ch[0], ch[2], ch[1] + 12, ch[2], ch[0] + 12, ch[2], ch[1] + 12, ch[2]][s / 2] + 12, 0.6); return;
  }
  const full = ph === 2, up = full ? 1 : Math.min(1, 0.55 + bar * 0.09);
  if (s % 4 === 0) disKick(t, full ? 1 : 0.8 * up);
  if (full ? s === 4 || s === 12 || (late && s >= 13) : bar >= 2 && (s === 4 || s === 12)) disSnare(t, full ? 1 : 0.6);
  if (full || bar >= 1) disHat(t, (s % 4 === 2 ? 1 : 0.45) * up, s % 4 === 2);
  for (const [at, v, f] of [[0, 1, 88], [6, 0.65, 118], [10, 0.8, 100], [14, 0.6, 128], [15, 0.7, 128]]) if (s === at && (!full || bar % 2 === 0)) disTaiko(t, v * (full ? 0.55 : up), f);
  disBass(t, (full ? ch[0] : bar % 4 === 3 ? 39 : 38) - (s % 4 === 2 ? 0 : 12), DIS_16 * 0.9, (s % 4 === 0 ? 0.7 : 1) * up);
  if (full) {
    const a = [ch[0], ch[1], ch[2], ch[0] + 12, ch[2], ch[1] + 12][n % 6] + 24; disArp(t, a, 0.9, s % 2 ? 0.5 : -0.5);
    if (s === 0 || s === 3 || s === 6 || s === 11) disStab(t, ch.map(m => m + 12), DIS_16 * 1.8, 0.8);
    for (const [at, m, d] of DIS_LEAD) if (at === n % 128) disLead(t, m, d * DIS_16, 1);
    if (s % 2 === 0 && bar % 4 === 3) { const k = DIS_KOTO[((n / 2) | 0) % 32]; if (k) disKoto(t, k + 12, 1) }
  } else {
    const k = DIS_KOTO[n % 32]; if (k) disKoto(t, k, 0.75 + 0.25 * up);
    if (bar % 2 === 1 && (s === 0 || s === 3)) disStab(t, [50, 51, 57, 62], DIS_16 * 2.4, up);
    if (bar >= 4) disArp(t, [62, 69, 74, 75][n % 4] + 12, 0.5 * up, s % 2 ? 0.5 : -0.5);
  }
}
/* effects */
function disImpact(t) {
  { const g = disOut(0, 0), o = sndOsc('sine', 92, t, 3, g); o.frequency.exponentialRampToValueAtTime(24, t + 1.6); sndEnv(g, t, [[0, 0], [0.006, 1.1], [0.5, 0.75], [2.8, 0]]) }
  { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.004, 0.95], [0.14, 0.5], [1.2, 0.14], [2.6, 0]]); sndNz(t, 2.7, g, 'lowpass', 5200, 160, 0.6) }
  { const g = disOut(0, 0); sndEnv(g, t, [[0, 0], [0.3, 0.34], [2.5, 0.2], [6.5, 0]]); sndNz(t, 6.6, g, 'lowpass', 130, 60, 0.9) }
  for (let i = 0; i < 34; i++) { const at = t + 0.5 + DIS.rr() * 2.6, g = disOut(DIS.rr() * 1.4 - 0.7, 0); sndEnv(g, at, [[0, 0], [0.003, 0.05 + DIS.rr() * 0.1], [0.07, 0]]); sndNz(at, 0.08, g, 'bandpass', 500 + DIS.rr() * 1700, 400, 1.5) }
}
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
function disWant(w, c) {
  if (!c || !c.called || w.over || w.tick < c.t0) return 0; const ph = calPhase(w);
  if (c.k === 'tornado') return ph === 'warn' ? 1 : ph === 'strike' ? 2 : 3;
  if (w.tick < c.t2 - 300) return 1; if (w.tick < c.t2) return 2; const a = w.tick - c.t2; return a < 55 ? -1 : a < 420 && burningOf(w).length ? 1 : a < 620 ? 3 : 0;       // the blow falls into silence, then the fire-fighting
}
/* called with the music pump; true while the disaster owns the music. `now` is the audio clock. */
function disPump(w, now) {
  const c = w && w.cal && w.cal.cur, want = typeof tt !== 'undefined' && tt || sndFast() ? 0 : disWant(w, c);
  if (!want) { if (DIS.phase) { disAirOff(now); DIS.phase = 0; DIS.id = 0; DIS.end = now + 2.5 } return now < DIS.end }
  disGraph(); const still = typeof speed !== 'undefined' && speed === 0 && !DIS.film;
  if (DIS.id !== c.id) { DIS.id = c.id; DIS.step = 0; DIS.nextT = now + 0.12; DIS.phase = want; DIS.rr = sndRng(c.id * 331 + 7); DIS.boom = w.tick >= c.t2 ? 1 : 0; DIS.fell = w.tick < c.t1 ? 0 : c.tally.homes + c.tally.stores + c.tally.other }
  disBlow(w, c, calPhase(w), now + 0.05, still);
  if (c.k === 'meteor' && !DIS.boom && w.tick >= c.t2) { DIS.boom = 1; disImpact(now + 0.02) }
  const fell = c.tally.homes + c.tally.stores + c.tally.other; if (c.k === 'tornado' && fell > DIS.fell && now > DIS.crashAt) { disCrash(now + 0.02, Math.min(1, 0.7 + 0.15 * (fell - DIS.fell))); DIS.fell = fell; DIS.crashAt = now + 0.25 }
  if (want < 0) { DIS.phase = want; DIS.nextT = now + 0.1; DIS.step = 0; return true }
  if (DIS.nextT < now) DIS.nextT = now + 0.05;
  while (DIS.nextT < now + 0.4) {
    if (DIS.phase !== want && (DIS.step % 16 === 0 || DIS.phase < 0)) { if (want === 2 && DIS.phase === 1) disCrash(DIS.nextT, 0.5); DIS.phase = want; DIS.step = 0 }       // a new part starts on the bar line
    disStep(still && DIS.phase === 2 ? 1 : DIS.phase, DIS.step, DIS.nextT); DIS.step++; DIS.nextT += DIS_16;
  }
  return true;
}
