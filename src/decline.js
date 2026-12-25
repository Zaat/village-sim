/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   decline.js — a shrinking village leaves marks (v0.47, #247). Real cities that lose people (urban shrinkage) show it: homes stand empty and shuttered,
   fallen buildings leave rubble that is slowly taken back by weeds and bushes, and whole quarters go quiet.
   • Rubble: every building that falls (neglect, fire, raid) leaves a patch of rubble for a year, then a patch of overgrowth for two more years, then the ground is clear.
     Purely a look and a count; it never blocks building (a new building clears it).
   • Abandoned homes: a home with nobody living in it for 12 days gets a shuttered, dusty look and shows "Empty" in the inspector.
   • A quiet quarter: when the village has shrunk (below 85% of its peak) and at least 4 homes and 20% of all homes stand empty, a concern "Empty streets" appears
     and one Moment is written (at most once every two years). No random numbers anywhere: everything follows from the record.
   ========================================================================== */
const SHRINK = { empty: 12, rubble: 1, grow: 2, quiet: { n: 4, share: 0.2, fall: 0.85 }, gap: 2 };       // lengths in years (1 year = DPS * 4 days)
const decYear = () => CFG.DPS * 4;
function shrinkState(w) { return w.decline || (w.decline = { ghosts: 0, share: 0, peak: 0, next: 0, at: null }) }
/* a building has fallen: leave rubble where it stood */
function rubbleAdd(w, b) {
  if (!w.rubble) w.rubble = []; if (!b || b.type === 'farm' || b.type === 'campfire') return;
  w.rubble.push({ x: b.x, y: b.y, w: b.w, h: b.h, d: w.day, t: b.type }); if (w.rubble.length > 160) w.rubble.splice(0, w.rubble.length - 160)
}
/* 0 fresh rubble, 1 overgrown */
function rubbleStage(w, r) { const a = w.day - r.d, y = decYear(); return a < y * SHRINK.rubble ? 0 : 1 }
const isAbandoned = b => b.type === 'house' && b.maxHp !== undefined && (b.empty || 0) >= SHRINK.empty;
function shrinkDay(w) {
  const D = shrinkState(w), y = decYear(); if (w.rubble) w.rubble = w.rubble.filter(r => w.day - r.d < y * (SHRINK.rubble + SHRINK.grow) && !tilesBuilt(w, r));
  let homes = 0, ghosts = 0, first = null;
  for (const b of w.buildings.values()) { if (b.type !== 'house' || b.maxHp === undefined) continue; homes++; b.empty = b.occ.length ? 0 : (b.empty || 0) + 1; if (b.empty >= SHRINK.empty) { ghosts++; if (!first) first = b } }
  D.peak = Math.max(D.peak, w.pop); D.ghosts = ghosts; D.share = homes ? ghosts / homes : 0;
  if (D.quiet = ghosts >= SHRINK.quiet.n && D.share >= SHRINK.quiet.share && w.pop <= D.peak * SHRINK.quiet.fall) {
    D.at = first ? { x: first.x, y: first.y } : null;
    if (w.day >= D.next) { D.next = w.day + y * SHRINK.gap; w.emit('event', `Quiet streets: ${ghosts} homes stand empty and the quarter is falling silent.`, { kind: 'ghost', at: D.at }); statCount(w, 'ghost_quarter') }
  }
}
function tilesBuilt(w, r) { for (let dy = 0; dy < r.h; dy++) for (let dx = 0; dx < r.w; dx++) if (w.bmap[(r.y + dy) * CFG.W + r.x + dx]) return true; return false }
/* the look: fresh rubble, then weeds and bushes */
function rubbleArt(g, w, r) {
  const T = CFG.T, X = r.x * T, Y = r.y * T, Wd = r.w * T, Ht = r.h * T, st = rubbleStage(w, r), h0 = hash2(r.x * 3 + 1, r.y * 5 + 2), fade = Math.min(1, ((y => (y * (SHRINK.rubble + SHRINK.grow) - (w.day - r.d)) / y)(decYear()) * 3));
  g.globalAlpha = 0.35 + 0.65 * Math.min(1, fade);
  if (r.k === 'wind' && st === 0) {       // v0.58: blown apart, not burnt: broken boards over a patch of bare earth
    rc(g, 'rgba(70,58,44,.45)', X + 4, Y + Ht * 0.4, Wd - 8, Ht * 0.56); rc(g, 'rgba(70,58,44,.45)', X + 1, Y + Ht * 0.52, Wd - 2, Ht * 0.34);
    const pal = ['#8a5a33', '#6b4526', '#b04a36', '#5b6a74', '#c9b48a'];
    for (let k = 0; k < 26; k++) { const h = hash2(r.x * 17 + k, r.y * 13 + k * 7); rc(g, pal[(h >>> 4) % 5], X + 1 + ((h >>> 8) & 1023) % Math.max(1, Wd - 6), Y + Ht * 0.3 + ((h >>> 18) & 1023) % Math.max(1, Ht * 0.62), 2 + (h & 7), 2 + ((h >>> 3) & 1)) }
    rc(g, '#6b4526', X + 4, Y + Ht * 0.32, 3, Ht * 0.34); rc(g, '#6b4526', X + Wd - 8, Y + Ht * 0.46, 3, Ht * 0.28);
  }
  else if (st === 0) { rc(g, '#3a322d', X + 2, Y + Ht * 0.45, Wd - 4, Ht * 0.5); for (let k = 0; k < 8; k++) { const h = hash2(r.x * 11 + k, r.y * 7 + k * 3); rc(g, k % 3 ? '#6e6359' : '#8b7f70', X + 3 + (h & 255) % Math.max(1, Wd - 8), Y + Ht * 0.45 + ((h >> 8) & 255) % Math.max(1, Ht * 0.45), 3 + (h & 3), 2 + ((h >> 4) & 1)) } rc(g, '#4b3a2a', X + 4 + (h0 & 7), Y + Ht * 0.3, 2, Ht * 0.3); }
  else { rc(g, '#4e5a3a', X + 2, Y + Ht * 0.5, Wd - 4, Ht * 0.45); for (let k = 0; k < 10; k++) { const h = hash2(r.x * 13 + k, r.y * 9 + k * 5); rc(g, k % 2 ? '#6f8a4a' : '#5a7a3e', X + 2 + (h & 255) % Math.max(1, Wd - 6), Y + Ht * 0.4 + ((h >> 8) & 255) % Math.max(1, Ht * 0.55), 2, 3 + (h & 3)) } rc(g, '#7d6a58', X + 5 + (h0 & 7), Y + Ht * 0.62, 4, 3); }
  g.globalAlpha = 1;
}
/* an empty home: shuttered windows and dust */
function abandonedArt(g, b) {
  if (!isAbandoned(b)) return; const T = CFG.T, X = b.x * T, Y = b.y * T, Wd = b.w * T, Ht = b.h * T;
  g.globalAlpha = 0.38; rc(g, '#14110e', X, Y + Ht * 0.2, Wd, Ht * 0.8); g.globalAlpha = 1;
  rc(g, '#2a2119', X + Wd * 0.25, Y + Ht * 0.5, 4, 5); rc(g, '#2a2119', X + Wd * 0.6, Y + Ht * 0.5, 4, 5); rc(g, '#4b3a2a', X + Wd * 0.25 - 1, Y + Ht * 0.5 + 2, 6, 1); rc(g, '#4b3a2a', X + Wd * 0.6 - 1, Y + Ht * 0.5 + 2, 6, 1);
  rc(g, '#7a6244', X + Wd * 0.28, Y + Ht * 0.68, Wd * 0.44, 3); rc(g, '#5e4a33', X + Wd * 0.3, Y + Ht * 0.8, Wd * 0.4, 3);
  rc(g, '#5a7a3e', X + 1, Y + Ht - 3, 2, 3); rc(g, '#5a7a3e', X + Wd - 4, Y + Ht - 4, 2, 4)
}
