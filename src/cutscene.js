/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   cutscene.js — v0.55 (#290), v0.57: playing a film in the game (display only: no random numbers, nothing stored in the world) and the small pieces every film draws with.
   The films themselves are in films*.js (standard: docs/FILMS.md). A full-window overlay plays one when a launch happens; the game is paused while it plays and goes back to its old speed
   afterwards (if it was paused already, it stays paused). Space skips it. Clicks and touches do NOT skip, and every other key is held back until it ends. A launch loaded from a save, or one
   that happened while the browser was in the background, is not replayed (the same rule as launchart.js). csFrame(w, now) is called once a frame by the main loop.
   ========================================================================== */
const CS_OUT = '#2b3140', CS_SOFT = '#4a5366', CS_W = 480, CS_H = 270;
const CS_BODY = {
  moon: { key: 'moon', label: 'THE MOON', g1: '#9a9aa6', g2: '#7c7c88', rim: '#aaaab6', rk1: '#b6b6c2', rk2: '#8e8e9a', rkHi: '#d6d6e0', rkSh: '#2b3140', top: [2, 4, 10], bot: [16, 24, 42], stars: 60, sun: ['#fffdf0', '#fff6d0', '#ffffff'] },
  mars: { key: 'mars', label: 'MARS', g1: '#bd6a40', g2: '#8e4a2c', rim: '#cf7c4e', rk1: '#d08a5a', rk2: '#a05a34', rkHi: '#e8a878', rkSh: '#5a2a1a', top: [205, 115, 80], bot: [240, 180, 120], stars: 18, sun: ['#ffe9a0', '#ffd36a', '#fff4c8'] },
  ice: { key: 'ice', label: 'AN ICE MOON', g1: '#c8d8e6', g2: '#9db4c8', rim: '#dce8f2', rk1: '#e2eef8', rk2: '#b0c6d8', rkHi: '#ffffff', rkSh: '#5a6f84', top: [10, 20, 36], bot: [58, 90, 122], stars: 40, sun: ['#f0f8ff', '#dff0ff', '#ffffff'] }
};
const csBody = b => !b || /moon of/.test(b) ? CS_BODY.ice : /mars/i.test(b) ? CS_BODY.mars : /moon/i.test(b) ? CS_BODY.moon : CS_BODY.ice;
const CS = { on: false, w: null, seen: new Set(), prev: 0, t0: 0, info: null, el: null, cv: null, g: null, eat: false, hold: false, lastInput: performance.now(), veil: null };
const CS_AWAY = 120000;
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { CS.lastInput = performance.now() }, { capture: true, passive: true });
const csClamp = (x, a, b) => Math.max(a, Math.min(b, x));
function csPainter(g) {
  const p = { g, r(c, x, y, w, h) { g.fillStyle = c; g.fillRect(Math.round(x) * 2, Math.round(y) * 2, Math.round(w) * 2, Math.round(h) * 2) },
    disc(c, cx, cy, rad) { for (let y = -rad; y <= rad; y++) { const w = Math.round(Math.sqrt(rad * rad - y * y)); p.r(c, cx - w, cy + y, w * 2 + 1, 1) } } };
  return p;
}
const csCanvas = () => { const c = document.createElement('canvas'); c.width = CS_W; c.height = CS_H; return c };
function csLcg(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } }
function csSky(p, top, bot, h) { for (let y = 0; y < h; y++) { const t = y / h; p.r(`rgb(${Math.round(top[0] + (bot[0] - top[0]) * t)},${Math.round(top[1] + (bot[1] - top[1]) * t)},${Math.round(top[2] + (bot[2] - top[2]) * t)})`, 0, y, 240, 1) } }
function csStars(p, n, ymax, rnd) { const out = []; for (let i = 0; i < n; i++) { const x = rnd() * 240, y = rnd() * ymax, b = rnd(); out.push({ x, y, b }) } return out }
function csDrawStars(p, list, dy, ymax) { for (const s of list) { const y = (s.y + dy) % ymax; p.r(s.b > 0.85 ? '#fff' : '#9fb4d8', s.x, y, s.b > 0.94 ? 2 : 1, s.b > 0.94 ? 2 : 1) } }
function csPerson(p, x, y, c, arms) {
  p.r(CS_OUT, x - 1, y - 8, 5, 5); p.r('#f0c8a0', x, y - 7, 3, 3); p.r(c, x - 1, y - 4, 5, 5); p.r(CS_OUT, x, y + 1, 2, 2); p.r(CS_OUT, x + 2, y + 1, 2, 2);
  if (arms) { p.r('#f0c8a0', x - 2, y - 9, 1, 4); p.r('#f0c8a0', x + 4, y - 9, 1, 4) }
}
function csRocks(p, pal, n, y0, span) {
  for (let i = 0; i < n; i++) { const x = (i * 53 + 11) % 236, y = y0 + (i * 29) % span, s = 1 + (i % 4); p.r(pal.rkSh, x - 1, y - 1, s + 2, s + 1); p.r(i % 3 ? pal.rk1 : pal.rk2, x, y - 1, s + 1, s); p.r(pal.rkHi, x, y - 1, 1, 1) }
}
/* ---------- playing it in the game ---------- */
function csBegin(w, L, now, which, film) {
  const S = w.space, col = which || (S.colonies && S.colonies.length ? S.colonies[S.colonies.length - 1] : null);
  CS.info = { name: col ? col.name : 'The colony', body: col ? col.body || S.body : S.body };
  CS.film = film || 'colony'; CS.cue = 0; CS.total = filmLen(CS.film);
  CS.prev = speed; setSpeed(0);
  const el = document.createElement('div'); el.id = 'csOv';
  el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;display:flex;align-items:center;justify-content:center;touch-action:none;user-select:none;-webkit-user-select:none;cursor:default';
  const cv = document.createElement('canvas'); cv.width = CS_W; cv.height = CS_H; cv.style.cssText = 'width:min(100vw,177.78vh);height:min(56.25vw,100vh);image-rendering:pixelated;image-rendering:crisp-edges;display:block';
  el.appendChild(cv);
  if (typeof matchMedia === 'function' && matchMedia('(any-hover:hover)').matches) { const h = document.createElement('div'); h.textContent = i18n('Space to skip'); h.style.cssText = 'position:absolute;right:14px;bottom:10px;font:12px monospace;color:#7fe8c4;opacity:.45;letter-spacing:.06em'; el.appendChild(h) }
  for (const ev of ['pointerdown', 'pointerup', 'click', 'dblclick', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel', 'contextmenu']) el.addEventListener(ev, e => { if (CS.hold && ev !== 'wheel' && ev !== 'contextmenu') { e.stopPropagation(); return } e.preventDefault(); e.stopPropagation() }, { passive: false });
  document.body.appendChild(el); CS.el = el; CS.cv = cv; CS.g = cv.getContext('2d'); CS.g.imageSmoothingEnabled = false; CS.t0 = now; CS.on = true; CS.hold = false;
  /* v0.56 (#371): nobody at the game (tab hidden, or no input for two minutes): the film waits on a still with a play button */
  if (!which && (document.hidden || performance.now() - CS.lastInput > CS_AWAY)) {
    CS.hold = true; csDraw(1900); const sk = el.children[1]; if (sk) sk.style.display = 'none';
    const v = CS.veil = document.createElement('div'); v.id = 'csHold'; v.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:18vh;gap:14px;cursor:pointer;background:rgba(0,0,0,.35);color:#ffe9a0;font:bold 26px sans-serif;text-align:center';
    v.innerHTML = '<div></div><button aria-label="Play" style="width:72px;height:72px;border-radius:50%;font-size:28px;cursor:pointer">▶</button>'; v.firstChild.textContent = CS.film !== 'colony' ? i18n(FILMS[CS.film].name) : i18n('{name} sets off', { name: CS.info.name });
    v.addEventListener('click', csPlay); el.appendChild(v); v.lastChild.focus();
  }
}
const csDraw = T => filmRender(CS.g, CS.film, T);
function csPlay() { if (!CS.on || !CS.hold) return; CS.hold = false; CS.t0 = performance.now(); if (CS.veil) CS.veil.remove(); CS.veil = null; const sk = CS.el.children[1]; if (sk) sk.style.display = '' }
function csEnd(restore) {
  if (CS.el && CS.el.parentNode) CS.el.parentNode.removeChild(CS.el);
  CS.el = CS.cv = CS.g = null; CS.on = false;
  if (restore && CS.prev > 0 && typeof speed !== 'undefined' && speed === 0) setSpeed(CS.prev);
}
function csFrame(w, now) {
  if (!w) return;
  if (CS.w !== w) { if (CS.on) csEnd(false); CS.w = w; CS.seen = new Set(); const S0 = w.space; if (S0 && S0.l) for (const L of S0.l) CS.seen.add(L.k + ':' + L.tick) }          // a world just loaded: what already happened is not replayed
  if (!CS.on) {
    const S = w.space; if (!S || !S.l || !S.l.length) return;
    for (const L of S.l) {
      const key = L.k + ':' + L.tick; if (CS.seen.has(key)) continue; CS.seen.add(key);
      if ((L.k === 'colony' || FILMS[L.k]) && w.tick - L.tick <= CFG.TPD * (speed >= 100 ? 8 : 1.5)) { csBegin(w, L, now, null, FILMS[L.k] ? L.k : null); break }       /* v0.57: missions that have a film */
    }
  }
  if (!CS.on || CS.hold) return;
  const T = Math.max(0, now - CS.t0); if (T >= CS.total) { csEnd(true); return }
  for (const [at, fn] of FILMS[CS.film].cues || []) if (T >= at && (CS.cue || 0) < at) { CS.cue = at; try { fn() } catch (e) { } }       // v0.57: a film's sounds
  csDraw(T);
}
/* Space skips; while it plays every other key is held back, and a held Space does not pause the game when the film ends under it */
addEventListener('keydown', e => {
  if (!CS.on && !CS.eat) return;
  if (e.code === 'Space') { e.preventDefault(); e.stopImmediatePropagation(); CS.eat = true; if (CS.on) { if (CS.hold) csPlay(); else csEnd(true) } return }
  if (CS.hold && e.code === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); csPlay(); return }
  if (CS.on && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation();
}, true);
addEventListener('keyup', e => { if (e.code === 'Space') CS.eat = false; }, true);
/* v0.56 (#371): watch a colony's film again */
function csReplay(w, col) { if (!CS.on) csBegin(w, null, performance.now(), col) }
function csAbort() { if (CS.on) csEnd(true) }
