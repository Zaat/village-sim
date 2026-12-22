/* v0.53: drawing the ferries, trains, piers, stations, track and tunnel portals of links.js. Browser only: reads lkState / lkAt and the world, writes nothing to the world and uses no random numbers. */
let LG = null;
const lr = (c, x, y, w, h) => { LG.fillStyle = c; LG.fillRect(x, y, w, h) };
/* ----- trains: side view, facing east, wheels on the lower rail at y ----- */
function lkWheels(x, y, n, len) { for (let k = 0; k < n; k++) lr('#22242a', x + 2 + k * (len - 6) / (n - 1 || 1), y, 3, 2) }
function lkCoach(x, y, kind) {
  const L = 16;
  if (kind === 'steam') { lr('#6a3a22', x, y - 8, L, 7); lr('#4a2a18', x, y - 9, L, 1); for (let j = 0; j < 3; j++) lr('#f0d890', x + 2 + j * 5, y - 6, 3, 3); lr('#2a1a10', x, y - 1, L, 1); lkWheels(x, y, 2, L) }
  else if (kind === 'diesel') { lr('#2f6a4a', x, y - 8, L, 7); lr('#e8e0c8', x, y - 4, L, 1); for (let j = 0; j < 3; j++) lr('#bfe0e8', x + 2 + j * 5, y - 7, 3, 2); lr('#1e2a24', x, y - 1, L, 1); lkWheels(x, y, 2, L) }
  else if (kind === 'electric') { lr('#eef0f2', x, y - 8, L, 7); lr('#c8302a', x, y - 3, L, 2); for (let j = 0; j < 3; j++) lr('#3d6f98', x + 2 + j * 5, y - 7, 3, 3); lr('#2a2a30', x, y - 1, L, 1); lkWheels(x, y, 2, L) }
  else { lr('#f6f8fa', x, y - 7, L, 6); lr('#4fd0e8', x, y - 3, L, 1); lr('#7fb8d8', x + 1, y - 6, L - 2, 2); lr('rgba(79,208,232,.35)', x, y, L, 1) }
}
function lkEngine(x, y, kind) {
  const g = LG;
  if (kind === 'steam') { lr('#1e1f24', x, y - 7, 14, 6); lr('#1e1f24', x + 10, y - 10, 6, 9); lr('#3a3b40', x + 11, y - 9, 4, 3); lr('#1e1f24', x + 2, y - 11, 3, 4); lr('#c8302a', x - 1, y - 2, 1, 2); lr('#c8302a', x + 16, y - 2, 1, 2); lr('#b8902a', x + 6, y - 8, 2, 1); lkWheels(x, y, 3, 16); lr('#c8302a', x + 3, y, 3, 2); lr('#c8302a', x + 8, y, 3, 2) }
  else if (kind === 'diesel') { lr('#d0702a', x, y - 9, 18, 8); lr('#7a3a1a', x, y - 10, 18, 1); lr('#1e2a2a', x + 14, y - 8, 3, 3); lr('#f0e0a0', x + 17, y - 4, 1, 2); lr('#3a3a3a', x + 2, y - 7, 9, 1); lr('#3a3a3a', x + 2, y - 5, 9, 1); lkWheels(x, y, 3, 18) }
  else if (kind === 'electric') { lr('#c8302a', x, y - 9, 18, 8); lr('#eef0f2', x, y - 4, 16, 1); lr('#1e2a3a', x + 13, y - 8, 4, 3); g.fillStyle = '#c8302a'; g.beginPath(); g.moveTo(x + 18, y - 9); g.lineTo(x + 21, y - 3); g.lineTo(x + 18, y - 1); g.fill(); lr('#2a2a30', x + 6, y - 12, 5, 1); lr('#2a2a30', x + 8, y - 12, 1, 3); lkWheels(x, y, 3, 18) }
  else { g.fillStyle = '#f6f8fa'; g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 14, y - 7); g.quadraticCurveTo(x + 26, y - 5, x + 28, y - 1); g.lineTo(x, y - 1); g.fill(); lr('#4fd0e8', x, y - 3, 22, 1); g.fillStyle = '#1e2a3a'; g.beginPath(); g.moveTo(x + 15, y - 6); g.lineTo(x + 21, y - 5); g.lineTo(x + 16, y - 4); g.fill(); lr('rgba(79,208,232,.35)', x, y, 26, 1) }
}
const LK_TRAIN_OFF = { steam: [-18, 0, 18], diesel: [-18, 0, 18], electric: [-18, 0, 18], future: [-22, -4, 18] };
/* chimney smoke of a steam engine, drawn in world space so it drifts behind the train */
function lkSmoke(x, y, dirx, now) { for (let k = 0; k < 4; k++) lr('rgba(235,235,235,' + (0.7 - k * 0.15) + ')', x - dirx * (k * 6 + 1) - 2, y - 15 - k * 2 - ((now / 400 + k) % 2), 5 + k, 3) }
function lkTrainAt(g, w, L, st, now) {
  const kind = trainLook(w), G = lkGeo(L), T = CFG.T, len = L.len, half = (kind === 'future' ? 24 : 26) / T, h = Math.min(len / 2 - 0.5, half + 0.5), u = h + st.s * (len - 2 * h);
  const hd = st.moving !== 0 ? st.moving : (st.s > 0.5 ? 1 : -1), offs = LK_TRAIN_OFF[kind] || LK_TRAIN_OFF.steam, parts = ['coach', 'coach', 'engine'];
  for (let k = 0; k < 3; k++) {
    const pu = Math.max(0, Math.min(len, u + hd * offs[k] / T)), p = lkAt(L, pu / len); let tx = p.dx * hd, ty = p.dy * hd; const nl = Math.hypot(tx, ty) || 1; tx /= nl; ty /= nl;
    let ang = 0, flip = false;
    if (Math.abs(tx) < 0.35 * Math.abs(ty)) flip = ty < 0; else if (tx >= 0) ang = Math.atan2(ty, tx); else { ang = Math.atan2(-ty, -tx); flip = true }
    g.save(); g.translate(p.x * T, p.y * T + 1); g.rotate(ang); if (flip) g.scale(-1, 1);
    if (parts[k] === 'coach') lkCoach(-8, 3, kind); else { lkEngine(kind === 'future' ? -14 : -9, 3, kind) }
    g.restore();
    if (parts[k] === 'engine' && kind === 'steam') lkSmoke(p.x * T, p.y * T + 3, tx >= 0 ? 1 : -1, now);
  }
}
/* ----- ferries ----- */
const lkDark = w => { const t = w.tod; return t > 0.6 && t < 0.75 ? (t - 0.6) / 0.15 : t >= 0.75 && t < 0.95 ? 1 : t >= 0.95 ? (1 - t) / 0.05 : 0 };       // how dark it is, as render.js works it out
function lkHull(x, y, len, h, c, low) {
  const g = LG; g.fillStyle = '#16202c'; g.beginPath(); g.moveTo(x - 1, y - 1); g.lineTo(x + len - 4, y - 1); g.lineTo(x + len + 3, y + h / 2); g.lineTo(x + len - 4, y + h + 1); g.lineTo(x - 1, y + h + 1); g.fill();
  g.fillStyle = low; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len - 4, y); g.lineTo(x + len + 1, y + h / 2); g.lineTo(x + len - 4, y + h); g.lineTo(x, y + h); g.fill();
  g.fillStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(x + len - 4, y); g.lineTo(x + len + 1, y + h / 2 - 1); g.lineTo(x + len - 5, y + h - 3); g.lineTo(x, y + h - 3); g.fill();
}
function lkWake(x, y, h) { for (let k = 1; k < 6; k++) { const a = 0.5 - k * 0.08; lr('rgba(255,255,255,' + a + ')', x - 4 - k * 7, y + 1 + (k % 2), 5, 1); lr('rgba(255,255,255,' + a + ')', x - 4 - k * 7, y + h - 2 - (k % 2), 5, 1) } }
const lkFolk = (x, y, c) => { lr(c, x, y + 2, 3, 3); lr('#e8c8a0', x, y, 3, 2) };
const LK_FOLK = ['#c85a3a', '#3a7ac8', '#5aa04a', '#c8a03a'];
const lkPennant = (x, y) => { lr('#3a2a1a', x, y, 1, 5); lr('#2a6fd0', x + 1, y, 4, 2); lr('#5a9af0', x + 1, y, 4, 1) };
/* v0.55 (#362): a ferry on a north-south crossing, seen from above with the bow (down the screen for dir 1, up for -1) leading; the side-on drawing slid sideways on these runs */
function lkFerryVert(kind, moving, riders, dir) {
  const g = LG, nf = Math.min(4, riders), C = { sail: ['#7a5230', '#5a3a20', '#a07a4a'], steam: ['#4a4c52', '#8a2a22', '#eae4d6'], motor: ['#f2f4f6', '#2a3a58', '#c8ced6'], future: ['#f4f7fa', '#6f8aa4', '#b9cddd'] }[kind] || ['#f2f4f6', '#2a3a58', '#c8ced6'];
  g.save(); g.scale(1, dir);
  if (moving) for (let k = 1; k < 6; k++) { const a = 0.5 - k * 0.08; lr('rgba(255,255,255,' + a + ')', -3 - k, -21 - k * 6, 3, 2); lr('rgba(255,255,255,' + a + ')', 1 + k, -21 - k * 6, 3, 2); lr('rgba(255,255,255,' + a + ')', -1, -22 - k * 5, 2, 1) }
  const hw = yy => yy <= 11 ? 6 : Math.max(1, 6 - (yy - 11) * 0.85);
  for (let yy = -20; yy <= 20; yy++) { const h = hw(yy) + 1; lr('#16202c', -h, yy, 2 * h, 1) }
  for (let yy = -19; yy <= 19; yy++) { const h = hw(yy); lr(C[1], -h, yy, 2 * h, 1); if (h > 3) lr(C[0], -h + 2, yy, 2 * h - 4, 1) }
  lr("rgba(0,0,0,.2)", -4, 12, 8, 1); lr("rgba(255,255,255,.3)", -4, -18, 1, 28);
  if (kind === 'sail') { lr('#4a3220', -1, -4, 2, 2); lr('#f6f2e6', 1, -14, 4, 20); lr('#e0dac8', 1, -14, 1, 20); lr('#8a6a40', -5, -8, 10, 1) }
  else { lr('#16202c', -5, -9, 10, 15); lr(C[2], -4, -8, 8, 13); lr(kind === 'steam' ? '#eae4d6' : '#eef3f7', -4, -8, 8, 2); for (let k = 0; k < 3; k++) { lr('#3d5a78', -3, -4 + k * 3, 1, 2); lr('#3d5a78', 2, -4 + k * 3, 1, 2) }
    lr('#16202c', -3, 7, 6, 6); lr(kind === 'steam' ? '#2a2a30' : '#c8302a', -2, 8, 4, 4); lr('#16202c', -2, 8, 4, 1) }
  lr('#3a2a1a', 0, -19, 1, 4); lr('#2a6fd0', 1, -19, 3, 2); lr('#5a9af0', 1, -19, 3, 1);
  for (let k = 0; k < nf; k++) lkFolk([-4, 2, -4, 2][k], [-16, -16, 14, 14][k] > 0 ? 13 : -16, LK_FOLK[k]);
  g.restore();
}
/* a ferry: x,y is the top-left of the hull; riders = how many people are aboard (0 shows an empty deck) */
function lkFerryArt(x, y, kind, moving, riders) {
  const g = LG, nf = Math.min(4, riders);
  if (kind === 'sail') {
    g.save(); g.translate(x + 16, y + 5);
    lr('rgba(255,255,255,.3)', -17, 5, 34, 1); lr('#5a3a20', -16, -2, 32, 6); lr('#7a5230', -15, -3, 30, 1); lr('#8f6338', 15, -5, 2, 3); lr('#8f6338', -17, -4, 2, 3); lr('#3e2a18', -14, 2, 28, 1); lr('#a07a4a', -15, -4, 30, 1);
    lr('#8a6a40', -12, -9, 24, 1); lr('#c9a070', -12, -8, 1, 5); lr('#c9a070', 11, -8, 1, 5);            // an awning over benches: a ferry, not a cargo ship
    for (let k = 0; k < nf; k++) lkFolk([-8, -3, 4, 9][k], -8, LK_FOLK[k]);
    lr('#4a3220', -1, -23, 1, 20); for (let i = 0; i < 12; i++) lr(i % 2 ? '#e8e2d0' : '#f6f2e6', 0, -22 + i, 9 - (i > 9 ? 2 : 0), 1);
    lkPennant(-1, -29); g.restore();
  } else if (kind === 'steam') {
    if (moving) lkWake(x, y, 13); lkHull(x, y, 38, 13, '#2a2c30', '#8a2a22'); lr('#eae4d6', x + 6, y - 1, 22, 9); lr('#eae4d6', x + 6, y - 2, 22, 1); for (let k = 0; k < 5; k++) lr('#3d5a78', x + 8 + k * 4, y + 1, 2, 3); lr('#6a5038', x + 6, y + 7, 22, 1); lr('#1e1e22', x + 18, y - 9, 4, 9); lr('#c8302a', x + 18, y - 6, 4, 2);
    for (let k = 0; k < 3; k++) lr('rgba(90,90,90,' + (0.55 - k * 0.15) + ')', x + 16 - k * 6, y - 14 - k * 2, 5 + k, 3);
    lkPennant(x + 9, y - 7); for (let k = 0; k < nf; k++) lkFolk([x + 2, x + 31, x + 5, x + 29][k], y + 3 + (k > 1 ? 4 : 0), LK_FOLK[k]);
  } else if (kind === 'motor') {
    if (moving) lkWake(x, y, 13); lkHull(x, y, 38, 13, '#f2f4f6', '#2a3a58'); lr('#c8ced6', x + 6, y - 1, 22, 9); lr('#f2f4f6', x + 6, y - 2, 22, 1); for (let k = 0; k < 5; k++) lr('#3d6f98', x + 8 + k * 4, y + 1, 2, 3); lr('#1e2a3a', x + 24, y, 3, 4); lr('#c8302a', x + 18, y - 6, 4, 5); lr('#2a2a30', x + 18, y - 7, 4, 1);
    lkPennant(x + 9, y - 7); for (let k = 0; k < nf; k++) lkFolk([x + 2, x + 31, x + 5, x + 29][k], y + 3 + (k > 1 ? 4 : 0), LK_FOLK[k]);
  } else {
    if (moving) lkWake(x, y, 13);
    const sh = (o, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - o, y - o); g.lineTo(x + 28, y - o); g.quadraticCurveTo(x + 40 + o, y + 2, x + 41 + o, y + 6.5); g.quadraticCurveTo(x + 40 + o, y + 11, x + 28, y + 13 + o); g.lineTo(x - o, y + 13 + o); g.closePath(); g.fill() };
    sh(1, '#6f8aa4'); sh(0, '#f4f7fa'); g.fillStyle = '#b9cddd'; g.beginPath(); g.moveTo(x, y + 10); g.lineTo(x + 30, y + 10); g.quadraticCurveTo(x + 37, y + 10, x + 39, y + 8); g.lineTo(x + 39, y + 9); g.quadraticCurveTo(x + 37, y + 13, x + 28, y + 13); g.lineTo(x, y + 13); g.closePath(); g.fill();
    lr('#4fd0e8', x, y + 9, 33, 1); g.fillStyle = '#9fb4c6'; g.beginPath(); g.moveTo(x + 5, y - 2); g.lineTo(x + 26, y - 2); g.quadraticCurveTo(x + 32, y - 1, x + 33, y + 3); g.lineTo(x + 33, y + 7); g.lineTo(x + 5, y + 7); g.closePath(); g.fill();
    g.fillStyle = '#eef3f7'; g.beginPath(); g.moveTo(x + 6, y - 1); g.lineTo(x + 26, y - 1); g.quadraticCurveTo(x + 31, y, x + 32, y + 3); g.lineTo(x + 32, y + 6); g.lineTo(x + 6, y + 6); g.closePath(); g.fill();
    lr('#2c4a66', x + 7, y + 1, 23, 2); lr('#5fa0c8', x + 7, y + 1, 23, 1); lr('#c9d8e4', x + 9, y - 3, 10, 1);
    lkPennant(x + 12, y - 8); for (let k = 0; k < nf; k++) lkFolk([x + 1, x + 34, x + 4, x + 32][k], y + 3 + (k > 1 ? 4 : 0), LK_FOLK[k]);
  }
}
/* ----- piers, stations, track, portals (ground layer) ----- */
function lkPierArt(g, w, L, side, done) {
  const T = CFG.T, W = CFG.W, P = L.path, i0 = side === 0 ? P[0] : P[P.length - 1], i1 = side === 0 ? P[1] : P[P.length - 2];
  const cx = (i0 % W + 0.5) * T, cy = ((i0 / W | 0) + 0.5) * T, dx = Math.sign((i1 % W) - (i0 % W)), dy = Math.sign(((i1 / W) | 0) - ((i0 / W) | 0)), snow = w.season === 3;
  g.save(); if (!done) g.globalAlpha = 0.45; g.translate(cx, cy); g.rotate(Math.atan2(dy, dx));
  const age = villageAge(w), dk = lkDark(w);
  if (age < 8) {       // v0.55 (#362): a timber pier before the motor age: planks, posts, a rope along the edges, a lamp at the end
    lr('#16202c', -1, -4, 34, 8); lr(snow ? '#e4e8ec' : '#8a6a44', 0, -3, 32, 6);
    for (let k = 0; k < 8; k++) lr(snow ? '#d0d6dc' : (k % 2 ? '#a07a4a' : '#7a5a38'), k * 4, -3, 3, 6), lr('rgba(0,0,0,.25)', k * 4 + 3, -3, 1, 6);
    lr('rgba(255,255,255,.22)', 0, -3, 32, 1); for (let k = 0; k < 4; k++) { lr('#16202c', 2 + k * 9, -5, 3, 3); lr('#4a3220', 3 + k * 9, -5, 1, 3); lr('#16202c', 2 + k * 9, 3, 3, 3); lr('#4a3220', 3 + k * 9, 3, 1, 3) }
    lr('#c8b080', 5, -4, 9, 1); lr('#c8b080', 14, -3, 9, 1); lr('#c8b080', 5, 4, 9, 1); lr('#c8b080', 14, 3, 9, 1);
    lr('#2a2c32', 30, -6, 1, 4); lr(dk > 0.3 ? '#fff0b0' : '#e0b040', 29, -7, 3, 2); if (dk > 0.3) lr('rgba(255,214,140,.2)', 24, -12, 14, 12);
  } else {
    lr('#16202c', -1, -4, 34, 8); lr(snow ? '#e4e8ec' : '#8d949c', 0, -3, 32, 6); lr(snow ? '#f4f6f8' : '#b7bec6', 0, -3, 32, 1); lr('#6d747c', 0, 2, 32, 1);
    for (let k = 0; k < 3; k++) lr('#4a3a2a', 4 + k * 11, 3, 3, 4); lr('#e0b040', 29, -3, 2, 2); lr('#e0b040', 29, 1, 2, 2); lr('#3d6f98', 0, -3, 2, 6);
    if (dk > 0.3) lr('rgba(255,214,140,.18)', 22, -10, 14, 12);
  }
  g.restore();
  /* the ticket hut stands on the shore beside the pier */
  const landE = w.terr[i0 + 1] > TERR.SHALLOW && w.terr[i0 - 1] <= TERR.SHALLOW, landN = w.terr[i0 - W] > TERR.SHALLOW && w.terr[i0 + W] <= TERR.SHALLOW;
  const px = dy === 0 ? cx - 9 : (landE || !(w.terr[i0 - 1] > TERR.SHALLOW) ? cx + 3 : cx - 21), py = dy === 0 ? (landN || w.terr[i0 + W] <= TERR.SHALLOW ? cy - 21 : cy + 5) : cy - 8;       // on the shore side of the pier
  g.save(); if (!done) g.globalAlpha = 0.45;
  const lit = lkDark(w) > 0.3, win = lit ? '#ffe9a0' : '#9ad0e8';
  lr('#16202c', px - 1, py - 1, 20, 17);
  if (age < 3) { lr(snow ? '#e8ecf0' : '#7a5230', px, py, 18, 4); lr(snow ? '#f6f8fa' : '#9a6c3e', px, py, 18, 1); lr('#8a6238', px + 1, py + 4, 16, 11); for (let k = 0; k < 4; k++) lr('rgba(0,0,0,.18)', px + 1, py + 6 + k * 3, 16, 1); lr(win, px + 3, py + 6, 4, 3); lr(win, px + 11, py + 6, 4, 3); lr('#4a3220', px + 7, py + 9, 4, 6) }       // timber hut
  else if (age < 8) { lr(snow ? '#e8ecf0' : '#6a4a3a', px, py, 18, 4); lr('#4a3228', px, py + 3, 18, 1); lr('#a8a398', px + 1, py + 4, 16, 11); lr('#c4bfb2', px + 1, py + 4, 16, 1); for (let k = 0; k < 3; k++) lr('rgba(0,0,0,.14)', px + 1, py + 7 + k * 3, 16, 1); lr('#4a5260', px + 3, py + 5, 5, 5); lr(win, px + 4, py + 6, 3, 3); lr('#4a5260', px + 10, py + 5, 5, 5); lr(win, px + 11, py + 6, 3, 3); lr('#4a3220', px + 7, py + 9, 4, 6) }       // stone hut
  else { lr('#3d5f8a', px, py, 18, 4); lr('#e8e4dc', px + 1, py + 4, 16, 11); lr('#9ad0e8', px + 3, py + 6, 4, 3); lr('#9ad0e8', px + 11, py + 6, 4, 3); lr('#4a3a2a', px + 7, py + 9, 4, 6); if (lit) { lr('#ffe9a0', px + 3, py + 6, 4, 3); lr('#ffe9a0', px + 11, py + 6, 4, 3) } }       // modern terminal
  if (lit) lr('rgba(255,214,140,.16)', px - 4, py - 2, 26, 22);
  lkPennant(px + 15, py - 5);
  g.restore();
}
function lkStationArt(g, w, L, e, k, done) {
  /* The track runs along one long side. The platform sits beside the track and the building stands behind it. When the track is on the top side everything is placed mirrored, but the building itself is never turned upside down (its door, windows and clock keep their way up). */
  const T = CFG.T, up = !(e.dir[1] > 0), X = e.x * T, Y = e.y * T, Wd = e.w * T, Ht = e.h * T, kind = trainLook(w), mod = kind === 'electric' || kind === 'future';
  g.save(); if (!done) g.globalAlpha = 0.45; g.translate(X, Y);
  const bx = Math.round((Wd - 46) / 2), snow = w.season === 3, my = (y, h) => up ? Ht - y - h : y, by = up ? Ht - 32 : 0;       // by: where the building's own drawing starts
  lr('#16202c', 3, my(Ht - 15, 15), Wd - 6, 15); lr('#8f969e', 4, my(Ht - 14, 13), Wd - 8, 13); lr('#e0c040', 4, my(Ht - 3, 1), Wd - 8, 1); lr('#7a828a', 4, my(Ht - 14, 1), Wd - 8, 1);       // the platform with its yellow edge line
  lr('#16202c', bx - 1, by + 2, 48, 28); lr(mod ? '#a8605a' : '#a04a3c', bx, by + 9, 46, 20); lr(snow ? '#b9c4d0' : '#4a5260', bx - 1, by + 3, 48, 7);       // building, roof
  lr('#2a303a', bx + 14, by - 1, 18, 5); lr(snow ? '#b9c4d0' : '#5a6270', bx + 15, by, 16, 2);                                                         // a gable over the door
  for (let j = 0; j < 4; j++) lr('#f0d890', bx + 5 + j * 10, by + 14, 5, 6); lr('#3a2a1a', bx + 20, by + 21, 6, 8);
  lr('#f2f2f2', bx + 20, by + 5, 6, 6); lr('#222', bx + 22, by + 6, 1, 3); lr('#222', bx + 22, by + 8, 2, 1);                                           // a clock on the gable, the way up
  lr('#c8d0d8', 5, my(Ht - 19, 3), Wd - 10, 3); for (let j = 0; j < 4; j++) lr('#7a828a', 7 + j * 16, my(Ht - 16, 9), 1, 9);                         // the platform roof on posts, over the platform only
  lr('#16202c', bx + 36, by - 1, 6, 9); lr('#8a5a48', bx + 37, by, 4, 7); lr(snow ? '#e8eaed' : '#3a4048', bx + 36, by - 2, 6, 1);       // a chimney
  lr(snow ? '#dfe6ee' : '#6a7484', bx + 1, by + 3, 44, 1); lr('#2a303a', bx, by + 10, 46, 1);       // the roof ridge and the eave shadow
  lr('#5a3d22', 9, my(Ht - 10, 2), 9, 2); lr('#3e2a18', 10, my(Ht - 8, 2), 1, 2); lr('#3e2a18', 16, my(Ht - 8, 2), 1, 2);       // a bench
  for (const lx of [Wd - 14, 26]) { lr('#2a303a', lx, my(Ht - 13, 7), 1, 7); lr('#f0d890', lx - 1, my(Ht - 14, 2), 3, 2) }       // two lamps
  if (mod) lr('#30343a', 0, my(Ht - 20, 1), Wd, 1);
  g.restore();
}
function lkTrackLine(g, pts, ghost) {
  let acc = 0; g.save(); if (ghost) g.globalAlpha = 0.4;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 2)); for (let s = 1; s <= n; s++) { acc += d / n; if (acc >= 3) { acc = 0; const ang = Math.atan2(y1 - y0, x1 - x0), x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = '#6b4f34'; g.fillRect(-1, -3.6, 2, 7.2); g.restore() } } }
  for (const off of [-2.2, 2.2]) { g.beginPath(); for (let i = 0; i < pts.length; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], ang = Math.atan2(b[1] - a[1], b[0] - a[0]), x = pts[i][0] - Math.sin(ang) * off, y = pts[i][1] + Math.cos(ang) * off; if (i) g.lineTo(x, y); else g.moveTo(x, y) } g.strokeStyle = ghost ? '#c8d0d8' : '#a9b2bc'; g.lineWidth = 0.9; g.stroke() }
  g.restore();
}
function lkPortalArt(g, i, W, T, ghost) {
  const x = (i % W + 0.5) * T, y = ((i / W | 0) + 0.5) * T; g.save(); if (ghost) g.globalAlpha = 0.45;
  lr('#16202c', x - 15, y - 9, 30, 18); lr('#6f7278', x - 14, y - 8, 28, 16); lr('#8a8d94', x - 14, y - 8, 28, 2); for (let k = 0; k < 4; k++) lr('#5d6066', x - 14 + k * 7, y - 6, 1, 14);
  lr('#9a9da4', x - 10, y - 6, 20, 14); lr('#14161a', x - 7, y - 2, 14, 10); lr('#14161a', x - 5, y - 4, 10, 2); lr('#e0c040', x - 1, y - 7, 2, 1); g.restore();
}
/* a junction where two lines share track gets a small yellow switch marker */
function lkSwitches(w) {
  const key = (w.links || []).map(l => l.id).join(','); if (w._lkSwK === key) return w._lkSw; w._lkSwK = key; const sw = new Set(), rails = (w.links || []).filter(l => l.kind === 'rail');
  if (rails.length > 1) { const nb = new Map(); for (const L of rails) for (let i = 0; i < L.path.length; i++) { const t = L.path[i], set = nb.get(t) || new Set(); if (i) set.add(L.path[i - 1]); if (i < L.path.length - 1) set.add(L.path[i + 1]); nb.set(t, set) }
    for (const [t, set] of nb) if (set.size >= 3) sw.add(t) }
  return w._lkSw = sw;
}
function linkGround(g, w, x0, x1, y0, y1, now) {
  if (!w.links || !w.links.length) return; LG = g; const T = CFG.T, W = CFG.W, vis = i => { const x = i % W, y = (i / W) | 0; return x >= x0 - 2 && x <= x1 + 2 && y >= y0 - 2 && y <= y1 + 2 };
  for (const L of w.links) {
    const done = lkDone(w, L);
    if (L.kind === 'ferry') { for (let s = 0; s < 2; s++) if (vis(s === 0 ? L.a : L.b)) lkPierArt(g, w, L, s, done); continue }
    const tun = L.tun || [], inTun = i => tun.some(t => i > t[0] && i < t[1]); let run = [];
    const flush = () => { if (run.length > 1) lkTrackLine(g, run, !done); run = [] };
    for (let i = 0; i < L.path.length; i++) { const t = L.path[i]; if (inTun(i) || !vis(t)) { flush(); continue } run.push([(t % W + 0.5) * T, ((t / W | 0) + 0.5) * T]) } flush();
    for (const tr of tun) for (const i of tr) if (vis(L.path[i])) lkPortalArt(g, L.path[i], W, T, !done);
    for (let k = 0; k < 2; k++) { const e = L.ends[k]; if (e && e.x + e.w >= x0 && e.x <= x1 && e.y + e.h >= y0 - 2 && e.y <= y1 + 2) lkStationArt(g, w, L, e, k, done) }
  }
  const sw = lkSwitches(w); if (sw.size) for (const t of sw) if (vis(t)) lr('#f0d040', (t % W + 0.5) * T + 4, ((t / W | 0) + 0.5) * T - 1, 2, 2);
}
/* vehicles are y-sorted with everything else: rows[y] gets one entry per vessel in view */
function linkRows(g, w, rows, x0, x1, y0, y1, now) {
  if (!w.links || !w.links.length) return; const T = CFG.T, W = CFG.W, tick = w.tick, riders = new Map();
  for (const v of w.vills) if (v.ride && tick >= v.ride.dep) riders.set(v.ride.id, (riders.get(v.ride.id) || 0) + 1);
  for (const L of w.links) {
    if (!lkDone(w, L)) continue; const n = lkCount(L), len = L.len;
    for (let k = 0; k < n; k++) {
      const st = lkState(w, L, tick, k), kind = L.kind;
      if (kind === 'ferry') {
        const u = Math.max(1, Math.min(len - 1, 1 + st.s * (len - 2))), p = lkAt(L, u / len), edge = Math.min(u - 1, len - 1 - u), side = edge < 1.2 ? 7 * (1 - edge / 1.2) : 0;
        const dirx = (st.moving !== 0 ? st.moving : (st.s > 0.5 ? 1 : -1)) * (Math.abs(p.dx) > 0.01 ? Math.sign(p.dx) : 1), vert = Math.abs(p.dy) > Math.abs(p.dx);
        const px = p.x * T + (vert ? side : 0), py = p.y * T + (vert ? 0 : side), ty = Math.floor(py / T), bob = Math.round(Math.sin(now / 520 + L.id) * 1), nr = Math.round((riders.get(L.id) || 0) / n);
        const look = ferryLook(w), moving = st.moving !== 0 && edge > 0.2;
        if (rows[ty]) rows[ty].push({ y: py, fn: () => { LG = g; g.save(); if (vert) { const dv = (st.moving !== 0 ? st.moving : (st.s > 0.5 ? 1 : -1)) * (p.dy < 0 ? -1 : 1); g.translate(px + bob, py); lkFerryVert(look, moving, nr, dv >= 0 ? 1 : -1) } else { g.translate(px, py + bob); g.scale(dirx >= 0 ? 1 : -1, 1); lkFerryArt(look === 'sail' ? -16 : -19, -6, look, moving, nr) } g.restore() } });
      } else {
        const u = len * st.s, p = lkAt(L, Math.min(1, Math.max(0, st.s))), ty = Math.floor(p.y);
        if (rows[ty]) rows[ty].push({ y: p.y * T + 2, fn: () => { LG = g; lkTrainAt(g, w, L, st, now) } });
      }
    }
  }
}
/* ----- v0.53: jetliners land, park while people walk to and from the terminal, take off and leave. A pure function of the tick: nothing is stored. ----- */
const JET = { T: 2400, approach: 300, roll: 120, park: 1080, takeoff: 120, climb: 280 };
function jetPhase(w, b) {
  const u = (((w.tick + (b.id || 0) * 577) % JET.T) + JET.T) % JET.T; let e = JET.approach; if (u < e) return { ph: 'approach', p: u / JET.approach };
  let s = e; e += JET.roll; if (u < e) return { ph: 'roll', p: (u - s) / JET.roll }; s = e; e += JET.park; if (u < e) return { ph: 'park', p: (u - s) / JET.park };
  s = e; e += JET.takeoff; if (u < e) return { ph: 'takeoff', p: (u - s) / JET.takeoff }; s = e; e += JET.climb; if (u < e) return { ph: 'climb', p: (u - s) / JET.climb }; return { ph: 'away', p: 0 };
}
function jetSprite(g, X, Y, alt, nose) {
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(X, Y + 3, 10, 2, 0, 0, 6.2832); g.fill();
  g.save(); g.translate(Math.round(X), Math.round(Y - alt)); g.rotate(nose);
  lr('#e8eef2', -11, -2, 22, 4); lr('#cfd8de', 6, -3, 5, 3); lr('#6aa0c8', 8, -1, 3, 1); lr('#cfd8de', -3, -9, 3, 18); lr('#cfd8de', -11, -5, 3, 3); lr('#c8553a', -10, -1, 4, 1); g.restore();
}
function jetsDraw(g, w, now, tlx, tly, z) {
  if (!w.has('jetliners')) return; const T = CFG.T;
  for (const b of w.buildings.values()) {
    if (b.type !== 'airport') continue; const X = b.x * T, Y = b.y * T, Wd = b.w * T;
    if (Math.abs(X + Wd / 2 - R.cam.x) > R.vw / z + 360 || Math.abs(Y - R.cam.y) > R.vh / z + 200) continue;
    const f = jetPhase(w, b), ry = Y + 37, stop = X + 107, p = f.p, e2 = q => q * q * (3 - 2 * q);
    if (f.ph === 'approach') jetSprite(g, X - 240 + (X + 6 - (X - 240)) * p, ry, 46 * (1 - p), 0.0 + 0.08 * (1 - p));
    else if (f.ph === 'roll') jetSprite(g, X + 6 + (stop - X - 6) * (1 - (1 - p) * (1 - p)), ry, 0, 0);
    else if (f.ph === 'takeoff') jetSprite(g, stop + (X + Wd - 8 - stop) * p * p, ry, 0, 0);
    else if (f.ph === 'climb') jetSprite(g, X + Wd - 8 + 300 * p, ry, 76 * e2(p), -0.22 * Math.min(1, p * 4));
    else if (f.ph === 'park') {          // people walk between the terminal door and the aircraft: out of it at the start, back to it at the end
      const walk = p < 0.12 ? 1 - p / 0.12 : p > 0.88 ? (p - 0.88) / 0.12 : -1;
      if (walk >= 0) for (let k = 0; k < 3; k++) { const q = Math.max(0, Math.min(1, walk * 1.3 - k * 0.12)), px = X + 40 + (stop - 12 - X - 40) * q + k * 2, py = ry - 5 + (k % 2) * 4 - 6 * Math.sin(q * 3.14) * 0; lr(['#c85a3a', '#3a7ac8', '#c8a03a'][k], px, py + 2, 2, 3); lr('#e8c8a0', px, py, 2, 2) }
    }
  }
}
/* ----- v0.53 (#340): hill works ----- */
function lkBlob(cx, cy, rx, ry, ph, c, dy) {
  for (let yy = -ry - 3; yy <= ry + 3; yy++) { let L = null, R2 = null; for (let xx = -rx - 4; xx <= rx + 4; xx++) { const an = Math.atan2(yy / ry, xx / rx), f = 1 + 0.10 * Math.sin(3 * an + ph) + 0.06 * Math.sin(5 * an + ph * 2) + 0.04 * Math.sin(7 * an + 1), d = Math.hypot(xx / rx, yy / ry); if (d <= f) { if (L === null) L = xx; R2 = xx } } if (L !== null) lr(c, Math.round(cx + L), Math.round(cy + yy + dy), R2 - L + 1, 1) }
}
function lkQuarryArt(g, w, q, now) {
  const T = CFG.T, qx = q.x * T, qy = q.y * T, QW = q.w * T - 8, QH = q.h * T - 8, cx0 = qx + 4 + QW / 2, cy0 = qy + 4 + QH / 2, snow = w.season === 3;
  const fills = ['#868a92', '#7c8088', '#72767e', '#686c74', '#5e626a'], lit = ['#9ea2aa', '#949aa0', '#8a8e96', '#80848c', '#767a82'];
  /* v0.55 (#363): a pit of hard-edged terraces in the game's own pixel style (chamfered steps, a dark outline, a lit rim on the far side, strata lines), a dark floor, a zigzag haul road */
  const oct = (c, X, Y, hw, hh, ch) => { lr(c, X - hw + ch, Y - hh, 2 * hw - 2 * ch, 2 * hh); lr(c, X - hw, Y - hh + ch, 2 * hw, 2 * hh - 2 * ch) }, dark = lkDark(w);
  oct('rgba(20,22,28,.35)', cx0 + 2, cy0 + 4, 46, 38, 10);
  const lv = [[0, 0, 44, 36], [-3, 2, 37, 30], [-6, 4, 30, 24], [-8, 6, 23, 18], [-10, 7, 15, 11]];
  for (let k = 0; k < 5; k++) { const [ox, oy, rx, ry] = lv[k], X = cx0 + ox, Y = cy0 + oy, ch = 8 - k;
    oct('#2a2c32', X, Y, rx + 1, ry + 1, ch + 1); oct(snow ? '#e8edf2' : lit[k], X, Y, rx, ry, ch); oct(snow ? '#9aa4b0' : fills[k], X + 1, Y + 2, rx - 2, ry - 3, ch);
    for (let m = 0; m < 3; m++) lr('rgba(0,0,0,.16)', X - rx + 8 + (m * 13 + k * 5) % 12, Y - ry + 7 + m * Math.floor(ry / 2.4), 10 + (m * 7) % 9, 1) }
  oct('#34363c', cx0 - 10, cy0 + 8, 11, 8, 3); lr('#44474e', cx0 - 18, cy0 + 4, 16, 1);
  lr('#3c5a6e', cx0 - 16, cy0 + 8, 12, 6); lr('#5a7a8e', cx0 - 15, cy0 + 9, 5, 1);
  for (let k = 0; k < 4; k++) lr('#9a958a', cx0 + 22 - k * 5, cy0 - 10 + k * 5, 6, 3);
  const cy = (now / 6400 + q.id * 0.37) % 1, ph = cy < 0.5 ? cy * 2 : 2 - cy * 2, tx2 = cx0 + 22 - ph * 15 - 6, ty2 = cy0 - 10 + ph * 15 - 2;       // a dump truck driving down the haul ramp and back up again (v0.55: it no longer jumps from the bottom to the top)
  lr('#16202c', tx2, ty2, 12, 8); lr('#e8b020', tx2 + 1, ty2 + 1, 10, 6); lr('#b07a10', tx2 + 1, ty2 + 1, 6, 4); lr('#9ad0e8', tx2 + 8, ty2 + 2, 2, 2); lr('#22242a', tx2 + 2, ty2 + 7, 2, 2); lr('#22242a', tx2 + 8, ty2 + 7, 2, 2);
  const sw = Math.sin(now / 1400 + q.id) * 2, ex = qx + 24, ey = qy + 36;       // the digger on a lower bench, its arm swinging a little
  lr('#16202c', ex - 1, ey - 1, 14, 9); lr('#f0b020', ex, ey, 12, 7); lr('#22242a', ex - 1, ey + 7, 14, 3); lr('#9ad0e8', ex + 8, ey + 1, 3, 3);
  lr('#16202c', ex - 10, ey - 7 + sw, 13, 3); lr('#f0b020', ex - 9, ey - 6 + sw, 11, 1); lr('#16202c', ex - 10, ey - 7 + sw, 3, 10); lr('#f0b020', ex - 9, ey - 6 + sw, 1, 8);
  for (let k = 0; k < 3; k++) lr(['#8e8a82', '#9a968e', '#a6a29a'][k], qx + q.w * T - 6 + k * 2, qy + q.h * T - 14 - k * 3, 14 - k * 4, 3);       // spoil heap
  for (let k = 0; k < 3; k++) { const bx = qx + q.w * T - 22 + k * 7, by = qy + q.h * T - 8 - (k % 2) * 3; lr('#16202c', bx - 1, by - 1, 8, 7); lr('#c9c4b8', bx, by, 6, 5); lr('#e2ded2', bx, by, 6, 1); lr('#a8a398', bx + 5, by, 1, 5) }       // cut blocks
  for (let k = 0; k < 4; k++) { const f = ((now / 900 + k * 0.25 + q.id * 0.13) % 1); lr('rgba(214,206,190,' + (0.45 * (1 - f)).toFixed(2) + ')', tx2 + 2 - f * 10 - k * 2, ty2 - 2 - f * 6, 3 + (k % 2) * 2, 2) }       // dust behind the truck
  if (dark > 0.3) { lr('#2a2c32', ex + 14, ey - 12, 2, 14); lr('#ffe9a0', ex + 13, ey - 14, 4, 3); lr('rgba(255,214,140,' + (0.2 * dark).toFixed(2) + ')', ex - 14, ey - 26, 44, 34); lr('rgba(255,214,140,' + (0.16 * dark).toFixed(2) + ')', ex - 6, ey - 18, 28, 20) }       // a work light at night
}
function lkReservoirArt(g, w, q, now) {
  const T = CFG.T, X = q.x * T, Y = q.y * T, snow = w.season === 3, wv = Math.floor(now / 500) % 3;
  lr('#16202c', X - 1, Y - 1, q.w * T + 2, q.h * T + 2); lr(snow ? '#c9d8e4' : '#3f7ea8', X, Y, q.w * T, q.h * T); lr(snow ? '#e4eef4' : '#5a9ac4', X + 3, Y + 3, q.w * T - 6, q.h * T - 6);
  for (let k = 0; k < 4; k++) lr('rgba(255,255,255,.35)', X + 8 + ((k * 17 + wv * 5) % (q.w * T - 20)), Y + 8 + k * 9, 6, 1);
  lr('#8d949c', X - 2, Y - 4, q.w * T + 4, 4); lr('#b7bec6', X - 2, Y - 4, q.w * T + 4, 1); lr('#6d747c', X - 2, Y - 1, q.w * T + 4, 1);       // the dam wall along the hill side
  lr('#16202c', X + q.w * T - 2, Y + q.h * T - 12, 16, 14); lr('#d8d4c8', X + q.w * T - 1, Y + q.h * T - 10, 14, 10); lr('#4a5a7a', X + q.w * T - 2, Y + q.h * T - 14, 16, 4); lr('#3d6f98', X + q.w * T + 4, Y + q.h * T - 6, 3, 6);        // pump house
}
function lkMastArt(g, w, q, now) {
  const T = CFG.T, X = q.x * T + 8, Y = q.y * T + 15, on = Math.floor(now / 700) % 2 === 0;
  g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(X, Y, 7, 2, 0, 0, 6.2832); g.fill();
  lr('#16202c', X - 4, Y - 2, 8, 3); lr('#6a727a', X - 3, Y - 2, 6, 2);
  for (let k = 0; k < 6; k++) { const y = Y - 4 - k * 6, hw = 3 - Math.floor(k / 2); lr('#16202c', X - hw - 1, y - 1, 2, 7); lr('#16202c', X + hw, y - 1, 2, 7); lr('#c8ced6', X - hw, y, 1, 6); lr('#c8ced6', X + hw, y, 1, 6); lr('#9aa2aa', X - hw, y + (k % 2 ? 0 : 5), hw * 2 + 1, 1) }
  lr('#16202c', X - 1, Y - 44, 2, 8); lr('#c8ced6', X, Y - 43, 1, 7); lr('#e8eef2', X - 4, Y - 33, 3, 2); lr('#e8eef2', X + 2, Y - 36, 3, 2);       // dishes
  lr(on ? '#ff3a2a' : '#7a2a24', X - 1, Y - 47, 3, 3);
}
function hillRows(g, w, rows, x0, x1, y0, y1, now) {
  const H = w.hill; if (!H || !H.works.length) return; LG = g;
  for (const q of H.works) {
    if (q.x + q.w < x0 - 2 || q.x > x1 + 2 || q.y + q.h < y0 - 3 || q.y > y1 + 3) continue; const fn = q.kind === 'quarry' ? lkQuarryArt : q.kind === 'reservoir' ? lkReservoirArt : lkMastArt;
    if (q.kind === 'mast') { const ty = q.y; if (rows[ty]) rows[ty].push({ y: (q.y + 1) * CFG.T, fn: () => { LG = g; fn(g, w, q, now) } }) } else fn(g, w, q, now);
  }
}
