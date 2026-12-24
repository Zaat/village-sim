/* v0.57 (#371, #364): the mission films. Display only: no dice from the world, nothing saved. Each film is a list of shots drawn on the 240x135 grid of the colony film (cutscene.js), with something moving in every frame.
   First finished film: the sounding rocket. The other four follow once it has been looked at. */
const FILM_FADE = 450;
/* the small rocket of the first flight: (x, y) is the top of its body */
function filmSmallRocket(p, x, y, flame, t) {
  const O = CS_SOFT; p.r(O, x - 2, y - 3, 5, 24); p.r(O, x - 1, y - 6, 3, 3); p.r('#f2f4f6', x - 1, y, 3, 19); p.r('#c9d0d8', x + 1, y, 1, 19); p.r('#d4332f', x - 1, y - 3, 3, 5); p.r('#d4332f', x - 1, y + 11, 3, 2);
  p.r(O, x - 5, y + 13, 4, 8); p.r('#d4332f', x - 4, y + 14, 2, 6); p.r(O, x + 2, y + 13, 4, 8); p.r('#a82420', x + 3, y + 14, 2, 6);
  if (flame > 0) { const w = Math.round(Math.sin(t / 45)); p.r('#e8541a', x - 1, y + 21, 3, 8 * flame + w); p.r('#f6a21c', x - 1, y + 21, 3, 5 * flame); p.r('#fff0a0', x, y + 21, 1, 3 * flame) }
}
/* a striped parachute, its top at y: the dark edge first, then the cloth, then the lines to the load */
function filmChute(g, p, cx, y, w, lx, ly) {
  const row = j => Math.round(w * Math.sqrt(1 - Math.pow((7 - j) / 8, 2)));
  for (let j = 0; j < 8; j++) p.r(CS_OUT, cx - row(j) - 1, y + j - 1, row(j) * 2 + 2, 3);
  for (let j = 0; j < 8; j++) { const hw = row(j); p.r('#e8541a', cx - hw, y + j, hw * 2, 1); p.r('#f4f4f0', cx - hw / 3, y + j, hw * 2 / 3, 1) }
  g.strokeStyle = '#3a3f4c'; g.lineWidth = 1; g.beginPath(); for (const e of [-w, -w / 3, w / 3, w]) { g.moveTo((cx + e) * 2, (y + 8) * 2); g.lineTo(lx * 2, ly * 2) } g.stroke();
}
/* the launch field by day: sky, hills, a few roofs, grass, drifting clouds */
function filmField(p, t) {
  csSky(p, [70, 130, 200], [196, 224, 232], 135);
  for (const [x0, y, w, v] of [[20, 20, 28, 4], [130, 34, 34, 2.5], [200, 14, 22, 3.2]]) { const x = (x0 + t / 1000 * v) % 270 - 30; p.r('#fff', x, y, w, 6); p.r('#fff', x + 6, y - 4, w - 14, 5) }
  for (let x = 0; x < 240; x++) { const h = 80 + Math.sin(x / 17) * 5 + Math.sin(x / 7) * 2; p.r('#5f9a4a', x, h, 1, 135 - h) }
  p.r('#4d8a3c', 0, 100, 240, 35);
  for (const [x, c] of [[12, '#c4543c'], [30, '#8a6a3c'], [194, '#c4543c'], [214, '#3f78a8']]) { p.r('#e7d2a4', x, 93, 12, 8); p.r(c, x - 1, 90, 14, 4); p.r(c, x + 1, 88, 10, 3); p.r('#6b4a2a', x + 5, 96, 3, 5) }
}
const filmCrowd = (p, t, list, jump) => list.forEach(([x, y, c], j) => { const up = jump && ((t / 170 + j * 3) % 4) < 2; csPerson(p, x, y - (up ? 2 : 0), c, jump ? up : ((Math.floor(t / 420) + j) % 2 === 0)) });
const FILM_FOLK = [[40, 126, '#c4543c'], [54, 129, '#3f78a8'], [70, 125, '#e0a458'], [166, 128, '#8a6aa8'], [182, 126, '#6a9a3c'], [196, 129, '#c4543c'], [210, 126, '#3f78a8']];
const FILMS = {
  rocket: {
    name: 'Sounding rocket', sub: 'The first readings of the upper air', shots: [
      /* 1: on the rail: the fuse burns, then off it goes */
      { len: 2700, draw(g, p, t, u) { filmField(p, t); p.r('#9a968c', 96, 108, 52, 6); p.r('#6a7480', 112, 58, 2, 50); p.r('#6a7480', 109, 106, 12, 3);
        const lit = u > 0.55, k = csClamp((u - 0.62) / 0.38, 0, 1), y = 87 - k * k * 80;
        if (u < 0.55) { const fx = 96 + (u / 0.55) * 24; p.r('#6b4a2a', fx, 112, 122 - fx, 1); p.r((t / 60 | 0) % 2 ? '#fff0a0' : '#f6a21c', fx - 1, 111, 3, 3) }
        if (lit) for (let j = 0; j < 12; j++) { const sx = j % 2 ? 1 : -1, d = csClamp((u - 0.55) * 4, 0, 1) * (4 + (j >> 1) * 6); g.globalAlpha = 0.7 - (j >> 1) * 0.08; p.r('#eceae2', 120 + sx * d, 106 - (j % 3) * 3, 8, 5) } g.globalAlpha = 1;
        for (let j = 0; j < 10 && k > 0; j++) { g.globalAlpha = 0.65 - j * 0.06; p.r('#f4f4f0', 120 - j * 0.3, y + 30 + j * 7, 3 + j * 0.7, 6) } g.globalAlpha = 1;
        filmSmallRocket(p, 122, y, lit ? csClamp((u - 0.55) * 6, 0, 1) : 0, t); filmCrowd(p, t, FILM_FOLK, lit) } },
      /* 2: climbing: the clouds rush past and the sky turns dark */
      { len: 2300, draw(g, p, t, u) { csSky(p, [70 - u * 60, 130 - u * 118, 200 - u * 164], [196 - u * 150, 224 - u * 150, 232 - u * 110], 135);
        const rnd = csLcg(5); for (let j = 0; j < 40; j++) { const x = rnd() * 240, y = (rnd() * 135 + t * 0.02) % 135; g.globalAlpha = csClamp((u - 0.4) * 2, 0, 1); p.r('#fff', x, y, 1, 1) }
        for (let j = 0; j < 7; j++) { const x = (j * 71) % 220, y = (j * 47 + t * (0.09 + (j % 3) * 0.02)) % 200 - 30; g.globalAlpha = 0.85 * csClamp(1 - u * 1.3, 0, 1); p.r('#fff', x, y, 34, 7); p.r('#fff', x + 7, y - 4, 18, 5) }
        const x = 120 + Math.round(Math.sin(t / 130)), y = 40 - u * 8;
        for (let j = 0; j < 22; j++) { const d = (j * 5 + t * 0.06) % 100; g.globalAlpha = 0.7 * (1 - d / 100); p.r('#f4f4f0', x - 1 - d * 0.08 + Math.sin(j) * d * 0.03, y + 28 + d, 3 + d * 0.12, 5) } g.globalAlpha = 1;
        filmSmallRocket(p, x, y, 1, t);
        g.globalAlpha = 0.45; p.r('#05101c', 8, 8, 56, 14); g.globalAlpha = 1; g.fillStyle = '#7fe8c4'; g.font = 'bold 12px monospace'; g.fillText('ALT ' + Math.round(2 + u * 88) + ' km', 24, 35) } },
      /* 3: at the top: the round world below, the nose comes off and the instruments open their parachute */
      { len: 2600, draw(g, p, t, u) { csSky(p, [6, 10, 26], [20, 40, 84], 135); csDrawStars(p, csStars(p, 80, 90, csLcg(9)), 0, 90);
        for (let x = 0; x < 240; x++) { const h = 100 + Math.pow((x - 120) / 120, 2) * 18 + u * 4; p.r('#2f6bb0', x, h, 1, 135 - h); p.r('#8fd0ff', x, h, 1, 2) }
        for (const [x, y, w, h] of [[36, 116, 32, 6], [50, 123, 40, 8], [150, 112, 44, 6], [170, 119, 28, 9]]) p.r('#3f8a4a', x - u * 6, y + u * 4, w, h);
        const open = csClamp((u - 0.3) / 0.25, 0, 1), rx = 92 - u * 22, ry = 40 + u * 30;
        filmSmallRocket(p, rx, ry, 0, t);
        const sway = Math.sin(t / 420) * 4 * open, cx = 134 + sway, cy = 34 + u * 14;
        if (open > 0) filmChute(g, p, cx, cy, Math.round(6 + open * 16), 134 + sway, cy + 28);
        const by = cy + (open > 0 ? 28 : 20 - u * 30); p.r(CS_OUT, 130, by - 1, 10, 9); p.r('#e8c86a', 131, by, 8, 7); p.r('#7fc4e8', 133, by + 2, 3, 2); p.r((t / 260 | 0) % 2 ? '#ff6a5a' : '#7a2a24', 134, by - 3, 2, 2) } },
      /* 4: back home: it floats down and everyone runs to it */
      { len: 2400, draw(g, p, t, u) { filmField(p, t); const d = csEase(u / 0.7), cx = 116 + Math.sin(t / 420) * 4 * (1 - d), cy = -20 + d * 100;
        const fold = csClamp((u - 0.7) / 0.15, 0, 1); filmChute(g, p, cx + fold * 14, cy + fold * 24, Math.round(18 - fold * 6), cx, cy + 28);
        p.r(CS_OUT, cx - 5, cy + 27, 10, 9); p.r('#e8c86a', cx - 4, cy + 28, 8, 7); p.r('#7fc4e8', cx - 2, cy + 30, 3, 2);
        const run = csEase((u - 0.45) / 0.4); filmCrowd(p, t, FILM_FOLK.map(([x, y, c], j) => [x + ((j < 3 ? 70 + j * 9 : 134 + (j - 3) * 9) - x) * run, y, c]), u > 0.68) } }
    ]
  }
};
const filmLen = id => FILMS[id].shots.reduce((a, s) => a + s.len, 0);
/* the film at T ms onto g (480x270): shots cross-fade, the name comes up over the last one */
function filmRender(g, id, T) {
  const F = FILMS[id], total = filmLen(id); let i = 0, start = 0; while (i < F.shots.length - 1 && T >= start + F.shots[i].len) start += F.shots[i++].len;
  if (!CS.tmpA) { CS.tmpA = csCanvas(); CS.tmpB = csCanvas() }
  const t = T - start, one = (cv, s, st) => { const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.globalAlpha = 1; s.draw(c, csPainter(c), st, csClamp(st / s.len, 0, 1)); c.globalAlpha = 1 };
  g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, CS_W, CS_H);
  if (i > 0 && t < FILM_FADE) { const P = F.shots[i - 1]; one(CS.tmpB, P, P.len + t); g.drawImage(CS.tmpB, 0, 0); one(CS.tmpA, F.shots[i], t); g.globalAlpha = t / FILM_FADE; g.drawImage(CS.tmpA, 0, 0); g.globalAlpha = 1 }
  else { one(CS.tmpA, F.shots[i], t); g.drawImage(CS.tmpA, 0, 0) }
  const a = csClamp((T - (total - 2400)) / 600, 0, 1);
  if (a > 0) { g.globalAlpha = 0.6 * a; g.fillStyle = '#05101c'; g.fillRect(16, 14, 300, 44); g.globalAlpha = a; g.fillStyle = '#7fe8c4'; g.fillRect(16, 14, 3, 44); g.font = 'bold 15px monospace'; g.fillText(i18n(F.name).toUpperCase(), 28, 32); g.fillStyle = '#c8d6ee'; g.font = '11px monospace'; g.fillText(i18n(F.sub), 28, 49); g.globalAlpha = 1 }
  const black = Math.max(csClamp(1 - T / 500, 0, 1), csClamp((T - (total - 700)) / 700, 0, 1));
  if (black > 0) { g.globalAlpha = black; g.fillStyle = '#000'; g.fillRect(0, 0, CS_W, CS_H); g.globalAlpha = 1 }
}
