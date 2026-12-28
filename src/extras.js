/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* extras.js — v0.60: small things for the eye and the ear. Display only: the village never knows.
   The gliding camera, cloud shadows, flowers on old scars, a sound for a birth or a finished building close by, the tune for a race that is won,
   the list of films to watch again (#411), and the window with all achievements (#351). */

/* ---------- the camera glides (#427) ---------- */
const exCalm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/* call it after the camera was set to a new place, with where it was before: it goes back there and glides over */
function camFrom(c0, ms) {
  const c = R.cam, to = { x: c.x, y: c.y, z: c.z }; R.glide = null; if (exCalm || document.hidden || !c0 || Math.hypot(to.x - c0.x, to.y - c0.y) < 4 && Math.abs(to.z / c0.z - 1) < .01) return;
  c.x = c0.x; c.y = c0.y; c.z = c0.z; R.glide = { from: { ...c0 }, to, t0: performance.now(), ms: ms || 480 };
}
function camGlideStep(now, dt) {
  const G = R.glide, c = R.cam; if (G) { const u = Math.min(1, Math.max(0, (now - G.t0) / G.ms)), k = u * u * (3 - 2 * u), z = Math.exp(Math.log(G.from.z) + (Math.log(G.to.z) - Math.log(G.from.z)) * k); c.x = G.from.x + (G.to.x - G.from.x) * k; c.y = G.from.y + (G.to.y - G.from.y) * k; c.z = z; if (u >= 1) R.glide = null }
  const W = R.wheel; if (W) { const k = Math.abs(W.f) < .004 ? 1 : Math.min(1, dt / 60); zoomAt(Math.exp(W.f * k), W.x, W.y); W.f *= 1 - k; if (k >= 1) R.wheel = null }
}
/* a new world opens on the whole map and comes down to the first fire */
function camOpening() { if (exCalm || !R.cam) return; const c = R.cam, to = { x: c.x, y: c.y, z: c.z }; camFrom({ x: CFG.W * CFG.T / 2, y: CFG.H * CFG.T / 2, z: minZoom() }, 3600); if (!R.glide) Object.assign(c, to) }
if (typeof addEventListener === 'function') for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel']) addEventListener(ev, () => { if (typeof R !== 'undefined') { R.glide = null; if (ev !== 'wheel') R.wheel = null } }, { capture: true, passive: true });

/* ---------- cloud shadows drifting over the land by day (#427) ---------- */
let exCloud = null;
function cloudShadows(g, w, tlx, tly, z, dark, now) {
  if (dark > .3 || R.vw < 40) return; if (!exCloud) { exCloud = document.createElement('canvas'); exCloud.width = 192; exCloud.height = 120; const q = exCloud.getContext('2d'); for (let i = 0; i < 9; i++) { const x = 45 + (i * 37) % 104, y = 38 + (i * 23) % 44, r = 24 + (i * 13) % 17, G = q.createRadialGradient(x, y, 1, x, y, r); G.addColorStop(0, 'rgba(12,24,44,.34)'); G.addColorStop(.55, 'rgba(12,24,44,.2)'); G.addColorStop(1, 'rgba(12,24,44,0)'); q.fillStyle = G; q.fillRect(x - r, y - r, r * 2, r * 2) } }
  const T = CFG.T, W = CFG.W * T + 900, H = CFG.H * T, n = Math.min(9, 3 + Math.round(CFG.W / 40)), a0 = g.globalAlpha, sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.globalAlpha = (w.season === 3 ? .3 : .42) * (1 - dark / .3);
  for (let i = 0; i < n; i++) { const h = hash2(i * 7 + 3, w.seed & 1023), k = 1.6 + (h % 100) / 60, bw = 192 * k, bh = 120 * k, x = ((h % 9973) / 9973 * W + now * (.009 + (h >> 7 & 7) * .0007)) % W - 450, y = ((h >> 5) % 997) / 997 * H - bh / 2, sx = (x - tlx) * z, sy = (y - tly) * z; if (sx > R.vw || sy > R.vh || sx + bw * z < 0 || sy + bh * z < 0) continue; g.drawImage(exCloud, sx, sy, bw * z, bh * z) }
  g.globalAlpha = a0; g.imageSmoothingEnabled = sm;
}

/* ---------- flowers where the ground was torn (#427): from the second summer or spring on, for a few years ---------- */
const EX_FLOWERS = ['#ffffff', '#ffd84a', '#ff8fb1', '#b48cff', '#ff7a5a'];
function scarFlowers(w) {
  const C = w.cal; if (!C || w.season > 1) return []; const Y = CFG.DPS * 4, key = w.day + ':' + C.marks.length; if (C === scarFlowers.c && scarFlowers.k === key) return scarFlowers.l; const out = [];
  for (const m of C.marks) { const age = w.day - m.day; if ((m.k !== 'crater' && m.k !== 'track') || age < CFG.DPS * 2 || age > Y * 5 || (m.k === 'crater' && m.wet)) continue; const n = m.k === 'crater' ? Math.round(m.r * m.r * 9) : 90;
    for (let i = 0; i < Math.min(160, n); i++) { const h = hash2(i * 13 + 5, (m.t | 0) & 8191), a = (h % 6283) / 1000, d = Math.sqrt(((h >> 9) % 1000) / 1000), at = m.k === 'track' ? tornadoAt(m, ((h >> 4) % 1000) / 1000) : m, r = m.k === 'track' ? m.r * .8 : m.r * 1.15, x = at.x + Math.cos(a) * d * r, y = at.y + Math.sin(a) * d * r * .85, j = (y | 0) * CFG.W + (x | 0); if (w.terr[j] <= TERR.SHALLOW || w.bmap[j] || w.road[j]) continue; out.push([x, y, EX_FLOWERS[(h >> 3) % 5]]) } }
  scarFlowers.c = C; scarFlowers.k = key; return scarFlowers.l = out;
}
function drawScarFlowers(g, w) { const T = CFG.T; for (const [x, y, k] of scarFlowers(w)) { const X = Math.round(x * T), Y = Math.round(y * T); g.fillStyle = '#4f8a3a'; g.fillRect(X, Y, 1, 3); g.fillStyle = k; g.fillRect(X - 1, Y - 2, 3, 2) } }

/* ---------- a small sound when a child is born or a building is finished in view, at a calm speed (#427) ---------- */
const EXS = { w: null, v: 0, b: 0, at: 0 };
function exLife(w, now) {
  const mv = w.vills.reduce((m, v) => Math.max(m, v.id), 0); let mb = 0; for (const b of w.buildings.keys()) if (b > mb) mb = b;
  const known = EXS.w === w, inView = (x, y) => { const c = R.cam, T = CFG.T; return Math.abs(x * T - c.x) * c.z < R.vw / 2 && Math.abs(y * T - c.y) * c.z < R.vh / 2 && c.z > 1 };
  if (known && speed > 0 && speed <= 3 && !viewCol && now - EXS.at > 9000) {
    const born = mv > EXS.v && w.vills.find(v => v.id > EXS.v && v.stage() === 'infant' && inView(v.x, v.y)), built = !born && mb > EXS.b && [...w.buildings.values()].find(b => b.id > EXS.b && inView(b.x, b.y));
    if (born) { EXS.at = now; exChime([[0, 76], [.13, 79], [.27, 84]]) } else if (built) { EXS.at = now; exKnock() }
  }
  EXS.w = w; EXS.v = mv; EXS.b = mb;
}
function exChime(l) { if (!sndFxOk()) return; const t = SND.ctx.currentTime + .03; for (const [d, m] of l) { const g = sndOut(0.1, .4); sndEnv(g, t + d, [[0, 0], [.006, .07], [.25, .025], [.9, 0]]); sndOsc('sine', mtof(m), t + d, .95, g); const h = sndOut(-.1, .4); sndEnv(h, t + d, [[0, 0], [.004, .018], [.2, 0]]); sndOsc('sine', mtof(m + 24), t + d, .25, h) } }
function exKnock() { if (!sndFxOk()) return; const t = SND.ctx.currentTime + .03; [0, .16, .32].forEach((d, i) => { const g = sndOut(-.1, .2), o = sndOsc('triangle', 520 - i * 40, t + d, .09, g); o.frequency.exponentialRampToValueAtTime(240, t + d + .05); sndEnv(g, t + d, [[0, 0], [.002, .13], [.08, 0]]) }); exChime([[.55, 72], [.55, 79]]) }

/* ---------- a race that is won (#425): the fast tune Albert liked, once through and home in a major key ---------- */
const WIN = { on: false, w: null, n: 0, t: 0 }, WIN_16 = 60 / 152 / 4, WIN_BARS = 18;
const WIN_CH = [[46, 50, 53], [48, 52, 55], [45, 48, 52], [50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52], [50, 53, 57]];
const WIN_LEAD = [[0, 77, 3], [3, 76, 3], [6, 74, 2], [8, 77, 4], [12, 79, 4], [16, 79, 3], [19, 77, 3], [22, 76, 2], [24, 72, 4], [28, 74, 2], [30, 76, 2], [32, 76, 6], [38, 72, 2], [40, 69, 4], [44, 72, 4], [48, 74, 10], [60, 69, 2], [62, 72, 2],
  [64, 74, 3], [67, 77, 3], [70, 81, 2], [72, 82, 4], [76, 81, 4], [80, 79, 3], [83, 77, 3], [86, 79, 2], [88, 84, 4], [92, 82, 2], [94, 79, 2], [96, 81, 6], [102, 79, 2], [104, 77, 2], [106, 76, 2], [108, 73, 4], [112, 74, 10], [124, 74, 2], [126, 76, 2]];
function winPlay(w) { if (!SND.on || !SND.ctx) return; if (typeof songEnd === 'function') songEnd(.4); disGraph(); Object.assign(WIN, { on: true, w, n: 0, t: SND.ctx.currentTime + .5 }); SND.q = [] }
function winStep(n, t) {
  const s = n % 16, bar = (n / 16) | 0; const D = WIN_16;
  if (bar >= 16) { if (s === 0 && bar === 16) { disKick(t, 1); disTaiko(t, 1, 88); [50, 54, 57, 62, 66].forEach((m, i) => disLead(t, m + 12, D * 26, i ? .32 : .5)); winSaw(t, [50, 57, 62], D * 26, .5); disSub(t, 38, D * 26, 1) } return }
  const ch = WIN_CH[bar % 8], late = bar % 4 === 3, up = bar === 15; if (s % 4 === 0) disKick(t, .9); if (s === 4 || s === 12 || (late && s >= 13)) winSnare(t, .9); winHat(t, s % 4 === 2 ? .9 : .4, s % 4 === 2);
  if (bar % 2 === 0) for (const [a, v, f] of [[0, 1, 88], [6, .65, 118], [10, .8, 100], [14, .6, 128]]) if (s === a) disTaiko(t, v * .5, f);
  winBass(t, ch[0] - (s % 4 === 2 ? 0 : 12), D * .9, s % 4 === 0 ? .7 : 1); if (s === 0 || s === 3 || s === 6 || s === 11) winSaw(t, ch.map(m => m + 12), D * 1.8, .8);
  if (!up || s < 8) for (const [a, m, d] of WIN_LEAD) if (a === n % 128) disLead(t, m, d * D, 1);
}
function winHat(t, v, open) { const g = disOut(.25, 0), d = open ? .16 : .045; sndEnv(g, t, [[0, 0], [.002, .28 * v], [d, 0]]); sndNz(t, d + .01, g, 'highpass', 7600, 8800, .6) }
function winSnare(t, v) { const g = disOut(.05, 0); sndEnv(g, t, [[0, 0], [.002, .7 * v], [.05, .32 * v], [.19, 0]]); sndNz(t, .18, g, 'bandpass', 2600, 1700, .5) }
function winBass(t, m, d, v) { const lp = SND.ctx.createBiquadFilter(), g = disOut(0, 0); lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(1300, t); lp.frequency.exponentialRampToValueAtTime(260, t + d); lp.connect(g); sndEnv(g, t, [[0, 0], [.005, .16 * v], [d * .8, .1 * v], [d, 0]]); sndOsc('sawtooth', mtof(m), t, d + .02, lp); sndOsc('square', mtof(m), t, d + .02, lp, 6) }
function winSaw(t, ms, d, v) { ms.forEach((m, i) => { const lp = SND.ctx.createBiquadFilter(), g = disOut(i % 2 ? .4 : -.4, 0); lp.type = 'lowpass'; lp.frequency.setValueAtTime(4200, t); lp.frequency.exponentialRampToValueAtTime(900, t + d); lp.connect(g); sndEnv(g, t, [[0, 0], [.006, .13 * v], [d, 0]]); sndOsc('sawtooth', mtof(m), t, d + .02, lp, -9); sndOsc('sawtooth', mtof(m), t, d + .02, lp, 9) }) }
/* true while the tune owns the music */
function winPump(now) { if (!WIN.on) return false; if (SND.world !== WIN.w) { WIN.on = false; return false } if (WIN.t < now) WIN.t = now + .05; while (WIN.t < now + .5) { if (WIN.n < WIN_BARS * 16) winStep(WIN.n, WIN.t); WIN.n++; WIN.t += WIN_16 } if (WIN.n > (WIN_BARS + 1) * 16) { WIN.on = false; return false } return true }

/* ---------- every film this village has had, to watch again (#411) ---------- */
function filmsHad(w) {
  const S = w && w.space, out = []; if (!S || typeof FILMS === 'undefined') return out; for (const id of ['rocket', 'satellite', 'probe', 'crew', 'station']) if (FILMS[id] && S.m && S.m[id]) out.push({ id, name: i18n(FILMS[id].name), sub: i18n(FILMS[id].sub), day: S.m[id].day || (typeof S.m[id] === 'number' ? S.m[id] : 0) });
  for (const c of S.colonies || []) out.push({ id: 'colony', c, name: i18n('{name} sets off', { name: c.name }), sub: i18n(FILMS.colony.sub), day: c.day || 0 }); return out;
}
function filmsOpen() {
  const l = filmsHad(world); modal(i18n('Watch again'), l.length ? `<div class="exlist">${l.map((f, i) => `<button data-fi="${i}"><b>▶ ${escapeHtml(f.name)}</b><span class="hint">${escapeHtml(f.sub)}${f.c && f.c.year ? ' · ' + escapeHtml(i18n('year {n}', { n: f.c.year })) : ''}</span></button>`).join('')}</div>` : `<div class="hint">${i18n('Films come with the space age: the first rocket, a satellite, a probe, a crew, a station, a colony.')}</div>`);
  $('modal_b').querySelectorAll('[data-fi]').forEach(b => { b.onclick = () => { const f = l[+b.dataset.fi]; modalClose(); if (CS.on) return; if (f.c) csReplay(world, f.c); else csBegin(world, null, performance.now(), { name: villageName(world), body: world.space.body }, f.id) } });
}

/* ---------- all achievements in one window, with points (#351) ---------- */
const achPts = a => a.tier ? 100 : /^(alone|colony|crew|find|second_stars|age5|pop1000)$/.test(a.id) ? 25 : 10;
const achScore = w => { const g = new Set(achGot(w).map(x => x.id)); return ACH.reduce((n, a) => n + (g.has(a.id) ? achPts(a) : 0), 0) };
function achOpen() {
  const w = world, got = new Map(achGot(w).map(g => [g.id, g])), all = ACH.reduce((n, a) => n + achPts(a), 0), by = new Map(); for (const a of ACH) (by.get(a.g) || by.set(a.g, []).get(a.g)).push(a);
  modal(i18n('Achievements'), `<div class="exscore"><b>${achScore(w)}</b> <span class="hint">${i18n('of {n} points', { n: all })} · ${i18n('{a} of {b}', { a: got.size, b: ACH.length })}</span></div>` + [...by].map(([g, l]) => `<h4>${escapeHtml(i18n(g))}</h4>${l.map(a => { const q = got.get(a.id); return `<div class="exach${q ? ' got' : ''}"><span class="st">${q ? '★' : '☆'}</span><span><b>${escapeHtml(i18n(a.name))}</b><br><span class="hint">${escapeHtml(i18n(a.text))}</span></span><span class="hint pt">${q ? escapeHtml(i18n('year {n}', { n: q.year })) + '<br>' : ''}${achPts(a)}</span></div>` }).join('')}`).join(''));
}

/* ---------- a grave that can be read (#431) ---------- */
function graveAt(w, x, y, r) { let best = null, bd = r; if (w.cas) for (const g of w.cas.graves) { const p = casSpot(w, g); if (!p) continue; const d = Math.hypot(p.x - x, p.y - .1 - y); if (d < bd) { bd = d; best = { grave: g, x: p.x, y: p.y } } } return best }
function gravePanel(w, s) { const g = s.grave, y = Math.max(1, Math.ceil(g.day / (CFG.DPS * 4))), years = Math.floor((g.age || 0) / (CFG.DPS * 4)); return `<h3>${i18n('Grave')}</h3><div class="vhead"><div class="big">${escapeHtml(g.n || '')}</div></div><div class="hint">${escapeHtml(i18n('Died in year {n}', { n: y }))}${years ? ' · ' + escapeHtml(i18n('aged {n}', { n: years })) : ''}</div>` }
