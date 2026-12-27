/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   animals.js — wildlife: deer and rabbits (prey, huntable), wolves, bears and foxes (predators).
   v0.41: foxes live on rabbits, bears keep to the far woods and sleep through the winter, and every kind that dies out comes back
   from beyond the map after a while, each with a line in the Chronicle (wildlifeDay at the end of this file).
   ========================================================================== */
class Animal {
  constructor(w, kind, x, y) {
    this.w = w; this.id = w.nextId++; this.kind = kind; this.x = x + 0.5; this.y = y + 0.5; this.alive = true; this.born = w.day;
    this.hp = kind === 'bear' ? 90 : kind === 'wolf' ? 40 : kind === 'deer' ? 20 : kind === 'fox' ? 8 : 5; this.tx = this.x; this.ty = this.y; this.wait = 0;
    this.life = kind === 'wolf' ? CFG.TPD * 4 : kind === 'bear' ? CFG.TPD * 40 : Infinity; this.hunger = kind === 'bear' ? 0 : 60; this.dir = 1; this.sex = w.r() < 0.5 ? 'm' : 'f'; this.target = null; this.moving = false;
  }
  get tx_() { return Math.floor(this.x) }
  canStep(x, y) { const i = Math.floor(y) * CFG.W + Math.floor(x); return x > 1 && y > 1 && x < CFG.W - 1 && y < CFG.H - 1 && this.w.walkable(i) && !(this.w.under && this.w.under[i] && !this.w.under[Math.floor(this.y) * CFG.W + Math.floor(this.x)]) }
  stepTo(tx, ty, speed) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy); if (d < 0.05) { this.moving = false; return true }
    const s = Math.min(speed, d), nx = this.x + dx / d * s, ny = this.y + dy / d * s; this.moving = true;
    if (Math.abs(dx) > 0.02) this.dir = dx > 0 ? 1 : -1;
    const ox = this.x, oy = this.y;
    if (this.canStep(nx, ny)) { this.x = nx; this.y = ny } else if (this.canStep(nx, this.y)) this.x = nx; else if (this.canStep(this.x, ny)) this.y = ny; else { this.moving = false; this.stuck = 0; return true }
    if (Math.hypot(this.x - ox, this.y - oy) < 0.3 * s) { if ((this.stuck = (this.stuck || 0) + 1) > 5) { this.stuck = 0; this.moving = false; return true } } else this.stuck = 0;       // sliding along an obstacle without getting anywhere: give up and choose a new target
    return false;
  }
  wander(speed, r, hub) {
    if (this.wait > 0) { this.wait--; this.moving = false; return }
    if (this.stepTo(this.tx, this.ty, speed)) {
      this.wait = 20 + ((this.w.r() * 80) | 0);
      for (let k = 0; k < 6; k++) { const nx = this.x + (this.w.r() * 2 - 1) * r, ny = this.y + (this.w.r() * 2 - 1) * r; if (this.canStep(nx, ny)) { this.tx = nx; this.ty = ny; break } }
      if (hub && (this.id * 7 + this.w.tick) % 100 < 32) { const hx = this.x + clamp(hub.x - this.x, -r, r), hy = this.y + clamp(hub.y - this.y, -r, r); if (this.canStep(hx, hy)) { this.tx = hx; this.ty = hy } }       // seasonal drift
    }
  }
  /* v0.59 (#427): animals feel a disaster coming and run from it, before an earthquake even while nobody knows why */
  scared() {
    const c = this.w.cal && this.w.cal.cur; if (!c || this.w.tick >= c.t2 || (c.sat && !c.called)) return false; const r = c.k === 'quake' ? c.r * 0.7 : c.k === 'tornado' ? Math.max(12, Math.hypot(c.x1 - c.x0, c.y1 - c.y0) * 0.55) : c.r + 9;
    const p = c.k === 'tornado' && this.w.tick > c.t1 ? tornadoAt(c, (this.w.tick - c.t1) / (c.t2 - c.t1)) : c, dx = this.x - p.x, dy = this.y - p.y, d = Math.hypot(dx, dy) || 1; if (d > r) return false;
    if (this.runT == null || this.w.tick >= this.runT) { const a = Math.atan2(dy, dx) + (calHash(this.id, this.w.tick) - 0.5) * 1.1; this.tx = clamp(this.x + Math.cos(a) * 9, 2, CFG.W - 2); this.ty = clamp(this.y + Math.sin(a) * 9, 2, CFG.H - 2); this.runT = this.w.tick + 30; this.wait = 0; this.target = null }
    this.stepTo(this.tx, this.ty, this.kind === 'bear' ? 0.09 : 0.13); return true;
  }
  update() {
    const w = this.w; if (w.cal && w.cal.cur && this.scared()) return; if (this.kind === 'wolf' || this.kind === 'bear') return this.wolf(); if (this.kind === 'fox') return this.fox();
    const fr = this.kind === 'deer' ? 4.6 : 3.2;
    if ((w.tick + this.id) % 4 === 0) {
      let tx = null, ty = null, bd = fr;
      const gw = Math.ceil(CFG.W / 6), gx = (this.x / 6) | 0, gy = (this.y / 6) | 0;
      for (let cy = gy - 1; cy <= gy + 1; cy++) for (let cx = gx - 1; cx <= gx + 1; cx++) { const cell = w.grid[cy * gw + cx]; if (!cell || cx < 0 || cx >= gw) continue; for (const v of cell) { const d = Math.hypot(v.x - this.x, v.y - this.y); if (d < bd) { bd = d; tx = this.x + (this.x - v.x) * 3; ty = this.y + (this.y - v.y) * 3 } } }
      for (const a of w.wolfList) if (a.alive) { const d = Math.hypot(a.x - this.x, a.y - this.y); if (d < 8 && d < bd + 4) { bd = d; tx = this.x + (this.x - a.x) * 3; ty = this.y + (this.y - a.y) * 3 } }
      if (tx !== null) { this.fleeing = 12; this.tx = clamp(tx, 2, CFG.W - 2); this.ty = clamp(ty, 2, CFG.H - 2); this.wait = 0 }
    }
    if (this.fleeing > 0) { this.fleeing--; this.stepTo(this.tx, this.ty, this.kind === 'deer' ? 0.13 : 0.12) }
    else this.wander(this.kind === 'deer' ? 0.04 : 0.05, this.kind === 'deer' ? 7 : 4, this.kind === 'deer' ? deerHub(w, this) : null);
  }
  wolf() {
    const w = this.w, bear = this.kind === 'bear'; if (bear && w.season === 3) { this.moving = false; this.target = null; return }       // bears sleep through the winter
    this.life--; this.hunger += 0.02;
    if (this.life <= 0) { this.alive = false; return }
    // nearby villagers who are fighting hurt it
    for (const v of w.vills) if (v.fighting && Math.hypot(v.x - this.x, v.y - this.y) < 2.6) this.hp -= (0.1 + 0.15 * v.skill.hunt + (v.role === 'hunter' ? 0.1 : 0)) * (w.has('ironwork') ? 1.25 : 1);
    if (this.hp <= 0) {
      this.alive = false; const h = w.vills.filter(v => v.fighting && Math.hypot(v.x - this.x, v.y - this.y) < 4), nm = bear ? 'a bear' : 'a wolf';
      w.emit('wolfslain', h.length ? `${h.map(v => v.name).slice(0, 2).join(' and ')} drove off ${nm} for good.` : `${bear ? 'A bear' : 'A wolf'} was killed.`, { h }); for (const v of h) v.skill.hunt = Math.min(1, v.skill.hunt + 0.05); return;
    }
    if (this.hp < 12) { let n = null, nd = 1e9; for (const v of w.vills) { const d = Math.hypot(v.x - this.x, v.y - this.y); if (d < nd) { nd = d; n = v } } if (n) this.stepTo(this.x + (this.x - n.x) * 4, this.y + (this.y - n.y) * 4, 0.12); this.life -= 3; return }
    if ((w.tick + this.id) % 5 === 0) {
      let best = null, bd = 1e9;
      for (const v of w.vills) {
        if ((v.sleeping && v.home != null) || v.trap || v.hurt) continue; const d = Math.hypot(v.x - this.x, v.y - this.y);
        if (d < (bear ? 6 : 9) && d < bd && (bear ? this.hunger > 60 && (v.isChild() || !w.vills.some(o => o !== v && !o.isChild() && Math.hypot(o.x - v.x, o.y - v.y) < 4)) : (v.isChild() || w.season === 3 || this.hunger > 90 || !w.vills.some(o => o !== v && !o.isChild() && Math.hypot(o.x - v.x, o.y - v.y) < 4)))) { bd = d; best = v }       // the "alone" scan only for the few villagers in range
      }
      for (const a of w.animals) if (a.alive && (a.kind === 'deer' || a.kind === 'rabbit')) { const d = Math.hypot(a.x - this.x, a.y - this.y); if (d < 12 && d * 0.7 < bd) { bd = d * 0.7; best = a } }
      const lying = casPrey(w, this); if (lying && !(best && bd < 3)) best = lying;       // v0.58: a body nobody fetched
      this.target = best;
    }
    const t = this.target;
    if (t && t.alive !== false) {
      const d = Math.hypot(t.x - this.x, t.y - this.y);
      if (d < 1.3) {
        if (t instanceof Villager) { t.health -= bear ? 0.5 : 0.357; if (bear) this.hunger -= 0.6; t.cause = bear ? 'bear' : 'wolf'; if (!t.hurt && t.health < CAS.hurtAt && t.health > 0 && t.isAdult() && calHash(t.id, w.day) < CAS.letGo) { casHurt(w, t, t.cause); w.sayAt(t, `${t.name} is badly hurt.`); this.target = null } if (w.tick % 40 === 0) { w.sayAt(t, `${bear ? 'A bear' : 'A wolf'} is attacking ${t.name}!`); nudge(w, 'defense', 0.012) } }
        else if (this.w.tick % 6 === 0) { t.alive = false; this.hunger = 0 }
      } else this.stepTo(t.x, t.y, bear ? 0.07 : 0.1);
    } else this.wander(bear ? 0.035 : 0.05, bear ? 5 : 9);
  }
  /* a fox lives on rabbits, keeps out of sight of villagers, and goes hungry when the rabbits are gone */
  fox() {
    const w = this.w; this.hunger += 0.015;
    if (this.hunger > 420 && (w.tick + this.id) % 60 === 0) { this.alive = false; return }       // no rabbits for days: it dies out, and the rabbits recover
    if ((w.tick + this.id) % 6 === 0) {
      let fear = null, fd = 5; for (const v of w.vills) { const d = Math.hypot(v.x - this.x, v.y - this.y); if (d < fd) { fd = d; fear = v } }
      if (fear) { this.fleeing = 10; this.tx = clamp(this.x + (this.x - fear.x) * 3, 2, CFG.W - 2); this.ty = clamp(this.y + (this.y - fear.y) * 3, 2, CFG.H - 2); this.wait = 0; this.target = null }
      else if (this.hunger > 40) { let best = null, bd = 70; for (const a of w.animals) if (a.alive && a.kind === 'rabbit' && !(this.badId === a.id && this.badUntil > w.tick)) { const d = Math.hypot(a.x - this.x, a.y - this.y); if (d < bd) { bd = d; best = a } } this.target = best }
    }
    if (this.fleeing > 0) { this.fleeing--; this.stepTo(this.tx, this.ty, 0.12); return }
    const t = this.target;
    if (t && t.alive) { const d = Math.hypot(t.x - this.x, t.y - this.y); if (d < 0.9) { if ((w.tick + this.id) % 4 === 0) { t.alive = false; this.hunger = Math.max(0, this.hunger - 70); this.target = null } } else if (this.stepTo(t.x, t.y, 0.1)) { this.badId = t.id; this.badUntil = w.tick + 900; this.target = null } }       // blocked (water, a cliff): try another rabbit
    else this.wander(0.045, 6);
  }
}

/* v0.52 (#323): deer need room. Within ten tiles a herd breeds only below eight, and an overfull herd thins, a hard winter most of all (no random numbers are drawn unless a herd is crowded, so ordinary worlds are unchanged) */
const deerCrowd = (w, a) => { let n = 0; for (const b of w.animals) if (b !== a && b.alive && b.kind === 'deer' && Math.abs(b.x - a.x) < 10 && Math.abs(b.y - a.y) < 10) n++; return n };
function spawnWildlife(w) {
  const { W, H } = CFG, far = (x, y) => Math.hypot(x - w.cx, y - w.cy) > 22; let homeOnly = false;
  const put = (kind, n, cx, cy, spread) => { for (let k = 0; k < n; k++) for (let g = 0; g < 8; g++) { const x = Math.round(cx + (w.r() * 2 - 1) * spread), y = Math.round(cy + (w.r() * 2 - 1) * spread); if (x > 2 && y > 2 && x < W - 2 && y < H - 2 && w.walkable(y * W + x) && (!homeOnly || sameLand(w, w.cx, w.cy, x, y))) { w.animals.push(new Animal(w, kind, x, y)); break } } };
  const grp = () => { homeOnly = w.arch !== 'island' && w.r() < 0.85 };
  for (let h = 0; h < (w.full ? 16 : 9); h++) { grp(); const x = w.hx + 8 + ((w.r() * 144) | 0), y = w.hy + 8 + ((w.r() * 96) | 0); if (far(x, y)) put('deer', 3 + ((w.r() * 3) | 0), x, y, 5) }
  for (let k = 0; k < (w.full ? 44 : 28); k++) { grp(); const x = w.hx + 8 + ((w.r() * 144) | 0), y = w.hy + 8 + ((w.r() * 96) | 0); if (w.r() < 0.5 || far(x, y)) put('rabbit', 1, x, y, 2) }
  homeOnly = w.arch !== 'island'; for (let k = 0; k < 4; k++) { const a = w.r() * 6.28, d = 14 + w.r() * 8; put('deer', 2, w.cx + Math.cos(a) * d, w.cy + Math.sin(a) * d, 3) }   // a few within hunting range
  for (const a of w.animals) if (a.kind === 'deer' && a.alive && deerCrowd(w, a) >= 12) a.alive = false;       // v0.52: a small island does not start with a crowd
  w.animals = w.animals.filter(a => a.alive);
}
function animalsNewDay(w) {
  const count = k => w.animals.filter(a => a.alive && a.kind === k).length;
  if (w.season < 2) {
    const dc = count('deer'), rc = count('rabbit');
    if (dc < 40) for (const a of w.animals.slice()) if (a.kind === 'deer' && a.alive && a.sex === 'f' && w.r() < 0.06 && deerCrowd(w, a) < 8) { const n = new Animal(w, 'deer', a.x | 0, a.y | 0); n.x = a.x; n.y = a.y; w.animals.push(n) }
    if (rc < 90) for (const a of w.animals.slice()) if (a.kind === 'rabbit' && a.alive && w.r() < 0.12) { const n = new Animal(w, 'rabbit', a.x | 0, a.y | 0); n.x = a.x; n.y = a.y; w.animals.push(n) }
  }
  for (const a of w.animals) if (a.kind === 'deer' && a.alive && deerCrowd(w, a) >= 12 && w.r() < (w.season === 3 ? 0.06 : 0.01)) a.alive = false;       // v0.52: an overfull herd thins
  { const wc = count('wolf'); if (wc >= 2 && wc < 8 && count('deer') >= 14 && w.season < 2 && w.r() < 0.03) { const m = w.animals.find(a => a.alive && a.kind === 'wolf'); if (m) { const n = new Animal(w, 'wolf', m.x | 0, m.y | 0); n.x = m.x; n.y = m.y; w.animals.push(n) } } }
  wildlifeDay(w);
  if (count('deer') < 8) { for (let g = 0; g < 20; g++) { const x = w.hx + 8 + ((w.r() * 144) | 0), y = w.hy + 8 + ((w.r() * 96) | 0); if (Math.hypot(x - w.cx, y - w.cy) > 24 && w.walkable(y * CFG.W + x)) { for (let k = 0; k < 3; k++)w.animals.push(new Animal(w, 'deer', x, y)); break } } }
}

/* ----- v0.41: wildlife that comes and goes ----- */
const WILD = { from: 40, rabbitMin: 5, foxFrom: 60, foxMax: 8, bearFrom: 140, bearPop: 20, bearMax: 2, bearGap: 40, back: 16, wolfGap: 96, every: 4 };
const wildState = w => w.wild || (w.wild = { seen: {}, gone: {}, on: {}, wolf: 0, bear: 0, next: 0, back: { deer: 0, rabbit: 0, fox: 0, bear: 0, wolf: 0 }, ever: {} });
const WILD_NAME = { deer: 'deer', rabbit: 'rabbits', fox: 'foxes', bear: 'bears', wolf: 'wolves' };
/* a walkable tile near the edge of the home region and well away from the town: where animals come in from */
function wildEdge(w, salt, near) {
  let best = null, bd = 1e9; for (let k = 0; k < (near ? 8 : 1); k++) { const p = wildEdge1(w, salt + k * 101); if (!p) continue; const d = near ? Math.hypot(p.x - near.x, p.y - near.y) : 0; if (d < bd) { bd = d; best = p } } return best;
}
function wildEdge1(w, salt) {
  const { W, H } = CFG, x0 = w.hx + 3, x1 = w.hx + 157, y0 = w.hy + 3, y1 = w.hy + 109;
  for (let k = 0; k < 48; k++) {
    const side = hash2(w.day * 977 + salt, k * 31 + 7) % 4, u = (hash2(k + salt, w.day) % 1000) / 1000, d = 2 + (hash2(salt + k, 5) % 5);
    const x = side === 0 ? x0 + d : side === 1 ? x1 - d : Math.round(x0 + u * (x1 - x0)), y = side === 2 ? y0 + d : side === 3 ? y1 - d : Math.round(y0 + u * (y1 - y0));
    if (Math.hypot(x - w.cx, y - w.cy) > 28 && x > 2 && y > 2 && x < W - 2 && y < H - 2 && w.walkable(y * W + x)) return { x, y };
  }
  return null;
}
function wildlifeDay(w) {
  if (w.day < WILD.from) return; const S = wildState(w), cnt = { deer: 0, rabbit: 0, fox: 0, bear: 0, wolf: 0 }; for (const a of w.animals) if (a.alive) cnt[a.kind]++;
  for (const k of ['deer', 'rabbit', 'fox', 'bear', 'wolf']) {       // an extinction note, once, and a note when the kind returns
    if (cnt[k]) { S.seen[k] = true; if (S.gone[k]) delete S.gone[k]; if (!S.on[k]) S.on[k] = w.day }
    else if (S.seen[k] && !S.gone[k]) { const stay = w.day - (S.on[k] || w.day); S.on[k] = 0; S.gone[k] = w.day; if (stay < 20) continue; w.emit('event', `The last ${WILD_NAME[k]} are gone from the land.${k === 'rabbit' ? ' The foxes will go hungry.' : k === 'deer' ? ' Hunters will have to range further.' : ''}`, { kind: 'wildlife' }) }
  }
  if (cnt.wolf) { S.wolf = w.day; S.ever.wolf = true }
  if (w.day < S.next) return; S.next = w.day + WILD.every;
  const arrive = (kind, n, text) => { const prey = kind === 'fox' ? w.animals.find(a => a.alive && a.kind === 'rabbit' && hash2(a.id, w.day) % 7 === 0) || w.animals.find(a => a.alive && a.kind === 'rabbit') : null, p = wildEdge(w, kind.length * 13 + n, prey); if (!p) return false; for (let i = 0; i < n; i++) w.animals.push(new Animal(w, kind, p.x, p.y)); S.back[kind]++; w.emit('event', text, { kind: 'wildlife', at: p }); return true };
  const gap = k => !S.gone[k] || w.day - S.gone[k] >= (k === 'fox' ? 50 : WILD.back);
  if (cnt.rabbit < WILD.rabbitMin && gap('rabbit')) arrive('rabbit', 6, S.gone.rabbit ? 'Rabbits have found their way back to the meadows.' : 'A few rabbits have wandered in from beyond the hills.');
  if (cnt.deer < 3 && gap('deer') && S.gone.deer) arrive('deer', 4, 'Deer have wandered back in from beyond the hills.');
  const foxCap = Math.min(WILD.foxMax, Math.floor(cnt.rabbit / 10));
  if (w.day >= WILD.foxFrom && cnt.rabbit >= 20 && cnt.fox === 0 && gap('fox')) arrive('fox', 2, S.gone.fox ? 'Foxes have come back, drawn by the rabbits.' : 'Foxes have been seen at the edge of the meadows, after the rabbits.');
  else if (cnt.fox >= 2 && cnt.fox < foxCap && w.season < 2 && cnt.rabbit >= 30 && hash2(w.day, 41) % 100 < 18) { const m = w.animals.find(a => a.alive && a.kind === 'fox'); if (m) { const n = new Animal(w, 'fox', m.x | 0, m.y | 0); n.x = m.x; n.y = m.y; w.animals.push(n) } }
  if (w.pop >= WILD.bearPop && w.day >= WILD.bearFrom && w.trees >= 150 && cnt.bear < WILD.bearMax && w.season < 3 && w.day - S.bear >= WILD.bearGap && hash2(w.day, 77) % 100 < 30 && gap('bear')) { if (arrive('bear', 1, 'A bear has been seen in the far woods. Keep the children close and do not walk alone at the edges.')) S.bear = w.day }
  if (S.ever.wolf && !cnt.wolf && w.day - S.wolf >= WILD.wolfGap && cnt.deer >= 16 && w.season < 3 && w.pop >= 6) { if (arrive('wolf', 2, 'Wolves have been seen again at the edge of the land: the old packs have found their way back.')) S.wolf = w.day }
}
