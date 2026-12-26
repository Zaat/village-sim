/* v0.57 (#371, #290): the colony film, redone as one continuous picture (docs/FILMS.md): the colonists board, the ship lifts off, crosses to the new world, lands, and the flag goes up.
   Display only: no dice from the world, nothing saved. The ship keeps its look from the launch field to the new ground. */
const COL_LIFT = 3900, COL_APEX = 8200, COL_DESC = 13000, COL_DOWN = 16600, COL_LEN = 21500;
/* the colony ship: (x, y) is the middle of the ground line it stands on; faces: how many windows have someone behind them; door 0..1 the ramp */
function filmShip(p, x, y, flame, t, faces, door) {
  p.r(CS_SOFT, x - 9, y - 50, 19, 42); p.r('#f2f4f6', x - 8, y - 49, 17, 40); p.r('#c9d0d8', x + 4, y - 49, 5, 40);
  for (let i = 0; i < 9; i++) p.r(CS_SOFT, x - i - 1, y - 59 + i, i * 2 + 3, 2);
  for (let i = 0; i < 9; i++) p.r('#d4332f', x - i, y - 58 + i, i * 2 + 1, 1);
  p.r('#d4332f', x - 8, y - 21, 17, 2);
  for (let k = 0; k < 3; k++) { const wy = y - 45 + k * 8; p.r(CS_SOFT, x - 4, wy, 9, 7); p.r('#7fc4e8', x - 3, wy + 1, 7, 5); p.r('#d8f4ff', x - 3, wy + 1, 2, 1); if (faces > k) { p.r('#f0c8a0', x - 1, wy + 2, 3, 3); p.r('#3d2b1f', x - 1, wy + 2, 3, 1) } }
  for (const s of [-1, 1]) { const lx = x + s * 9 - (s < 0 ? 4 : 0); p.r(CS_SOFT, lx, y - 20, 5, 17); p.r(s < 0 ? '#d4332f' : '#a82420', lx + 1, y - 19, 3, 15); p.r(CS_OUT, x + s * 12 - 1, y - 3, 3, 3) }
  p.r(CS_SOFT, x - 6, y - 8, 13, 4); p.r('#6a7480', x - 5, y - 8, 11, 3);
  if (door > 0) { p.r('#141a28', x - 4, y - 19, 9, 10); const h = Math.round(9 * door), n = Math.round(10 * door); p.r('#e6eaee', x - 4, y - 19, 9, 9 - h); for (let i = 0; i < n; i++) p.r('#8d99a5', x - 3 - i / 3, y - 9 + i, 7 + i * 2 / 3, 1) }
  if (flame > 0) { const w = Math.round(Math.sin(t / 45) * 1.5); p.r('#e8541a', x - 5, y - 4, 11, 12 * flame + w); p.r('#f6a21c', x - 3, y - 4, 7, 9 * flame); p.r('#fff0a0', x - 1, y - 4, 3, 5 * flame) }
}
const colAlt = T => { const q = csClamp((T - COL_LIFT) / (COL_APEX - COL_LIFT), 0, 1); return FILM_TOP * (q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) };
const colInfo = info => info || { name: 'The colony', body: 'Mars' };
function filmColonyDraw(g, p, T) {
  const t = T, info = colInfo(CS.info), pal = csBody(info.body), alt = colAlt(T), cam = filmCam(alt + 12 * csClamp(alt / 200, 0, 1));
  const cross = filmSm((T - COL_APEX + 400) / (COL_DESC - COL_APEX)), desc = filmSm((T - COL_DESC) / 2000), land = filmSm((T - COL_DESC - 400) / (COL_DOWN - COL_DESC - 400));
  filmSky(p, cam, t); filmGround(p, cam);
  /* leaving: the round world under the ship draws away and slides off; ahead, the new one grows */
  const leave = filmSm((T - COL_APEX) / 2600);
  if (T >= COL_APEX) {
    csSky(p, [6, 10, 26], [20, 40, 84], 135); csDrawStars(p, csStars(p, 80, 135, csLcg(9)), t * 0.004, 135);
    const R = 450 - 436 * Math.pow(leave, 0.35), top = 108 + 22 * leave + 40 * filmSm((T - COL_APEX - 2400) / 2400); if (top < 134) filmHomeWorld(p, 120 - 82 * leave, top, Math.max(12, R));
    const grow = filmSm((T - COL_APEX - 900) / (COL_DESC - COL_APEX - 500));
    if (grow > 0) { const r = 1 + 38 * grow + 70 * desc, ox = 204 - 30 * grow - 54 * desc, oy = 24 + 16 * grow + 118 * desc; filmOtherWorld(p, pal, ox, oy, r) }
  }
  /* arriving: that world's sky fills in and its ground comes up */
  if (desc > 0) {
    g.globalAlpha = desc; csSky(p, pal.top, pal.bot, 135); csDrawStars(p, csStars(p, pal.stars, 50, csLcg(37)), 0, 50); g.globalAlpha = 1;
    g.globalAlpha = desc; p.disc(pal.sun[0], 196, 26, 12); p.disc(pal.sun[1], 196, 26, 9); g.globalAlpha = 1;
    const gy = 96 + 70 * (1 - land);
    for (let x = 0; x < 240; x++) { const h = gy + Math.sin(x / 9) * 4 + Math.sin(x / 3); p.r(pal.g1, x, h, 1, 135 - h); p.r(pal.g2, x, h + 14, 1, 135) }
    if (gy < 134) { p.r(pal.rim, 0, gy + 4, 240, 3); csRocks(p, pal, 34, gy + 9, 24) }
  }
  /* where the ship is: on the pad, climbing, sailing, coming down */
  const pad = 108 + cam, sail = filmSm((T - COL_APEX + 900) / 1500), bob = Math.sin(T / 600) * 2 * cross * (1 - desc);
  const climbY = 108 - (alt - cam);
  const x = 122 + 6 * sail * (1 - desc) - 2 * desc * 1, y = T < COL_DESC ? climbY * (1 - sail) + 92 * sail + bob : 92 + (116 - 92) * land;
  const flame = T < COL_LIFT - 250 ? 0 : T < COL_APEX ? 1 : T < COL_DESC ? 0.45 : T < COL_DOWN ? 0.8 : 0;
  /* smoke at the pad and the trail, then the dust of the landing */
  if (T > COL_LIFT && T < COL_APEX + 500) for (let j = 0; j < 46; j++) { const at = T - j * 55; if (at < COL_LIFT || at > COL_APEX - 800) continue; const sy = 108 - (colAlt(at) - cam) + 3; if (sy > 135) continue; g.globalAlpha = Math.max(0, 0.5 - j / 92); p.r('#f4f4f0', 118 - j / 6 + Math.sin(j * 2.3) * j / 12, sy, 9 + j / 4, Math.max(7, colAlt(at) - colAlt(at - 55) + 1)) } g.globalAlpha = 1;
  if (T >= COL_LIFT - 250 && T < COL_LIFT + 1000) { const d = csClamp((T - COL_LIFT + 250) / 800, 0, 1); for (let j = 0; j < 16; j++) { const s = j % 2 ? 1 : -1; g.globalAlpha = (0.85 - (j >> 1) * 0.08) * (1 - csClamp((T - COL_LIFT - 450) / 550, 0, 1)); p.r('#eceae2', 118 + s * d * (6 + (j >> 1) * 9), 103 - (j % 3) * 4 + cam, 11, 8) } g.globalAlpha = 1 }
  /* the watchers at home wave, then jump */
  if (cam <= 40) filmCrowd(p, t, FILM_FOLK.map(([fx, fy, c]) => [fx < 120 ? fx - 14 : fx + 8, fy + cam, c]), T > COL_LIFT - 300);
  /* the door, and who is behind the windows */
  const boarded = [1100, 1900, 2700].filter(a => T > a + 700).length;
  const door = T < COL_LIFT - 400 ? 1 - filmSm((T - 3150) / 300) : filmSm((T - COL_DOWN - 500) / 500);
  const out = [COL_DOWN + 1100, COL_DOWN + 1600, COL_DOWN + 2100], faces = T < COL_DOWN ? boarded : 3 - out.filter(a => T > a).length;
  filmShip(p, Math.round(x), Math.round(y), flame, t, faces, door);
  /* boarding: three walk up the ramp one after another */
  if (T < 3600) [1100, 1900, 2700].forEach((a, i) => { const q = csClamp((T - a + 900) / 1600, 0, 1); if (q >= 1) return; const sx = 52 - i * 13, wx = sx + (122 - sx) * q, wy = 118 - 17 * filmSm((q - 0.75) / 0.25); filmSuit(p, Math.round(wx) - 1, Math.round(wy) - (q > 0 && q < 1 && (T / 130 | 0) % 2 ? 1 : 0), false) });
  if (T >= COL_DOWN && T < COL_DOWN + 900) { const d = (T - COL_DOWN) / 900; g.globalAlpha = 0.75 * (1 - d); for (let j = 0; j < 14; j++) p.r(pal.rk1, x + (j % 2 ? 1 : -1) * (7 + d * (8 + (j >> 1) * 7)), 114 - (j % 3) * 3, 9, 5); g.globalAlpha = 1 }
  /* out on the new ground: down the ramp, the flag goes up, hands in the air */
  if (T > COL_DOWN + 1000) {
    const rise = filmSm((T - COL_DOWN - 2600) / 1100);
    if (T > COL_DOWN + 2400) { const fx = 68, fy = 120, top = fy - 8 - 40 * rise; p.r(CS_OUT, fx, top, 3, fy - top); p.r('#ffe08a', fx - 1, top - 2, 5, 3);
      if (rise > 0.35) { const w0 = Math.round(28 * filmSm((rise - 0.35) / 0.65)); for (let i = 0; i < w0; i++) { const w = Math.round(Math.sin(i / 5 - t / 170)); p.r('#3f78a8', fx + 3 + i, top + 1 + w, 1, 17); p.r('#5f98c8', fx + 3 + i, top + 1 + w, 1, 2) }
        if (w0 > 22) { p.r('#e7d2a4', fx + 9, top + 8, 11, 7); p.r('#c4543c', fx + 7, top + 6, 15, 3); p.r('#c4543c', fx + 9, top + 4, 11, 2); p.r('#6b4a2a', fx + 13, top + 11, 3, 4) } } }
    [[COL_DOWN + 1100, 92, 122], [COL_DOWN + 1600, 160, 120], [COL_DOWN + 2100, 180, 125]].forEach(([a, tx, ty], i) => { if (T < a) return; const q = filmSm((T - a) / 1100), sx = 122, sy = 116; const wx = sx + (tx - sx) * q, wy = sy + (ty - sy) * q; filmSuit(p, Math.round(wx), Math.round(wy) - (q < 1 && (T / 130 | 0) % 2 ? 1 : 0), q >= 1 && T > COL_DOWN + 3000 && (Math.floor(t / 380) + i) % 2 === 0) });
    /* a first dome opens out beside the ship */
    const dm = filmSm((T - COL_DOWN - 2000) / 1400); if (dm > 0) { const cx = 206, base = 114, r = Math.round(16 * dm); for (let yy = 0; yy <= r; yy++) { const w = Math.round(Math.sqrt(r * r - yy * yy)); p.r(CS_OUT, cx - w - 1, base - yy - 1, w * 2 + 3, 1); p.r(yy % 6 === 3 ? '#9fb4c8' : '#e6eaee', cx - w, base - yy, w * 2 + 1, 1) } if (r > 8) { p.r('#7fc4e8', cx - 8, base - 7, 4, 4); p.r('#7fc4e8', cx + 3, base - 7, 4, 4) } }
  }
  if (T > COL_APEX + 500 && T < COL_DOWN - 600) { const a = Math.min(filmSm((T - COL_APEX - 500) / 500), filmSm((COL_DOWN - 600 - T) / 500)); g.globalAlpha = 0.45 * a; p.r('#05101c', 8, 8, 74, 14); g.globalAlpha = a; g.fillStyle = '#7fe8c4'; g.font = 'bold 12px monospace'; g.fillText(i18n('DAY {n}', { n: 1 + Math.round(58 * csClamp((T - COL_APEX) / (COL_DOWN - COL_APEX), 0, 1)) }), 24, 35); g.globalAlpha = 1 }
}
const COL_PLACE = { moon: 'The Moon', mars: 'Mars', ice: 'An ice moon' };
FILMS.colony = { name: 'The colony', sub: 'A new home', len: COL_LEN, draw: filmColonyDraw,
  title: info => colInfo(info).name, line: info => i18n(COL_PLACE[csBody(colInfo(info).body).key]),
  cues: [[1, () => FILM_SND('songPlay', CS.w)], [450, () => FILM_SND('sndHatch', false)], [COL_LIFT - 960, () => FILM_SND('sndLaunch', 'colony', 6500)], [3200, () => FILM_SND('sndHatch', true)], [COL_LIFT + 150, () => FILM_SND('sndCheer', 3, 2.2)],
    [COL_APEX + 900, () => FILM_SND('sndBlips', [520, 660, 780], 0.22, 0.05)], [COL_DESC - 300, () => FILM_SND('sndBlips', [780, 660, 880], 0.18, 0.05)], [COL_DESC + 1200, () => FILM_SND('sndLaunch', 'sounding', 2600)],
    [COL_DOWN, () => FILM_SND('sndLanding')], [COL_DOWN + 500, () => FILM_SND('sndHatch', false)], [COL_DOWN + 2800, () => FILM_SND('sndCheer', 3, 2.2)]] };
