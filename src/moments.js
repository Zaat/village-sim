/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   moments.js — v0.43: Moments, the day digest and the run-to targets (no DOM, no random numbers).
   It only READS the event record (events.js) and the villagers, and keeps its own small
   list in w.moments, so the simulation (and the golden hash) is untouched.
     Moment   one scene the village will want to remember: a catchline, a short story,
              what two villagers said (their own voices, voices.js thinkOf) and where it
              happened (the camera jumps there). Big events (tier 2) become Moments.
     Digest   the lines of one day, most significant first: about six, the rest folded
              into one count, so a long fast-forward reads as a story and not a flood.
     Summary  what happened between two days (people, births, deaths, the Moments).
     Target   what "run to…" waits for: the next season, year, decade, milestone or finding.
   ========================================================================== */
const MOM_KEEP = 400, MOM_DIGEST = 6;
const MOM_CATCH = {
  people: ['A day to remember', 'The village gathers', 'A turn in a life'], hard: ['A hard day', 'The village holds together', 'A day nobody forgets'],
  society: ['The village decides', 'A new order', 'Voices raised'], progress: ['Something new', 'A step forward', 'Hands that built'], world: ['News from beyond', 'Strangers at the edge', 'The world looks in']
};
function initMoments(w) { w.moments = { v: 1, last: 0, list: [] } }
function momEnsure(w) { if (!w.moments || !Array.isArray(w.moments.list)) initMoments(w); return w.moments }
const momHash = (a, b) => { let h = (Math.imul((a | 0) + 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f) >>> 0; return (h ^ (h >>> 15)) >>> 0 };
/* two living villagers (adults first) who say something about it: chosen from the event number, so the same record gives the same scene */
function momVoices(w, e) {
  const pool = w.vills.filter(v => v.alive !== false && v.age >= CFG.INFANT_DAYS), adults = pool.filter(v => v.isAdult && v.isAdult()), src = adults.length >= 2 ? adults : pool, out = [];
  if (!src.length) return out;
  const i0 = momHash(e.i, 1) % src.length, n = Math.min(2, src.length);
  for (let k = 0; k < n; k++) {
    const v = src[(i0 + k * (1 + momHash(e.i, 2) % Math.max(1, src.length - 1))) % src.length]; if (out.some(o => o.id === v.id)) continue;
    let t = null; try { t = typeof thinkOf === 'function' ? thinkOf(w, v, momHash(e.i, 9 + k) & 0xffff) : null } catch (_) { t = null }
    if (t && t.long) out.push({ id: v.id, who: v.name, say: String(t.long) });
  }
  return out;
}
/* turn the new big events into Moments (called from the screen and from tests; harmless to call often) */
function momentsUpdate(w) {
  const M = momEnsure(w), E = w.ev; if (!E || !Array.isArray(E.list)) return 0; let made = 0;
  for (const e of E.list) {
    if (e.i <= M.last) continue; M.last = Math.max(M.last, e.i);
    if (e.t !== 2 || /^Concern:/.test(e.s)) continue;
    const cs = MOM_CATCH[e.g] || MOM_CATCH.people, season = Math.floor((e.d - 1) / CFG.DPS) % 4;
    const m = { i: e.i, d: e.d, g: e.g, c: cs[momHash(e.i, 3) % cs.length], s: e.s, pop: w.pop, season, lines: momVoices(w, e) };
    if (e.x !== undefined) { m.x = e.x; m.y = e.y } else if (e.v) m.v = 1;
    M.list.push(m); made++;
  }
  if (M.list.length > MOM_KEEP) M.list.splice(0, M.list.length - MOM_KEEP);
  return made;
}
const momentsList = w => momEnsure(w).list.slice().reverse();
/* the lines of one day, most significant first; the small ones are counted, not listed */
function evDayLines(w, day, max) {
  const E = w.ev; if (!E || !Array.isArray(E.list)) return { lines: [], folded: 0 }; max = max || MOM_DIGEST;
  const day0 = E.list.filter(e => e.d === day), ranked = day0.map((e, k) => [e, k]).sort((a, b) => b[0].t - a[0].t || a[1] - b[1]).slice(0, max).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  return { lines: ranked, folded: day0.length - ranked.length };
}
/* every day from a to b (inclusive) in order, each with its digest; days with nothing are left out */
function evDigest(w, a, b, max) { const out = []; for (let d = a; d <= b; d++) { const r = evDayLines(w, d, max); if (r.lines.length) out.push({ day: d, lines: r.lines, folded: r.folded }) } return out }
/* a short report of what happened from day a to day b */
function periodSummary(w, a, b) {
  const E = w.ev && w.ev.list || [], S = w.stats, big = E.filter(e => e.d >= a && e.d <= b && e.t === 2), mom = momEnsure(w).list.filter(m => m.d >= a && m.d <= b);
  let born = 0, died = 0, arr = 0, left = 0;
  const L = CFG.DPS * 4, y0 = Math.floor((a - 1) / L), y1 = Math.floor((b - 1) / L), yv = k => (S && S.ev && S.ev[k] && S.ev[k].y) || [];
  for (let y = y0; y <= y1; y++) { born += yv('born')[y] || 0; died += yv('died')[y] || 0; arr += yv('arrivals')[y] || 0; left += yv('left')[y] || 0 }
  const popAt = day => { if (!S || !S.s || !S.s.pop || !S.days || !S.days.length) return null; let best = null; for (let i = 0; i < S.days.length; i++) { if (S.days[i] <= day) best = S.s.pop[i]; else break } return best == null ? S.s.pop[0] : best };
  return { a, b, start: popAt(a), end: b >= w.day ? w.pop : popAt(b), births: born, deaths: died, arrivals: arr, left, big: big.slice(-10), moments: mom.slice(-6) };
}
/* what "run to…" waits for. Returns {kind, day?, from} to be tested by runToHit; 'milestone' is the next big event, 'finding' the next progress line */
const RUNTO_KINDS = [['season', 'Next season'], ['year', 'Next year'], ['decade', 'Next decade'], ['milestone', 'Next milestone'], ['finding', 'Next discovery']];
function runToMake(w, kind) {
  const S = CFG.DPS, Y = CFG.DPS * 4, d = w.day, E = w.ev, top = E && E.next ? E.next - 1 : 0, o = { kind, from: d, top };
  if (kind === 'season') o.day = (Math.floor((d - 1) / S) + 1) * S + 1;
  else if (kind === 'year') o.day = (Math.floor((d - 1) / Y) + 1) * Y + 1;
  else if (kind === 'decade') o.day = (Math.floor((d - 1) / (Y * 10)) + 1) * Y * 10 + 1;
  return o;
}
function runToHit(w, o) {
  if (!o) return false;
  if (o.day) return w.day >= o.day;
  const E = w.ev; if (!E) return false;
  for (let i = E.list.length - 1; i >= 0; i--) { const e = E.list[i]; if (e.i <= o.top) break; if (o.kind === 'milestone' ? e.t === 2 : e.g === 'progress' && e.t >= 1) return true }
  return false;
}
