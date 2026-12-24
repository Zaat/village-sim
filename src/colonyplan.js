/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   colonyplan.js — v0.57 (#379): where everything in a colony stands. A pure function of the map and the record: the buildings are placed one after another in the order they were begun
   (c.ord), each where it fits, so what stands never moves. Display only: nothing in the simulation reads a position.
   The rules: every building has its own tube and one entrance; free places on both sides of the street are used before a new tube; a new joint only comes with a building;
   nothing touches, nothing stands on a cliff or crack; a find made pulls the next arm towards it; the loop closes when the colony is big.
   ========================================================================== */
const COL_PLAN = { sx: 80, sy: 144, stub: 27, jog: 28 };
/* how much extra tube each way of building allows: up = the cost of a second street, loop = joints before it closes its loop, jog = bends with the ground */
const COL_SHAPE = { street: { up: 260, wide: 99, cols: [3, -3], loop: 9, jog: false }, land: { up: 60, wide: 3, cols: [2, -2], loop: 8, jog: true }, ring: { up: -90, wide: 2, cols: [2, -1], loop: 4, jog: false } };       // wide: joints each way from the middle before a longer street costs more
const COL_UB = { food: 11, dome: 9, shop: 13, air: 10, water: 10 }, COL_DT = { food: 12, dome: 13, shop: 16, air: 11, water: 8 }, COL_HW = { food: 25, dome: 19, shop: 26, air: 24, water: 24 }, COL_OX = { air: 10, water: 10 };
const colModKind = id => /^hab/.test(id) ? 'dome' : /^air/.test(id) ? 'air' : /^water/.test(id) ? 'water' : /^food/.test(id) ? 'food' : id === 'power3' ? 'reactor' : /^power/.test(id) ? 'solar' : /^work/.test(id) ? 'shop' : 'dome';
/* the list to place: everything begun, in order; a piece not yet in the record's finished list is a building site */
function colPlanList(c) {
  const have = {}; for (const id of c.mods || []) have[id] = (have[id] || 0) + 1;
  return (c.ord || c.mods || []).map(id => { if (have[id] > 0) { have[id]--; return { id } } const b = (c.bd || []).find(b => b.k + b.to === id); return b ? { id, site: true, prog: Math.round((1 - b.left / b.tot) * 10) / 10 } : null }).filter(Boolean);
}
function colonyPlan(M, c) {
  const T = COL.T, K = COL_SHAPE[c.shape] || COL_SHAPE.street, P = COL_PLAN, base = M.lev[M.spot.y * COL.W + M.spot.x];
  const O = { x: (M.spot.x + 0.5) * T, y: (M.spot.y + 0.5) * T - 24 };
  const rects = [], nodes = [], links = [], items = [], fields = [], cables = [], tubes = [];
  const ground = (x0, y0, x1, y1) => { if (x0 < 8 || y0 < 8 || x1 > COL.W * T - 8 || y1 > COL.H * T - 8) return false;
    for (let y = Math.floor(y0 / T); y <= Math.floor(y1 / T); y++) for (let x = Math.floor(x0 / T); x <= Math.floor(x1 / T); x++) { const i = y * COL.W + x; if ((M.ter[i] !== T_PLAIN && M.ter[i] !== T_CRATER) || M.lev[i] !== base) return false }
    for (const s of M.sites) if ((s.x + 0.5) * T > x0 - 14 && (s.x + 0.5) * T < x1 + 14 && (s.y + 0.5) * T > y0 - 14 && (s.y + 0.5) * T < y1 + 14) return false;
    return true };
  const hits = (a, list) => list.some(b => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
  const free = a => ground(a[0], a[1], a[2], a[3]) && !hits(a, rects);
  /* a tube or cable from one point to another: the ground under it and nothing built on it */
  const path = (ax, ay, bx, by, pad) => { const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 6); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, y = ay + (by - ay) * i / n, r = [x - pad, y - pad, x + pad, y + pad]; if (!ground(r[0], r[1], r[2], r[3]) || rects.some(b => !b[4] && r[0] < b[2] && b[0] < r[2] && r[1] < b[3] && b[1] < r[3])) return false } return true };
  const jointRect = n => [n.x - 13, n.y - 13, n.x + 13, n.y + 13, 'j'];
  // the landing pad stands apart: the first clear place going out from the middle, below and to the left when it can
  let pad = null;
  for (const d of [200, 230, 260, 180, 300]) { for (const a of [2.5, 0.65, 3.6, 5.6, 1.57, 4.7]) { const x = Math.round(O.x + Math.cos(a) * d * 1.3), y = Math.round(O.y + Math.sin(a) * d), r = [x - 38, y - 56, x + 66, y + 34]; if (ground(r[0], r[1], r[2], r[3])) { pad = { x, y }; rects.push(r); break } } if (pad) break }
  if (!pad) pad = { x: O.x - 200, y: O.y + 150 };
  const place = (nd, k, d) => {
    if (nd.used[d]) return null;
    const x = nd.x, y = nd.y, r = k === 'dome' && (d === 'l' || d === 'r') ? 28 : 18, n = P.stub; let ex = x, ey = y, ax, ay;
    if (d === 'u') { ey = y - n; ax = x; ay = ey } else if (d === 'd') { ey = y + n; ax = x + (COL_OX[k] || 0) - colFine.FITX[k]; ay = ey + COL_DT[k] + (r - 18) + COL_UB[k] } else { ex = d === 'l' ? x - n : x + n; const X = d === 'l' ? ex - COL_HW[k] + 1 - (r - 18) : ex + COL_HW[k] - 1 + (r - 18); ax = X - colFine.FITX[k]; ay = y + COL_UB[k] }
    const w = colFine.FITW[k], g = r - 18, fx = ax + colFine.FITX[k], rect = [fx + w[0] - g - 2, d === 'd' ? ey : ay - 36 - g, fx + w[1] + g + 2, ay + 9];
    if (d === 'l') rect[2] = Math.min(rect[2], ex); if (d === 'r') rect[0] = Math.max(rect[0], ex);
    if (!free(rect)) return null;
    return { nd, d, rect, it: { k, x: ax, y: ay, ex, ey, r, front: d === 'u', side: d === 'u' ? null : d } };
  };
  const commit = q => { q.nd.used[q.d] = true; rects.push(q.rect); items.push(q.it); tubes.push([q.nd.x, q.nd.y, q.it.ex, q.it.ey]) };
  const node = (gx, gy, x, y) => ({ gx, gy, x, y, used: {} });
  const addNode = n => { nodes.push(n); rects.push(jointRect(n)) };
  const link = (a, b) => { links.push([a, b]); tubes.push([a.x, a.y, b.x, b.y]); const side = a.gy === b.gy ? (b.gx > a.gx ? ['r', 'l'] : ['l', 'r']) : (b.gy > a.gy ? ['d', 'u'] : ['u', 'd']); a.used[side[0]] = true; b.used[side[1]] = true;
    const x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y); if (a.gy === b.gy && y0 !== y1) rects.push([(x0 + x1) / 2 - 8, (y0 + y1) / 2 - 8, (x0 + x1) / 2 + 8, (y0 + y1) / 2 + 8, 'j']); else if (a.gy === b.gy) rects.push([x0 + 14, y0 - 6, x1 - 14, y1 + 6, 'j']); else rects.push([x0 - 7, y0 + 14, x1 + 7, y1 - 14, 'j']) };
  addNode(node(0, 0, O.x, O.y));
  const order = ['u', 'd', 'l', 'r'];
  // the places kept for a second street: at these columns the side facing it takes no building until there is nowhere else to go
  const side = colHash(7, 9, M.F.ns) < 0.5 ? 'd' : 'u', kept = (n, d) => K.cols.includes(n.gx) && (n.gy === 0 ? d === side : n.gy === (side === 'd' ? 1 : -1) && d === (side === 'd' ? 'u' : 'd'));
  const pull = idx => (c.disc || []).filter(d => d.at != null && d.at <= idx && (d.k === 'metal' || d.k === 'ice')).map(d => M.sites[d.i]).filter(Boolean);
  const cost = (x, y, idx) => { let v = Math.hypot(x - O.x, (y - O.y) * 1.3); for (const s of pull(idx)) v += 0.5 * (Math.hypot(x - (s.x + 0.5) * T, y - (s.y + 0.5) * T) - Math.hypot(O.x - (s.x + 0.5) * T, O.y - (s.y + 0.5) * T)); return v };
  const list = colPlanList(c);
  list.forEach((m, idx) => {
    const k = colModKind(m.id);
    if (k === 'solar' || k === 'reactor') {       // power stands in the open, joined by a cable to a joint
      let best = null;
      for (const nd of nodes) for (const dist of [96, 130, 170, 215, 270]) for (let a = 0; a < 16; a++) { const x = Math.round(nd.x + Math.cos(a * Math.PI / 8) * dist * 1.15), y = Math.round(nd.y + Math.sin(a * Math.PI / 8) * dist), r = [x - 30, y - 24, x + 30, y + 22];
        const v = dist + 0.35 * Math.hypot(x - O.x, y - O.y) - (fields.some(f => Math.abs(f.x - x) < 70 && Math.abs(f.y - y) < 50) ? 60 : 0) + ((side === 'd' ? y > O.y - 20 : y < O.y + 20) ? 90 : 0); /* panels keep to the side away from where a second street would go */ if (best && v >= best.v) continue; if (!free(r) || !path(nd.x, nd.y, x, y, 2)) continue; best = { v, x, y, r, nd } }
      if (best) { rects.push(best.r); fields.push({ k, x: best.x, y: best.y, site: m.site, prog: m.prog }); cables.push([[best.nd.x, best.nd.y], [best.x, best.y + 6]]) }
      return;
    }
    let best = null;
    const onStreet = keep => { for (const nd of nodes) for (const d of order) { if (!keep && kept(nd, d)) continue; const q = place(nd, k, d); if (!q) continue; const v = cost(q.it.x, q.it.y, idx) + (d === 'l' || d === 'r' ? 35 : 0); if (!best || v < best.v) best = { v, q } } };
    const grow = (span, bend) => { for (const a of nodes) for (const [dx, dy] of [[span, 0], [-span, 0], [0, 1], [0, -1]]) {
        const gx = a.gx + dx, gy = a.gy + dy; if (nodes.some(n => n.gx === gx && n.gy === gy)) continue;
        if (dy && a.used[dy > 0 ? 'd' : 'u']) continue; if (dx && a.used[dx > 0 ? 'r' : 'l']) continue;
        const h = colHash(gx + 40, gy + 40, M.F.ns), turn = h < 0.4 ? 1 : h < 0.8 ? -1 : 0, jogs = (K.jog || bend) && dx ? (turn ? [turn * P.jog, 0, -turn * P.jog] : [0, P.jog, -P.jog]) : [0];
        for (let ji = 0; ji < jogs.length; ji++) {
          const x = a.x + dx * P.sx, y = a.y + dy * P.sy + jogs[ji]; if (nodes.some(n => Math.abs(n.x - x) < 60 && Math.abs(n.y - y) < 100)) continue; if (!free([x - 13, y - 13, x + 13, y + 13]) || !path(a.x + dx * 16, a.y + dy * 16, x, y, jogs[ji] ? 4 : 6)) continue;
          const nn = node(gx, gy, x, y), mark = rects.length, tm = tubes.length, lm = links.length, was = Object.assign({}, a.used); addNode(nn); link(a, nn);
          for (const d of order) { const q = place(nn, k, d); if (!q) continue; const v = cost(x, K.jog || bend ? y - jogs[ji] : y, idx) + (dy ? K.up : 0) + (dx && Math.abs(gx) > K.wide ? 170 : 0) + ji * 70 + (d === 'l' || d === 'r' ? 35 : 0); if (!best || v < best.v) best = { v, q, a, x, y, gx, gy } }
          rects.length = mark; tubes.length = tm; links.length = lm; nodes.pop(); a.used = was;
        }
      }
      if (best) { const nn = node(best.gx, best.gy, best.x, best.y); addNode(nn); link(best.a, nn); best.q = place(nn, k, best.q.d) }
    };
    onStreet(false); if (!best) grow(1); if (!best) onStreet(true); if (!best) grow(1, true); if (!best) grow(2, true); if (!best) grow(3, true);       // free places first, then a longer or second street; kept places and a longer reach only when boxed in
    if (best && best.q) { best.q.it.site = m.site; best.q.it.prog = m.prog; best.q.it.id = m.id; commit(best.q) }
    // a big colony gets a second way round
    if (nodes.length >= K.loop) for (const a of nodes) { const b = nodes.find(n => n.gx === a.gx && n.gy === a.gy + 1); if (!b || a.used.d || b.used.u) continue;
      if (links.some(l => l[0].gy !== l[1].gy && Math.abs(l[0].gx - a.gx) < 2)) continue; if (!path(a.x, a.y + 16, b.x, b.y - 16, 6)) continue; link(a, b) }
  });
  const track = [[pad.x + 20, pad.y - 14], [(pad.x + O.x) / 2, (pad.y + O.y) / 2 + 26], [O.x, O.y + 4]];
  return { joints: nodes.map(n => ({ x: n.x, y: n.y })), tubes, items, fields, cables, pad, track, streets: links.map(l => [l[0].x, l[0].y, l[1].x, l[1].y]), loops: links.length - nodes.length + 1 };
}
