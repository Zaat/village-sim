/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   landgen2.js: the second land generator (v0.56, #248). FROZEN once shipped.

   Saves and seeds never store the terrain: a world is rebuilt from its seed on
   every load. So once a release has shipped this file, no line here that can
   move a tile may change. A better generator is a new file and a new number
   (settings.genV, LAND_MAX in world.js) beside this one.

   For the same reason everything the shape depends on lives in here, copies
   included (noise, heap, regions, camp chooser, neighbours), and sin, cos,
   atan2 and pow are our own: browsers may differ in the last digit of theirs.
   Only plain integer helpers are shared (mulberry32, hash2, shuffled).

   One height field does all the work: coast, uplift, erosion by water; rivers,
   foothills, rock and snow are then read from the same heights. Each step has
   its own random stream, so the steps do not disturb each other.
   Design and results: docs/DESIGN.md, and tests/land.js guards the result.
   ========================================================================== */
const landGen2 = (() => {
  /* ----- maths that gives the same bits in every browser: only + - * / and sqrt, which the language fixes exactly ----- */
  const PI2 = Math.PI / 2,
    LN2 = 0.6931471805599453,
    hyp = (a, b) => Math.sqrt(a * a + b * b);
  const sinT = r => {
    const q = r * r;
    return r * (1 - (q / 6) * (1 - (q / 20) * (1 - (q / 42) * (1 - (q / 72) * (1 - (q / 110) * (1 - (q / 156) * (1 - q / 210)))))));
  };
  const cosT = r => {
    const q = r * r;
    return 1 - (q / 2) * (1 - (q / 12) * (1 - (q / 30) * (1 - (q / 56) * (1 - (q / 90) * (1 - (q / 132) * (1 - (q / 182) * (1 - q / 240)))))));
  };
  const turn = (x, k) => {
    const n = Math.floor(x / PI2 + 0.5),
      r = x - n * PI2;
    switch ((n + k) & 3) {
      case 0:
        return sinT(r);
      case 1:
        return cosT(r);
      case 2:
        return -sinT(r);
      default:
        return -cosT(r);
    }
  };
  const sin = x => turn(x, 0),
    cos = x => turn(x, 1);
  const atan1 = t => {
    if (t > 0.42) return Math.PI / 4 + atan1((t - 1) / (t + 1));
    const q = t * t;
    let s = 0;
    for (let n = 45; n > 0; n -= 2) s = 1 / n - q * s;
    return t * s;
  }; // 0 <= t <= 1
  const atan2 = (y, x) => {
    const a = Math.abs(x),
      b = Math.abs(y);
    if (!a && !b) return 0;
    let r = b <= a ? atan1(b / a) : PI2 - atan1(a / b);
    if (x < 0) r = Math.PI - r;
    return y < 0 ? -r : r;
  };
  const ln = x => {
    let k = 0;
    while (x > 1.5) {
      x /= 2;
      k++;
    }
    while (x < 0.75) {
      x *= 2;
      k--;
    }
    const t = (x - 1) / (x + 1),
      q = t * t;
    let s = 0;
    for (let n = 31; n > 0; n -= 2) s = 1 / n + q * s;
    return 2 * t * s + k * LN2;
  };
  const exp = x => {
    let k = Math.floor(x / LN2 + 0.5);
    const r = x - k * LN2;
    let s = 1;
    for (let n = 18; n > 0; n--) s = 1 + (r * s) / n;
    while (k > 0) {
      s *= 2;
      k--;
    }
    while (k < 0) {
      s /= 2;
      k++;
    }
    return s;
  };
  const pow = (a, b) => (a <= 0 ? 0 : exp(b * ln(a)));
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ----- a heap: the order of equal keys decides river courses, so it is part of the land ----- */
  class Heap {
    constructor() {
      this.k = [];
      this.v = [];
    }
    push(key, val) {
      const k = this.k,
        v = this.v;
      let i = k.length;
      k.push(key);
      v.push(val);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (k[p] <= key) break;
        k[i] = k[p];
        v[i] = v[p];
        i = p;
      }
      k[i] = key;
      v[i] = val;
    }
    pop() {
      const k = this.k,
        v = this.v,
        rv = v[0],
        lk = k.pop(),
        lv = v.pop(),
        n = k.length;
      if (n > 0) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && k[c + 1] < k[c]) c++;
          if (k[c] >= lk) break;
          k[i] = k[c];
          v[i] = v[c];
          i = c;
        }
        k[i] = lk;
        v[i] = lv;
      }
      return rv;
    }
    get size() {
      return this.k.length;
    }
  }
  /* gradient noise in octaves: (x, y, scale, octaves, gain) -> about -1 to 1 */
  function gnoise(rng) {
    const G = 256,
      p = new Uint8Array(512),
      gx = new Float64Array(G),
      gy = new Float64Array(G);
    for (let i = 0; i < G; i++) {
      p[i] = i;
      const a = rng() * 6.283185;
      gx[i] = cos(a);
      gy[i] = sin(a);
    }
    for (let i = 255; i > 0; i--) {
      const j = (rng() * (i + 1)) | 0,
        t = p[i];
      p[i] = p[j];
      p[j] = t;
    }
    for (let i = 0; i < 256; i++) p[i + 256] = p[i];
    const n = (x, y) => {
      const X = Math.floor(x),
        Y = Math.floor(y),
        u = x - X,
        v = y - Y,
        a = X & 255,
        b = Y & 255,
        a1 = (a + 1) & 255,
        b1 = (b + 1) & 255,
        g0 = p[p[a] + b],
        g1 = p[p[a1] + b],
        g2 = p[p[a] + b1],
        g3 = p[p[a1] + b1],
        s = u * u * u * (u * (u * 6 - 15) + 10),
        t = v * v * v * (v * (v * 6 - 15) + 10),
        l = gx[g0] * u + gy[g0] * v,
        r = gx[g1] * (u - 1) + gy[g1] * v,
        q = gx[g2] * u + gy[g2] * (v - 1),
        w = gx[g3] * (u - 1) + gy[g3] * (v - 1);
      return 1.5 * ((l + (r - l) * s) * (1 - t) + (q + (w - q) * s) * t);
    };
    return (x, y, sc, oct = 4, gain = 0.5) => {
      let a = 1,
        f = 1 / sc,
        s = 0,
        m = 0;
      for (let o = 0; o < oct; o++) {
        s += a * n(x * f + o * 17.3, y * f + o * 9.1);
        m += a;
        a *= gain;
        f *= 2.03;
      }
      return s / m;
    };
  }

  /* smooth value noise on a fixed lattice (for the outer islands) */
  const valueNoise = (rng, bw, bh, scale) => {
    const gw = Math.ceil(bw / scale) + 2,
      gh = Math.ceil(bh / scale) + 2,
      g = new Float32Array(gw * gh);
    for (let i = 0; i < g.length; i++) g[i] = rng();
    return (x, y) => {
      const fx = x / scale,
        fy = y / scale,
        ix = Math.floor(fx),
        iy = Math.floor(fy);
      let tx = fx - ix,
        ty = fy - iy;
      tx = tx * tx * (3 - 2 * tx);
      ty = ty * ty * (3 - 2 * ty);
      const a = g[iy * gw + ix],
        b = g[iy * gw + ix + 1],
        c = g[(iy + 1) * gw + ix],
        d = g[(iy + 1) * gw + ix + 1];
      return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    };
  };
  const isGround = t => t === TERR.GRASS || t === TERR.SAND || t === TERR.ROCK || t === TERR.FORD;
  /* walkable ground in connected pieces, numbered from the top left; sizes[0] is unused */
  const SIDE4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1]
  ];
  function regions(w) {
    const { W, H } = CFG,
      N = W * H,
      label = new Int32Array(N),
      q = new Int32Array(N),
      sizes = [0];
    let next = 1;
    const ok = i => isGround(w.terr[i]);
    for (let s = 0; s < N; s++) {
      if (label[s] || !ok(s)) continue;
      let h = 0,
        t = 0;
      q[t++] = s;
      label[s] = next;
      while (h < t) {
        const u = q[h++],
          x = u % W,
          y = (u / W) | 0;
        for (const [dx, dy] of SIDE4) {
          const nx = x + dx,
            ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          const v = ny * W + nx;
          if (!label[v] && ok(v)) {
            label[v] = next;
            q[t++] = v;
          }
        }
      }
      sizes[next] = t;
      next++;
    }
    return { label, sizes };
  }
  /* how much of the land is rock and snow, lowest and highest, by map type */
  const ROCK_SHARE = { island: [0.06, 0.24], archipelago: [0.05, 0.18], continent: [0.12, 0.32], peninsula: [0.1, 0.28], lakeland: [0.12, 0.3], river: [0.1, 0.28] };

  /* ----- the shape of the land. false: a poor start, draw it again (each try is milder, the fourth is always kept) ----- */
  function shapeLand(w, tryNo) {
    const { W, H } = CFG,
      N = W * H,
      full = w.full,
      A = w.arch,
      T = TERR,
      sub = k => mulberry32(hash2(w.seed, k + 5000 * tryNo)),
      clamp = (v, a, b) => (v < a ? a : v > b ? b : v),
      sm = (a, b, x) => {
        const t = clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
      };
    /* the world's character: a few dials per seed, on their own stream. 0 = the middle; later tries turn them down, the last try uses none */
    const str = [1, 0.8, 0.5, 0][tryNo],
      rd = sub(320),
      dial = () => (rd() * 2 - 1) * str;
    const K = { grain: dial(), warp: dial(), wood: dial(), woodSize: dial(), hills: dial(), wet: dial(), spread: dial(), len: dial(), sea: dial(), great: rd(), style: str ? (rd() * 4) | 0 : 0 };
    const great = A === 'river' || (A === 'continent' && K.great < 0.5) || (A === 'peninsula' && K.great < 0.2);
    if (K.style === 1 && sub(322)() >= 0.14) K.style = 2;
    /* island size: each seed draws how much room its land gets; bigger maps allow bigger islands */
    const zu = sub(321)(),
      zmax = Math.min((W - 68) / 160, (H - 46) / 112),
      Z = !full ? 0.86 + pow(zu, 0.65) * (zmax + 0.1 - 0.86) : 1,
      RW = full ? W : Math.round(80 * Z) * 2,
      RH = full ? H : Math.round(56 * Z) * 2;
    if (!full) {
      w.ox = (W - RW) >> 1;
      w.oy = (H - RH) >> 1;
    }
    const OX = full ? 0 : w.ox,
      OY = full ? 0 : w.oy,
      X1 = OX + RW,
      Y1 = OY + RH,
      inb = (x, y) => x >= OX && y >= OY && x < X1 && y < Y1;
    const D4 = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ],
      D8 = D4.concat([
        [1, 1],
        [1, -1],
        [-1, 1],
        [-1, -1]
      ]),
      each = f => {
        for (let y = OY; y < Y1; y++) for (let x = OX; x < X1; x++) f(y * W + x, x, y);
      };
    const comps = pred => {
      const lab = new Int32Array(N),
        list = [null],
        st = [];
      each((s, x0, y0) => {
        if (lab[s] || !pred(s)) return;
        const c = { n: 0, edge: false, i: s },
          id = list.length;
        list.push(c);
        lab[s] = id;
        st.push(s);
        while (st.length) {
          const u = st.pop(),
            x = u % W,
            y = (u / W) | 0;
          c.n++;
          if (x === OX || y === OY || x === X1 - 1 || y === Y1 - 1) c.edge = true;
          for (const [dx, dy] of D4) {
            const nx = x + dx,
              ny = y + dy,
              v = ny * W + nx;
            if (inb(nx, ny) && !lab[v] && pred(v)) {
              lab[v] = id;
              st.push(v);
            }
          }
        }
      });
      return { lab, list };
    };
    const B = new Float32Array(N),
      land = new Uint8Array(N);
    let C,
      best = -1,
      att = 0,
      keep = null,
      sides;
    /* 1. The coast: warped noise plus the shape of the map type; sea level is set by ranking, so the drawn share of water is met exactly. Up to ten tries, the best is kept. */
    for (; att < 10; att++) {
      const r = sub(301 + 1000 * att),
        g = gnoise(r),
        g2 = gnoise(r),
        coast = [0, 0, 0, 0],
        bw = [0, 1, 2, 3].map(() => 14 + r() * 26),
        dir = (r() * 4) | 0,
        inlets = [],
        isl = [];
      let water;
      if (A === 'continent') {
        const o = shuffled([0, 1, 2, 3], r),
          k = 1 + ((r() * 2.4) | 0);
        for (let i = 0; i < k; i++) coast[o[i]] = 1;
        water = 0.17 + r() * 0.13;
      } else if (A === 'river') {
        coast[dir] = 1;
        water = 0.07 + r() * 0.07;
      } else if (A === 'peninsula') {
        for (let i = 0; i < 4; i++) coast[i] = i === dir ? 0 : 1;
        water = 0;
      } else if (A === 'lakeland') water = 0.17 + r() * 0.07;
      else water = A === 'island' ? 0.41 + r() * 0.18 : 0.47 + r() * 0.12;
      if (A === 'continent' || A === 'peninsula' || (A === 'island' && r() < 0.6)) {
        const k = A === 'island' ? 1 : 1 + ((r() * 3) | 0),
          cs = [0, 1, 2, 3].filter(s => !full || coast[s]);
        for (let q = 0; q < k; q++) {
          const s = cs[(r() * cs.length) | 0],
            t = 0.18 + 0.64 * r(),
            L = full ? 45 + r() * 45 : 32 + r() * 22,
            lean = (r() - 0.5) * 1.1;
          inlets.push({ x: s === 0 ? OX : s === 1 ? X1 : OX + RW * t, y: s === 2 ? OY : s === 3 ? Y1 : OY + RH * t, a: [0, Math.PI, Math.PI / 2, -Math.PI / 2][s] + lean, L, w: 5 + r() * 6 });
        }
      }
      if (A === 'archipelago') {
        const fl = r() < 0.5 ? -1 : 1,
          fv = r() < 0.5 ? -1 : 1;
        isl.push({ x: 80 - fl * (23 + r() * 5), y: 56 + (r() - 0.5) * 16, rx: 39 + r() * 5, ry: 30 + r() * 6 });
        isl.push({ x: 80 + fl * (39 + r() * 4), y: 56 + fv * (9 + r() * 9), rx: 29 + r() * 5, ry: 24 + r() * 5 });
        for (let k = 0, n = 2 + ((r() * 3) | 0); k < n; k++)
          for (let q = 0; q < 80; q++) {
            const rx = 12 + r() * 6,
              ry = rx * (0.75 + r() * 0.3),
              x = rx + 6 + r() * (148 - 2 * rx),
              y = ry + 6 + r() * (100 - 2 * ry);
            if (isl.some(o => hyp((o.x - x) / (o.rx + rx), (o.y - y) / (o.ry + ry)) < 0.86)) continue;
            isl.push({ x, y, rx, ry });
            break;
          }
        {
          const hb = sub(325)(),
            k = hb < 0.4 ? 1.13 + (0.14 * hb) / 0.4 : 1;
          isl[0].rx *= k;
          isl[0].ry *= k;
          isl[0].x += (80 - isl[0].x) * (k - 1) * 1.3;
        }
        if (Z !== 1)
          for (const o of isl) {
            o.x *= Z;
            o.y *= Z;
            o.rx *= Z;
            o.ry *= Z;
          }
      }
      const q3 = sub(323),
        q0 = q3(),
        one = q0 < 0.3 ? { x: W * (0.28 + 0.44 * q3()), y: H * (0.3 + 0.4 * q3()), rx: 32 + 20 * q3(), ry: 24 + 13 * q3() } : null;
      const pt = 0.5 + (r() - 0.5) * 0.3,
        pl = 0.72 + r() * 0.2,
        neck = 0.4 + r() * 0.1,
        pw = 0.11 + r() * 0.07,
        pb = (r() - 0.5) * 0.5,
        ph = r() * 6.28;
      if (A !== 'peninsula') water *= 1 + K.sea * (full ? 0.5 : 0.12);
      const WA = 26 * pow(1.7, K.warp),
        GS = (full ? 78 : 52) * pow(full ? 1.55 : 1.3, K.grain);
      each((i, x0, y0) => {
        const wx = g2(x0, y0, 44, 4) * WA,
          wy = g2(x0 + 500, y0, 44, 4) * WA,
          x = x0 + wx,
          y = y0 + wy;
        let b = g(x, y, GS, 6, 0.52) * 1.15;
        const dl = [x - OX, X1 - 1 - x, y - OY, Y1 - 1 - y],
          d0 = Math.min(x0 - OX, X1 - 1 - x0, y0 - OY, Y1 - 1 - y0);
        if (full)
          for (let s = 0; s < 4; s++)
            if (coast[s] && A !== 'peninsula') {
              const bb = Math.max(9, bw[s] * (1 + 1.7 * g2(x0 + 77, y0 + 900, 38, 4)));
              b -= 1.1 * sm(0, bb, bb - dl[s]);
            }
        if (A === 'peninsula') {
          const u = [x / W, 1 - x / W, y / H, 1 - y / H][dir],
            v = dir < 2 ? y / H : x / W,
            c = pt + pb * (u - neck) + 0.05 * sin(u * 9 + ph),
            hw = pw * (0.5 + 0.9 * sm(neck, neck + 0.2, u)) * (dir < 2 ? 1 : 0.8),
            pen = (1 - Math.abs(v - c) / hw) * (1 - sm(pl, pl + 0.12, u)) + (u > pl + 0.1 ? -1 : 0),
            main = (neck - u) * 7;
          b = b * 0.75 + clamp(Math.max(main, Math.min(pen, 0.9)), -1, 0.7) + 0.05;
          const e0 = [x0, W - 1 - x0, y0, H - 1 - y0];
          for (let s = 0; s < 4; s++)
            if (coast[s]) {
              const m = Math.max(5, 15 + 48 * g2(x0 + 77, y0 + 900, 36, 4));
              b -= 1.2 * sm(0, m, m - e0[s]);
            }
        }
        if (A === 'island') {
          const e = hyp((x - OX - RW / 2) / (RW / 2), (y - OY - RH / 2) / (RH / 2));
          b = b * 1.45 - 1.4 * e * e;
        }
        if (A === 'archipelago') {
          let d1 = 9,
            d2 = 9;
          for (const o of isl) {
            const d = hyp((x0 + wx * 0.75 - OX - o.x) / o.rx, (y0 + wy * 0.75 - OY - o.y) / o.ry);
            if (d < d1) {
              d2 = d1;
              d1 = d;
            } else if (d < d2) d2 = d;
          }
          b = b * 0.55 + 0.75 * (1 - d1) - 0.7 * (1 - sm(0.05, 0.42 + 0.5 * g2(x0 + 40, y0 + 300, 24, 2), d2 - d1));
        }
        if (!full) {
          b -= 0.75 * sm(0, 1, 1 - d0 / (20 + 34 * g2(x0, y0 + 900, 26, 3)));
          b -= 1.6 * sm(0, 1, 1 - d0 / (4 + 4 * (0.5 + g2(x0, y0 + 900, 11, 2))));
        }
        if (A === 'lakeland' && one) {
          const e = hyp((x + wx * 0.5 - one.x) / one.rx, (y + wy * 0.5 - one.y) / one.ry) * (1 + 0.5 * g2(x0 + 300, y0 + 300, 30, 3));
          b -= 0.9 * (1 - sm(0.45, 1.25, e));
        }
        if (A === 'lakeland') {
          const m = Math.max(8, 24 + 60 * g2(x0 + 77, y0 + 900, 40, 4));
          b += 0.7 * sm(0, m, m - d0);
        }
        for (const f of inlets) {
          const X = x0 + wx * 0.8 - f.x,
            Y = y0 + wy * 0.8 - f.y,
            a = X * cos(f.a) + Y * sin(f.a),
            c = Math.abs(-X * sin(f.a) + Y * cos(f.a));
          if (a > -20 && a < f.L) {
            const ww = f.w * (1 - (0.75 * Math.max(0, a)) / f.L);
            b -= 0.9 * sm(0, 1, 1.35 - c / ww);
          }
        }
        B[i] = b;
      });
      let cut = 0;
      if (A !== 'peninsula') {
        const v = [];
        each(i => v.push(B[i]));
        v.sort((a, b) => a - b);
        cut = v[Math.floor(v.length * water)];
      }
      each(i => {
        B[i] = 0.34 + (B[i] - cut) * 0.42;
        land[i] = B[i] >= 0.34 ? 1 : 0;
      });
      let c = comps(i => !land[i]);
      each(i => {
        if (!land[i] && c.list[c.lab[i]].n < 30 && !c.list[c.lab[i]].edge) {
          land[i] = 1;
          B[i] = 0.35;
        }
      });
      c = comps(i => land[i]);
      each(i => {
        if (land[i] && c.list[c.lab[i]].n < 14) {
          land[i] = 0;
          B[i] = 0.31;
        }
      });
      if (A === 'river' || A === 'lakeland') {
        const wa = comps(i => !land[i]),
          ls = sub(323)(),
          keepW = new Set(),
          sea = new Set();
        if (A === 'river')
          each((i, x, y) => {
            if (!land[i] && ((x === OX && coast[0]) || (x === X1 - 1 && coast[1]) || (y === OY && coast[2]) || (y === Y1 - 1 && coast[3]))) sea.add(wa.lab[i]);
          });
        const byN = wa.list
            .map((o, k) => [o ? o.n : 0, k])
            .slice(1)
            .filter(o => !sea.has(o[1]))
            .sort((a, b) => b[0] - a[0]),
          nk = A === 'river' ? 1 : ls < 0.3 ? 1 : ls < 0.65 ? 3 : 99;
        if (A === 'river')
          byN
            .filter(o => o[0] < 420)
            .slice(0, 2)
            .forEach(o => keepW.add(o[1]));
        else {
          let ar = 0;
          byN.forEach((o, k) => {
            if (k < nk || ar < 0.09 * N || (o[0] < 160 && k < nk + 3)) {
              keepW.add(o[1]);
              ar += o[0];
            }
          });
        }
        each(i => {
          const l = wa.lab[i];
          if (l && !sea.has(l) && !keepW.has(l)) {
            land[i] = 1;
            B[i] = 0.42;
          }
        });
      }
      C = comps(i => land[i]);
      const s = C.list
          .slice(1)
          .map(o => o.n)
          .sort((a, b) => b - a),
        tot = s.reduce((a, b) => a + b, 0);
      let sc = s[0] / tot;
      const Z2 = Z * Z;
      if (A === 'archipelago') sc = Math.min(1, s[0] / (3200 * Z2)) * Math.min(1, (7600 * Z2) / s[0]) * Math.min(1, (s[1] || 0) / (1900 * Z2)) * Math.min(1, s.filter(n => n >= 250).length / 4);
      else if (A === 'island') sc *= Math.min(1, s[0] / (7000 * Z2));
      if (sc > best) {
        best = sc;
        keep = [B.slice(), land.slice(), coast, dir];
      }
      if (sc > (A === 'archipelago' ? 0.97 : 0.86)) break;
    }
    B.set(keep[0]);
    land.set(keep[1]);
    w.coastSides = sides = keep[2];
    const dir = keep[3];
    C = comps(i => land[i]);
    let bigL = 1;
    C.list.forEach((o, k) => {
      if (k && o.n > C.list[bigL].n) bigL = k;
    });
    /* 2. Distance to water, and the valley the village will start in (chosen before the mountains, which then leave it room). */
    const ds = new Int16Array(N).fill(-1),
      q = new Int32Array(N);
    let h0 = 0,
      t0 = 0;
    each(i => {
      if (!land[i]) {
        ds[i] = 0;
        q[t0++] = i;
      }
    });
    while (h0 < t0) {
      const u = q[h0++],
        x = u % W,
        y = (u / W) | 0;
      for (const [dx, dy] of D4) {
        const v = (y + dy) * W + x + dx;
        if (inb(x + dx, y + dy) && ds[v] < 0) {
          ds[v] = ds[u] + 1;
          q[t0++] = v;
        }
      }
    }
    each(i => {
      if (ds[i] < 0) ds[i] = 60;
    });
    let fx = W / 2,
      fy = H / 2;
    if (A === 'peninsula') {
      fx = [0.68, 0.32, 0.5, 0.5][dir] * W;
      fy = [0.5, 0.5, 0.66, 0.34][dir] * H;
    }
    if (!full) {
      let n = 0;
      fx = fy = 0;
      each((i, x, y) => {
        if (C.lab[i] === bigL) {
          fx += x;
          fy += y;
          n++;
        }
      });
      fx /= n;
      fy /= n;
    }
    let hv = [W >> 1, H >> 1],
      hs = -1e9;
    each((i, x, y) => {
      if (x < OX + 14 || y < OY + 14 || x >= X1 - 14 || y >= Y1 - 14 || C.lab[i] !== bigL || (x + y) & 1) return;
      const s = -Math.abs(Math.min(ds[i], 40) - 13) * 3 - hyp(x - fx, y - fy) * 0.8;
      if (s > hs) {
        hs = s;
        hv = [x, y];
      }
    });
    /* 3. Uplift: bent mountain ranges with ridges; the first stands 29 to 38 tiles from the valley. */
    const r3 = sub(303),
      g = gnoise(r3),
      gb = gnoise(r3),
      nl = C.list.slice(1).reduce((a, o) => a + o.n, 0),
      nR = Math.max(1, Math.round((0.9 + r3() * 1.3) * Math.sqrt(nl / 9000))),
      lines = [],
      sty = K.style,
      nR2 = sty === 1 ? Math.max(1, nR >> 1) : sty === 2 ? nR * 2 : nR,
      main = r3() * Math.PI,
      U = new Float64Array(N);
    const line = (x, y, a0, len, wd, hg) => {
      const bend = (r3() - 0.5) * 1.8,
        p = [];
      for (let s = -8; s <= 8; s++) {
        const a = a0 + (bend * s) / 8;
        p.push([x + (cos(a) * len * s) / 16, y + (sin(a) * len * s) / 16]);
      }
      const xs = p.map(q => q[0]),
        ys = p.map(q => q[1]);
      lines.push({
        p,
        wd,
        hg,
        pass: len > 55 ? [0.36 + (0.28 * hash2(w.seed, 900 + lines.length)) / 4294967296, 7 / len] : null,
        x0: Math.min(...xs) - wd,
        x1: Math.max(...xs) + wd,
        y0: Math.min(...ys) - wd,
        y1: Math.max(...ys) + wd
      });
    };
    for (let r = 0; r < nR2; r++)
      for (let k = 0; k < 80; k++) {
        const na = r3() * 6.283,
          nd = 29 + r3() * 9,
          x = r ? OX + r3() * RW : hv[0] + cos(na) * nd,
          y = r ? OY + r3() * RH : hv[1] + sin(na) * nd;
        if (!inb(x | 0, y | 0)) continue;
        const i = (y | 0) * W + (x | 0);
        if (!land[i] || (C.lab[i] !== bigL && r3() < 0.6) || (ds[i] < 7 && k < 60) || (r && hyp(x - hv[0], y - hv[1]) < 32)) continue;
        line(
          x,
          y,
          r ? main + (r3() - 0.5) * (sty === 3 ? 0.25 : sty === 2 ? 3 : 0.9) : na + Math.PI / 2 + (r3() - 0.5) * 0.6,
          (full ? 45 + r3() * 70 : 26 + r3() * 34) * [1, 1.7, 0.45, 1.25][sty] * (1 + 0.25 * K.len),
          ((full ? 15 : 11) + r3() * 9) * [1, 1.1, 1.05, 0.75][sty],
          r ? 0.65 + r3() * 0.35 : 1
        );
        break;
      }
    if (A === 'archipelago')
      C.list.forEach((o, k) => {
        if (!k || k === bigL || o.n < 900) return;
        let bi = o.i;
        each(i => {
          if (C.lab[i] === k && ds[i] > ds[bi]) bi = i;
        });
        line(bi % W, (bi / W) | 0, r3() * 3.14, 16 + r3() * 16, 8 + r3() * 4, 0.8);
      });
    each((i, x, y) => {
      if (!land[i]) return;
      const X = x + g(x, y, 34, 5, 0.6) * 24,
        Y = y + g(x + 300, y, 34, 5, 0.6) * 24;
      let m = 0;
      for (const L of lines)
        if (X > L.x0 && X < L.x1 && Y > L.y0 && Y < L.y1)
          for (let s = 0; s < 16; s++) {
            const [ax, ay] = L.p[s],
              [bx, by] = L.p[s + 1],
              vx = bx - ax,
              vy = by - ay,
              u = clamp(((X - ax) * vx + (Y - ay) * vy) / (vx * vx + vy * vy + 1e-9), 0, 1),
              d = hyp(X - ax - vx * u, Y - ay - vy * u) / L.wd;
            if (d < 1) {
              const e = Math.min(s + u, 16 - s - u) / 16,
                v = L.hg * (0.45 + 0.55 * Math.min(1, e * 4)) * (1 - d * d) * (1 - d * d) * (L.pass ? 1 - 0.92 * (1 - sm(0.45, 1.5, Math.abs((s + u) / 16 - L.pass[0]) / L.pass[1])) : 1);
              if (v > m) m = v;
            }
          }
      const rid = 1.15 - Math.abs(g(x, y + 700, 19, 4, 0.6)) * 3.6,
        hill = Math.max(0, gb(x, y, 40, 3) + 0.12),
        dv = hyp(x - hv[0], y - hv[1]);
      U[i] =
        (0.035 + m * Math.max(0.12, 0.35 + 0.8 * rid) + 0.35 * (1 + 0.8 * K.hills) * hill) * sm(0, 9, ds[i]) * (0.06 + 0.94 * sm(13, 31, dv)) +
        0.004 +
        (dv < 13 ? 0.05 : 0) +
        (full ? 0.05 * sm(0, 16, 16 - Math.min(x, y, W - 1 - x, H - 1 - y)) : 0);
    });
    /* 4. Where water leaves the map, then rain and rivers carve one height field. */
    const wc = comps(i => !land[i]),
      out = new Uint8Array(N);
    let nout = 0;
    each(i => {
      if (!land[i] && wc.list[wc.lab[i]].edge) {
        out[i] = 1;
        nout++;
      }
    });
    const re = sub(304),
      edges = [];
    let inflow = -1;
    if (full) {
      const pick = s => {
        const t = 0.25 + 0.5 * re();
        return s < 2 ? ((H * t) | 0) * W + (s ? W - 1 : 0) : (s === 3 ? H - 1 : 0) * W + ((W * t) | 0);
      };
      if (A === 'river') inflow = pick(dir ^ 1);
      else if (great) {
        const f = [0, 1, 2, 3].filter(s => !sides[s]);
        if (f.length) inflow = pick(f[(re() * f.length) | 0]);
      }
      if (A !== 'river' && inflow < 0) {
        const free = [0, 1, 2, 3].filter(s => !sides[s]);
        for (let k = 0; k < (A === 'lakeland' ? 2 : 1); k++) if (free.length) edges.push(pick(free.splice((re() * free.length) | 0, 1)[0]));
      }
      for (const e of edges) {
        out[e] = 1;
        nout++;
      }
    }
    const hh = new Float64Array(N),
      Ar = new Float64Array(N),
      rcv = new Int32Array(N),
      ord = new Int32Array(N),
      F = new Float64Array(N),
      dn = new Uint8Array(N),
      gr = gnoise(sub(305));
    each((i, x, y) => {
      hh[i] = land[i] ? 0.35 + 0.3 * gr(x, y, 24, 5, 0.6) + 0.004 * Math.min(ds[i], 30) : 0.02;
    });
    let cnt = 0;
    const route = () => {
      dn.fill(0);
      cnt = 0;
      const hp = new Heap();
      each(i => {
        if (out[i]) {
          F[i] = 0;
          rcv[i] = -1;
          dn[i] = 1;
          hp.push(0, i);
        }
      });
      while (hp.size) {
        const u = hp.pop(),
          x = u % W,
          y = (u / W) | 0;
        dn[u] = 2;
        ord[cnt++] = u;
        if (!out[u]) {
          let bs = -1,
            b = rcv[u];
          for (let k = 0; k < 8; k++) {
            const nx = x + D8[k][0],
              ny = y + D8[k][1],
              v = ny * W + nx;
            if (!inb(nx, ny) || dn[v] !== 2 || v === u) continue;
            const s = (F[u] - F[v]) / (k < 4 ? 1 : 1.414);
            if (s > bs) {
              bs = s;
              b = v;
            }
          }
          rcv[u] = b;
        }
        for (let k = 0; k < 8; k++) {
          const nx = x + D8[k][0],
            ny = y + D8[k][1],
            v = ny * W + nx;
          if (!inb(nx, ny) || dn[v]) continue;
          dn[v] = 1;
          rcv[v] = u;
          F[v] = Math.max(hh[v], F[u] + 1e-5);
          hp.push(F[v], v);
        }
      }
      each(i => {
        Ar[i] = 1;
      });
      if (inflow >= 0) Ar[inflow] = 26000;
      for (let k = cnt - 1; k >= 0; k--) {
        const i = ord[k];
        if (rcv[i] >= 0) Ar[rcv[i]] += Ar[i];
      }
    };
    for (let it = 0; it < 15; it++) {
      if (it % 3 === 0) route();
      for (let k = 0; k < cnt; k++) {
        const i = ord[k],
          r = rcv[i];
        if (r < 0 || !land[i]) continue;
        const f = 0.085 * Math.sqrt(Ar[i]);
        hh[i] = (hh[i] + U[i] * 0.55 + f * Math.max(hh[r], 0)) / (1 + f);
      }
    }
    route();
    /* 5. Heights become rock, snow and foothills, by ranking to the drawn shares. */
    const S = new Float64Array(N);
    each((i, x, y) => {
      let s = 0,
        n = 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++)
          if (inb(x + dx, y + dy)) {
            const k = dx || dy ? 1 : 4;
            s += hh[(y + dy) * W + x + dx] * k;
            n += k;
          }
      S[i] = (s / n) * (1 + 0.5 * g(x, y + 1500, 8, 3, 0.6));
    });
    const rt = sub(306),
      [lo, hi] = ROCK_SHARE[A],
      mw = sub(322)() < 0.14,
      u0 = rt(),
      share = mw ? lo + (hi - lo) * (0.72 + 0.28 * u0) : lo * 0.7 + (hi - lo) * 0.42 * u0,
      pk = !mw ? 0.1 + rt() * 0.2 : 0.2 + rt() * 0.18,
      rk = [];
    each(i => {
      if (land[i]) rk.push(S[i]);
    });
    rk.sort((a, b) => b - a);
    const at = f => rk[Math.floor((rk.length - 1) * f)],
      cR = at(share),
      cP = at(share * pk),
      cF = at(Math.min(0.9, share * 1.8)),
      E = (w.E = new Float32Array(N)),
      M = (w.M = new Float32Array(N)),
      gm = gnoise(sub(307)),
      rs = sub(302);
    each((i, x, y) => {
      w.shade[i] = (rs() * 5) | 0;
      const b = B[i],
        s = S[i];
      if (!land[i]) {
        E[i] = b;
        w.terr[i] = b < 0.285 ? T.DEEP : T.SHALLOW;
      } else if (s >= cP) {
        E[i] = 0.85;
        w.terr[i] = T.PEAK;
      } else if (s >= cR) {
        E[i] = 0.7;
        w.terr[i] = T.ROCK;
      } else if (b < 0.372 && ds[i] <= 4 && gm(x, y + 400, 22, 2) > -0.12) {
        E[i] = 0.355;
        w.terr[i] = T.SAND;
      } else {
        E[i] = s >= cF ? 0.6 : 0.5;
        w.terr[i] = T.GRASS;
      }
    });
    for (const [kind, to, min] of [
      [T.PEAK, T.ROCK, 7],
      [T.ROCK, T.GRASS, 9]
    ]) {
      const c = comps(i => (kind === T.ROCK ? w.terr[i] === T.ROCK || w.terr[i] === T.PEAK : w.terr[i] === kind));
      each(i => {
        const l = c.lab[i];
        if (l && c.list[l].n < min) {
          w.terr[i] = to;
          if (to === T.GRASS) E[i] = 0.6;
        }
      });
    }
    {
      const c = comps(i => land[i] && w.terr[i] === T.GRASS);
      each(i => {
        const l = c.lab[i];
        if (l && c.list[l].n < 8) w.terr[i] = T.ROCK;
      });
    }
    /* 6. Rivers: every channel that drains enough land; width follows the water. Brooks are fords (walkable). At most one great river. */
    const stT = new Uint8Array(N),
      isR = new Uint8Array(N),
      gw = gnoise(sub(308)),
      min = (A === 'river' ? 420 : A === 'archipelago' ? 170 : full ? 480 : 300) * 0.68 * pow(1.6, -K.wet),
      seen = new Uint8Array(N),
      rv = [],
      heads = [],
      posOf = new Map(),
      mv = i => {
        if (posOf.has(i)) return posOf.get(i);
        const x = i % W,
          y = (i / W) | 0,
          k = Math.min(1, ds[i] / 5) * (1 - 0.6 * sm(cF, cR, S[i]));
        return [x + gw(x, y, 9, 2) * 4.4 * k, y + gw(x + 200, y, 9, 2) * 4.4 * k];
      };
    const donors = new Uint8Array(N);
    each(i => {
      if (land[i] && Ar[i] >= min && rcv[i] >= 0) donors[rcv[i]] = 1;
    });
    each(i => {
      if (land[i] && Ar[i] >= min && !donors[i]) heads.push(i);
    });
    heads.sort((a, b) => Ar[b] - Ar[a]);
    const len = i => {
      let n = 0;
      while (i >= 0 && (land[i] || !out[i])) {
        n++;
        i = rcv[i];
      }
      return n;
    };
    let stem = -1,
      stemP = null;
    if (full) {
      if (inflow >= 0 && land[inflow]) stem = inflow;
      else {
        const up = new Int32Array(N).fill(-1);
        let m = -1;
        each(i => {
          const q = rcv[i];
          if (q < 0) return;
          if (land[i] && (up[q] < 0 || Ar[i] > Ar[up[q]])) up[q] = i;
          if (!land[i] && Ar[i] > (up[q] < 0 ? 0 : Ar[up[q]])) up[q] = i;
          if (out[q] && (m < 0 || Ar[i] > Ar[m])) m = i;
        });
        if (m >= 0 && Ar[m] > 20000) {
          while (up[m] >= 0 && Ar[up[m]] > 5000) m = up[m];
          stem = m;
        }
      }
    }
    (stem >= 0 ? [[0, stem]] : [])
      .concat(
        heads
          .map(i => [len(i), i])
          .filter(o => o[1] !== stem)
          .sort((a, b) => b[0] - a[0])
      )
      .forEach(([n, i]) => {
        const p = [];
        let j = i;
        while (j >= 0 && !seen[j]) {
          seen[j] = 1;
          p.push(j);
          if (out[j]) break;
          j = rcv[j];
        }
        if (p.length < 12 && i !== stem) return;
        if (j >= 0) p.push(j);
        rv.push(p);
        if (i === stem) stemP = p;
      });
    let stemOn = false;
    const put = (x, y, c, ford) => {
      const i = y * W + x;
      if (!inb(x, y) || !land[i]) return;
      if (stemOn) stT[i] = 1;
      else if (stT[i] && c !== T.DEEP && !ford) return;
      else if (stT[i] && ford) return;
      if (ford) {
        if (isR[i] !== 2) {
          w.terr[i] = T.FORD;
          isR[i] = 1;
        }
      } else {
        if (c === T.DEEP || w.terr[i] !== T.DEEP) w.terr[i] = c;
        isR[i] = 2;
      }
    };
    const isBig = p => p.reduce((a, i) => a + (Ar[i] > 20000 ? 1 : 0), 0) > 30 && p === stemP;
    for (const p of rv) {
      if (!isBig(p)) continue;
      const q = p.map(mv),
        n = p.length;
      p.forEach((i, k) => {
        if (!land[i]) return;
        let sx = 0,
          sy = 0,
          c = 0;
        const h = Math.min(6, k, n - 1 - k);
        for (let e = -h; e <= h; e++) {
          sx += q[k + e][0];
          sy += q[k + e][1];
          c++;
        }
        sx /= c;
        sy /= c;
        const f = Math.min(1, k / 8, (n - 1 - k) / 8, ds[i] / 9) * (1 - sm(cF, cR, S[i])) * sm(13, 24, hyp(sx - hv[0], sy - hv[1])) * sm(3, 18, Math.min(sx, sy, W - 1 - sx, H - 1 - sy));
        const end = k < 6 || n - 1 - k < 6,
          cl = (v, M) => (end ? clamp(v, 0, M - 1) : clamp(v, 3, M - 4));
        posOf.set(i, [cl(sx + gw(sx, sy + 90, 17, 2) * 13 * f, W), cl(sy + gw(sx + 400, sy, 17, 2) * 13 * f, H)]);
      });
    }
    const fords = [];
    for (const p of rv) {
      let since = 6;
      const big = isBig(p);
      let used = false;
      for (let k = 0; k + 1 < p.length; k++) {
        const a = Ar[p[k]],
          [x0, y0] = mv(p[k]),
          [x1, y1] = mv(p[k + 1]),
          st = Math.max(2, Math.ceil(hyp(x1 - x0, y1 - y0) * 2));
        const rad =
            (big && a > 20000 ? (A === 'lakeland' ? 2.1 : 2.9) + ((A === 'lakeland' ? 1.1 : 1.7) * k) / p.length : Math.min(3.1, 0.0235 * Math.sqrt(a))) +
            (a > 2600 ? 0.5 * gw(x0, y0 + 600, 7, 2) : 0),
          small = a < 1500 && !big;
        if (big) stemOn = true;
        else stemOn = false;
        since++;
        if (big ? !used && land[p[k]] && k >= Math.max(8, p.length * 0.1) : !small && land[p[k]] && since > 34) {
          used = true;
          fords.push([x0, y0, rad]);
          since = 0;
        }
        for (let s = 0; s <= st; s++) {
          const X = x0 + ((x1 - x0) * s) / st,
            Y = y0 + ((y1 - y0) * s) / st,
            cx = Math.round(X),
            cy = Math.round(Y);
          if (small) {
            put(cx, cy, T.FORD, true);
            continue;
          }
          const R = Math.ceil(rad + 1);
          for (let dy = -R; dy <= R; dy++)
            for (let dx = -R; dx <= R; dx++) {
              const d = hyp(cx + dx - X, cy + dy - Y);
              if (d <= Math.max(0.75, rad)) put(cx + dx, cy + dy, d < rad - 0.95 ? T.DEEP : T.SHALLOW);
            }
        }
      }
    }
    let deltas = 0;
    for (const p of rv) {
      if (!isBig(p)) continue;
      let m = p.length - 1;
      while (m > 0 && !land[p[m]]) m--;
      if (m < 40 || m === p.length - 1 || !wc.list[wc.lab[p[m + 1]]] || wc.list[wc.lab[p[m + 1]]].n < 400) continue;
      const rdl = sub(324 + deltas),
        ap = p[m - 17],
        [ax, ay] = mv(ap),
        [mx, my] = mv(p[m]);
      if (hyp(ax - hv[0], ay - hv[1]) < 24) continue;
      const a0 = atan2(my - ay, mx - ax);
      deltas++;
      for (const sd of [-1, 1, rdl() < 0.5 ? -0.45 : 0.45]) {
        let X = ax,
          Y = ay,
          a = a0 + sd * (0.6 + 0.25 * rdl());
        const rad = 1.05 + 0.8 * rdl();
        for (let k = 0; k < 90; k++) {
          a += (rdl() - 0.5) * 0.3 + (a0 + sd * 0.45 - a) * 0.06;
          X += cos(a) * 0.7;
          Y += sin(a) * 0.7;
          const cx = Math.round(X),
            cy = Math.round(Y);
          if (!inb(cx, cy) || (k > 8 && !land[cy * W + cx])) break;
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (hyp(cx + dx - X, cy + dy - Y) <= rad) put(cx + dx, cy + dy, T.SHALLOW);
        }
      }
    }
    for (const [x, y, r] of fords)
      for (let dy = -5; dy <= 5; dy++)
        for (let dx = -5; dx <= 5; dx++) {
          const X = Math.round(x) + dx,
            Y = Math.round(y) + dy,
            i = Y * W + X;
          if (inb(X, Y) && hyp(dx, dy) < Math.max(1.5, r + 0.6) && isR[i] === 2) w.terr[i] = T.FORD;
        }
    w.rivers = rv.length;
    const course = stemP
      ? stemP.map(i => {
          const q = mv(i);
          return [Math.round(q[0]), Math.round(q[1]), land[i], Ar[i]];
        })
      : null;
    const wet = new Float32Array(N);
    each((i, x, y) => {
      if (isR[i])
        for (let dy = -4; dy <= 4; dy++)
          for (let dx = -4; dx <= 4; dx++)
            if (inb(x + dx, y + dy)) {
              const j = (y + dy) * W + x + dx,
                v = 1 - hyp(dx, dy) / 5;
              if (v > wet[j]) wet[j] = v;
            }
    });
    each((i, x, y) => {
      M[i] = 0.5 + 0.075 * K.wood + 0.72 * gm(x, y, 34 * pow(1.6, K.woodSize), 5, 0.55) + 0.06 * wet[i] + (E[i] === 0.6 ? 0.05 : 0) - (ds[i] < 3 ? 0.05 : 0);
    });
    /* 7. Passes to large pieces of the same land that mountains or water cut off; crossing the great river is the last resort. Then a first look at the start. */
    const homeLab = R => {
      let b = 0;
      for (let dy = -9; dy <= 9; dy++)
        for (let dx = -9; dx <= 9; dx++)
          if (inb(hv[0] + dx, hv[1] + dy)) {
            const l = R.label[(hv[1] + dy) * W + hv[0] + dx];
            if (l && (!b || R.sizes[l] > R.sizes[b])) b = l;
          }
      return b;
    };
    const skip = new Set();
    for (let k = 0; k < 14; k++) {
      w._reg = null;
      const R = regions(w),
        hl = homeLab(R);
      let tg = 0;
      for (let l = 1; l < R.sizes.length; l++) if (l !== hl && R.sizes[l] >= 100 && !skip.has(l + ':' + R.sizes[l]) && (!tg || R.sizes[l] > R.sizes[tg])) tg = l;
      if (!tg) break;
      const c = new Float64Array(N).fill(1e9),
        p = new Int32Array(N).fill(-1),
        hp = new Heap();
      each(i => {
        if (R.label[i] === hl) {
          c[i] = 0;
          hp.push(0, i);
        }
      });
      let hit = -1;
      while (hp.size) {
        const u = hp.pop();
        if (R.label[u] === tg) {
          hit = u;
          break;
        }
        const x = u % W,
          y = (u / W) | 0;
        for (const [dx, dy] of D4) {
          const nx = x + dx,
            ny = y + dy,
            v = ny * W + nx;
          if (!inb(nx, ny) || !land[v]) continue;
          const d = c[u] + (isGround(w.terr[v]) ? 0.2 : stT[v] ? 60 : 1);
          if (d < c[v]) {
            c[v] = d;
            p[v] = u;
            hp.push(d, v);
          }
        }
      }
      if (hit < 0) {
        skip.add(tg + ':' + R.sizes[tg]);
        continue;
      }
      let j = hit;
      while (j >= 0 && R.label[j] !== hl) {
        for (const v of [j, j % W < W - 1 ? j + 1 : j, j + W < N ? j + W : j]) {
          if (!land[v] || (v !== j && stT[v] && !stT[j])) continue;
          if (w.terr[v] === T.PEAK) w.terr[v] = T.ROCK;
          else if (w.terr[v] <= T.SHALLOW) w.terr[v] = T.FORD;
        }
        j = p[j];
      }
    }
    w._reg = null;
    if (tryNo < 3) {
      let gr0 = 0,
        rk0 = 99,
        sh = 0;
      for (let dy = -34; dy <= 34; dy++)
        for (let dx = -34; dx <= 34; dx++) {
          const x = hv[0] + dx,
            y = hv[1] + dy,
            d = hyp(dx, dy);
          if (!inb(x, y) || d > 34) continue;
          const t = w.terr[y * W + x];
          if (t === T.GRASS && d <= 25) gr0++;
          if (t === T.ROCK && d < rk0) rk0 = d;
          if (t === T.SHALLOW && d < 22) sh++;
        }
      const R = regions(w),
        hl = homeLab(R);
      let hm = 0,
        tot = 0;
      for (let l = 1; l < R.sizes.length; l++) {
        tot += R.sizes[l];
        if (l === hl) hm = R.sizes[l];
      }
      w._reg = null;
      if (gr0 < 950 || rk0 > 30 || sh < 12 || (full && hm < tot * 0.9)) return false;
    }
    w._land = { tries: tryNo, mountains: mw, share, home: C.list[bigL].n, inflow: inflow >= 0, great: !!stemP && isBig(stemP), course }; // for the scan tool and the tests; never saved
    const gr1 = gnoise(sub(309));
    return settle(w, (x, y) => clamp(0.5 + gr1(x, y, 8, 3) * 0.9, 0, 1), hv, OX, OY, RW, RH, tryNo);
  }

  /* ----- the start, trees, stone and berries, wildlife and neighbours. false: no good start here ----- */
  function settle(w, r1, hv, OX, OY, RW, RH, tryNo) {
    const { W, H } = CFG,
      full = w.full,
      E = w.E,
      M = w.M;
    // choose a start: flat grass, close to water, near hills, near the map middle (on the biggest connected land for the new map types)
    let best = null,
      bs = -1e9;
    const reg = w.arch !== 'island' ? regions(w) : null,
      big = reg ? Math.max(...reg.sizes) : 0,
      fx = w.arch === 'peninsula' ? W * 0.7 : W / 2,
      fy = H / 2;
    const rng = w.rng;
    const sx0 = full ? 30 : OX + 14,
      sx1 = full ? W - 30 : OX + RW - 14,
      sy0 = full ? 24 : OY + 14,
      sy1 = full ? H - 24 : OY + RH - 14;
    for (let y = sy0; y < sy1; y += 2)
      for (let x = sx0; x < sx1; x += 2) {
        if (reg && reg.sizes[reg.label[y * W + x]] < big * 0.6) continue;
        let grass = 0;
        for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (w.terr[(y + dy) * W + x + dx] === TERR.GRASS) grass++;
        if (hyp(x - hv[0], y - hv[1]) > 17) continue;
        if (grass < 40) continue;
        let water = 0,
          rock = 0;
        for (let a = 0; a < 8; a++)
          for (const d of [9, 14, 20]) {
            const px = Math.round(x + cos(a * 0.785) * d),
              py = Math.round(y + sin(a * 0.785) * d);
            if (px < 0 || py < 0 || px >= W || py >= H) continue;
            const t = w.terr[py * W + px];
            if (t === TERR.SHALLOW) water++;
            if (t === TERR.ROCK) rock++;
          }
        let s = grass * 2 + Math.min(water, 6) * 8 + Math.min(rock, 6) * 5 - hyp(x - fx, y - fy) * 0.8;
        if (reg) {
          // new map types: fishers need a shore they can actually walk to
          const lb = reg.label[y * W + x];
          let shore = 0;
          for (let dy = -22; dy <= 22 && shore < 6; dy += 2)
            for (let dx = -22; dx <= 22; dx += 2) {
              const px = x + dx,
                py = y + dy;
              if (px < 2 || py < 2 || px >= W - 2 || py >= H - 2 || w.terr[py * W + px] !== TERR.SHALLOW) continue;
              const q = py * W + px;
              if (reg.label[q - 1] === lb || reg.label[q + 1] === lb || reg.label[q - W] === lb || reg.label[q + W] === lb) {
                shore++;
                if (shore >= 6) break;
              }
            }
          if (shore < 6) s -= 90;
        }
        {
          let wet = 0;
          for (let dy = -8; dy <= 8; dy++)
            for (let dx = -8; dx <= 8; dx++)
              if (dx * dx + dy * dy < 68) {
                const q = w.terr[(y + dy) * W + x + dx];
                if (q <= TERR.SHALLOW || q === TERR.FORD) wet++;
              }
          s -= Math.min(wet, 12) * 14;
        }
        if (s > bs) {
          bs = s;
          best = [x, y];
        }
      }
    {
      const ok = b => {
        let g = 0,
          rk = 99,
          sh = 0;
        for (let dy = -34; dy <= 34; dy++)
          for (let dx = -34; dx <= 34; dx++) {
            const x = b[0] + dx,
              y = b[1] + dy,
              d = Math.sqrt(dx * dx + dy * dy);
            if (x < 0 || y < 0 || x >= W || y >= H || d > 34) continue;
            const t = w.terr[y * W + x];
            if (t === TERR.GRASS && d <= 25) g++;
            if (t === TERR.ROCK && d > 8 && d < rk) rk = d;
            if (t === TERR.SHALLOW && d > 9 && d < 24) sh++;
          }
        return g >= 830 && rk <= 34 && sh >= 6;
      };
      if ((!best || !ok(best)) && tryNo < 3) return false;
      if (!best) {
        let bd = 1e9;
        const R0 = regions(w),
          mx = R0.sizes.indexOf(Math.max(...R0.sizes));
        for (let y = 9; y < H - 9; y++)
          for (let x = 9; x < W - 9; x++)
            if (R0.label[y * W + x] === mx && w.terr[y * W + x] === TERR.GRASS) {
              const d = Math.abs(x - hv[0]) + Math.abs(y - hv[1]);
              if (d < bd) {
                bd = d;
                best = [x, y];
              }
            }
      }
    }
    [w.cx, w.cy] = best || [W >> 1, H >> 1];
    w._reg = null;
    w.hx = clamp(w.cx - 80, 1, W - 161);
    w.hy = clamp(w.cy - 56, 1, H - 113);
    for (let dy = -7; dy <= 7; dy++)
      for (let dx = -7; dx <= 7; dx++) {
        const i = (w.cy + dy) * W + w.cx + dx;
        if (hyp(dx, dy) < 7.5) w.terr[i] = TERR.GRASS;
      }
    // vegetation & resources
    for (let y = OY; y < OY + RH; y++)
      for (let x = OX; x < OX + RW; x++) {
        const i = y * W + x,
          t = w.terr[i],
          m = M[i],
          e = E[i];
        if (hyp(x - w.cx, y - w.cy) < 7.5) continue;
        if (t === TERR.GRASS) {
          const p = clamp((m - 0.46) * 2.4, 0, 0.78) * (0.55 + 0.9 * r1(x - OX, y - OY));
          if (rng() < p) {
            w.feat[i] = e > 0.58 || (m < 0.5 && rng() < 0.3) ? FEAT.PINE : FEAT.OAK;
            w.res[i] = 4;
          } else if (rng() < 0.014) {
            w.feat[i] = FEAT.BUSH;
            w.res[i] = 4;
          }
        } else if (t === TERR.ROCK) {
          if (rng() < 0.5) {
            w.feat[i] = FEAT.STONE;
            w.res[i] = 8;
          } else if (rng() < 0.1) {
            w.feat[i] = FEAT.PINE;
            w.res[i] = 4;
          }
        }
      }
    for (let k = 0; k < 8; k++) {
      const a = rng() * 6.28,
        d = 8 + rng() * 4;
      w.put(FEAT.BUSH, Math.round(w.cx + cos(a) * d), Math.round(w.cy + sin(a) * d), 0, 4);
    }
    const count = f => {
      let n = 0;
      for (let i = 0; i < W * H; i++) if (w.feat[i] === f) n++;
      return n;
    };
    const cluster = (f, res, min, rmin, rmax, rad) => {
      let g = 0;
      while (count(f) < min && g++ < 30) {
        const a = rng() * 6.28,
          d = rmin + rng() * (rmax - rmin);
        w.put(f, Math.round(w.cx + cos(a) * d), Math.round(w.cy + sin(a) * d), rad, res);
      }
    };
    cluster(FEAT.OAK, 4, 500, 9, 22, 3);
    cluster(FEAT.STONE, 8, 90, 11, 24, 2);
    w.trees = 0;
    for (let i = 0; i < W * H; i++) if (w.feat[i] === FEAT.OAK || w.feat[i] === FEAT.PINE) w.trees++;
    w.trees0 = w.trees;
    // can villagers fish? (shallow water with walkable shore near camp)
    for (let y = 0; y < H && !w.fishOK; y++)
      for (let x = 0; x < W; x++) {
        if (w.terr[y * W + x] !== TERR.SHALLOW || hyp(x - w.cx, y - w.cy) > 32) continue;
        for (const [dx, dy] of SIDE4) {
          const j = (y + dy) * W + x + dx;
          if (w.terr[j] === TERR.GRASS || w.terr[j] === TERR.SAND) {
            w.fishOK = true;
            break;
          }
        }
      }
    if (w.arch !== 'island' && w.fishOK) {
      // new map types: fishing only counts if a shore can really be walked to from the camp
      const NBS = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ];
      w.fishOK = !!w.search(
        w.cx,
        w.cy + 2,
        (x, y) => {
          for (const [dx, dy] of NBS) if (w.terr[(y + dy) * W + x + dx] === TERR.SHALLOW) return true;
          return false;
        },
        120,
        true
      );
    }
    w.addBuilding('campfire', w.cx, w.cy);
    w.addBuilding('store', w.cx + CFG.LATTICE, w.cy);
    spawnWildlife(w);
    w._reg = null;
    if (full) neighboursOnLand(w);
    else neighboursAtSea(w, RW, RH);
    return true;
  }

  /* ----- other islands in the open sea around the home box (RW x RH tiles from w.ox, w.oy); each has its own bent, stretched outline ----- */
  function neighboursAtSea(w, RW, RH) {
    const { W, H } = CFG,
      nrng = mulberry32((w.seed ^ 0x51ed270b) >>> 0),
      n1 = valueNoise(nrng, W, H, 9),
      n2 = valueNoise(nrng, W, H, 4),
      OX = w.ox,
      OY = w.oy,
      R = () => nrng();
    const slots = [
      { x: OX * 0.5, y: H * (0.35 + 0.3 * R()), r: 14 + 5 * R() },
      { x: W - OX * 0.5, y: H * (0.35 + 0.3 * R()), r: 14 + 5 * R() },
      { x: W * (0.3 + 0.4 * R()), y: OY * 0.5, r: 10 + 4 * R() },
      { x: W * (0.3 + 0.4 * R()), y: H - OY * 0.5, r: 10 + 4 * R() }
    ];
    const kinds = Object.keys(NEIGH_KINDS);
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = (R() * (i + 1)) | 0;
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    const inWin = (x, y) => x >= OX && x < OX + RW && y >= OY && y < OY + RH;
    for (let i = 0; i < W * H; i++) if (!inWin(i % W, (i / W) | 0)) w.shade[i] = (R() * 5) | 0;
    for (const s of slots) s.r = Math.min(s.r, (s.x < OX || s.x > W - OX ? OX : OY) * 0.5 - 1);
    const wob = gnoise(mulberry32(hash2(w.seed, 311))),
      away = (x, y, cx, cy) => {
        const a = wob(cx, cy, 5, 1) * 3,
          s = 0.72 + 0.3 * (0.5 + wob(cy, cx, 5, 1)),
          X = x - cx,
          Y = y - cy,
          c = cos(a),
          q = sin(a),
          u = X * c + Y * q,
          v = -X * q + Y * c;
        return hyp(u * s, v / s) * (1 + 0.55 * wob(x, y, 13, 3));
      };
    const out = [],
      used = new Set();
    slots.forEach((s, k) => {
      const cx = Math.round(s.x),
        cy = Math.round(s.y),
        r = s.r;
      for (let y = Math.max(1, Math.floor(cy - r - 4)); y <= Math.min(H - 2, Math.ceil(cy + r + 4)); y++)
        for (let x = Math.max(1, Math.floor(cx - r - 4)); x <= Math.min(W - 2, Math.ceil(cx + r + 4)); x++) {
          if (inWin(x, y)) continue;
          const d = away(x, y, cx, cy) / r;
          if (d > 1.25) continue;
          const e = 0.72 - 0.62 * d * d + 0.3 * (n1(x, y) - 0.5) + 0.1 * (n2(x, y) - 0.5),
            i = y * W + x;
          const t = e < 0.28 ? TERR.DEEP : e < 0.34 ? TERR.SHALLOW : e < 0.37 ? TERR.SAND : e > 0.8 ? TERR.PEAK : e > 0.66 ? TERR.ROCK : TERR.GRASS;
          w.terr[i] = t;
          if (t === TERR.GRASS) {
            if (R() < 0.3) {
              w.feat[i] = R() < 0.5 ? FEAT.OAK : FEAT.PINE;
              w.res[i] = 4;
            } else if (R() < 0.02) {
              w.feat[i] = FEAT.BUSH;
              w.res[i] = 4;
            }
          } else if (t === TERR.ROCK && R() < 0.4) {
            w.feat[i] = FEAT.STONE;
            w.res[i] = 8;
          }
        }
      // the settlement stands on the grass nearest the island's heart; clear a patch for it
      let site = null,
        bd = 1e9;
      for (let y = cy - Math.ceil(r); y <= cy + Math.ceil(r); y++)
        for (let x = cx - Math.ceil(r); x <= cx + Math.ceil(r); x++) {
          if (x < 4 || y < 4 || x >= W - 4 || y >= H - 4 || inWin(x, y) || w.terr[y * W + x] !== TERR.GRASS) continue;
          let ok = true;
          for (let dy = -2; dy <= 2 && ok; dy++)
            for (let dx = -2; dx <= 2; dx++)
              if (w.terr[(y + dy) * W + x + dx] !== TERR.GRASS) {
                ok = false;
                break;
              }
          const dd = hyp(x - cx, y - cy);
          if (ok && dd < bd) {
            bd = dd;
            site = { x, y };
          }
        }
      if (!site) site = { x: cx, y: cy };
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const i = (site.y + dy) * W + site.x + dx;
          if (hyp(dx, dy) < 3.4 && w.terr[i] >= TERR.SAND) {
            w.feat[i] = 0;
            w.res[i] = 0;
            if (w.terr[i] === TERR.SAND || w.terr[i] === TERR.ROCK || w.terr[i] === TERR.PEAK) w.terr[i] = TERR.GRASS;
          }
        }
      let name = '',
        g = 0;
      do name = NEIGH_NAMES[(R() * NEIGH_NAMES.length) | 0] + NEIGH_TAIL[(R() * NEIGH_TAIL.length) | 0];
      while (used.has(name) && g++ < 20);
      used.add(name);
      const dist = hyp(site.x - w.cx, site.y - w.cy);
      out.push({ id: k + 1, name, kind: kinds[k], x: site.x, y: site.y, cx, cy, r, pop: 10 + ((R() * 18) | 0), found: false, foundDay: 0, dist: Math.round(dist), reach: 'boats' });
    });
    out.sort((a, b) => a.dist - b.dist);
    out.forEach((n, i) => {
      n.reach = i < 2 ? 'boats' : 'navigation';
    }); // the nearer pair can be reached with plain boats
    for (const nb of out) initNeighbour(w, nb, R);
    w.neigh = out;
    w.fog = true;
    w.seen = new Uint8Array(W * H);
    revealCircle(w, w.cx, w.cy, 55);
  }
  /* ----- neighbours that can be walked to, plus an island off a coast ----- */
  function neighboursOnLand(w) {
    const { W, H } = CFG,
      nrng = mulberry32((w.seed ^ 0x51ed270b) >>> 0),
      R = () => nrng(),
      reg = regions(w),
      home = reg.label[w.cy * W + w.cx],
      A = w.arch;
    const kinds = Object.keys(NEIGH_KINDS);
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = (R() * (i + 1)) | 0;
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    const used = new Set(),
      out = [],
      minD = A === 'lakeland' ? 40 : 48,
      maxD = 135,
      land = i => w.terr[i] === TERR.GRASS;
    const name = () => {
      let n = '',
        g = 0;
      do n = NEIGH_NAMES[(R() * NEIGH_NAMES.length) | 0] + NEIGH_TAIL[(R() * NEIGH_TAIL.length) | 0];
      while (used.has(n) && g++ < 20);
      used.add(n);
      return n;
    };
    for (let tries = 0; tries < 900 && out.length < 4; tries++) {
      const x = 8 + ((R() * (W - 16)) | 0),
        y = 8 + ((R() * (H - 16)) | 0),
        i = y * W + x;
      if (!land(i) || reg.label[i] !== home) continue;
      const d = hyp(x - w.cx, y - w.cy);
      if (d < minD || d > maxD || out.some(o => hyp(o.x - x, o.y - y) < 34)) continue;
      let ok = true;
      for (let dy = -2; dy <= 2 && ok; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (!land((y + dy) * W + x + dx)) {
            ok = false;
            break;
          }
      if (!ok) continue;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const j = (y + dy) * W + x + dx;
          if (hyp(dx, dy) < 3.4 && w.terr[j] >= TERR.SAND) {
            w.feat[j] = 0;
            w.res[j] = 0;
          }
        }
      out.push({
        id: out.length + 1,
        name: name(),
        kind: kinds[out.length % kinds.length],
        x,
        y,
        cx: x,
        cy: y,
        r: 8,
        pop: 10 + ((R() * 18) | 0),
        found: false,
        foundDay: 0,
        dist: Math.round(d),
        reach: 'land'
      });
    }
    // a sea island off each coast (reached by boat), where the map has sea at all
    const seaSides = (w.coastSides || [])
      .map((c, s) => (c ? s : -1))
      .filter(s => s >= 0)
      .slice(0, 2);
    for (const s of seaSides) {
      const t = 0.35 + 0.3 * R(),
        cx = s === 0 ? 14 : s === 1 ? W - 15 : W * t,
        cy = s === 2 ? 14 : s === 3 ? H - 15 : H * t,
        r = 7 + 2.5 * R();
      let wet = 0,
        n = 0;
      for (let y = Math.round(cy - r - 3); y <= cy + r + 3; y++)
        for (let x = Math.round(cx - r - 3); x <= cx + r + 3; x++) {
          if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
          n++;
          if (w.terr[y * W + x] <= TERR.SHALLOW) wet++;
        }
      if (wet < n * 0.85) continue;
      for (let y = Math.round(cy - r - 3); y <= cy + r + 3; y++)
        for (let x = Math.round(cx - r - 3); x <= cx + r + 3; x++) {
          if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) continue;
          const dd = hyp(x - cx, y - cy) / r,
            i = y * W + x;
          if (dd > 1.35) continue;
          const e = 0.72 - 0.62 * dd * dd + (R() - 0.5) * 0.1,
            t = e < 0.28 ? TERR.DEEP : e < 0.34 ? TERR.SHALLOW : e < 0.37 ? TERR.SAND : TERR.GRASS;
          if (t <= TERR.SHALLOW && w.terr[i] > TERR.SHALLOW) continue;
          w.terr[i] = t;
          if (t === TERR.GRASS && R() < 0.3) {
            w.feat[i] = R() < 0.5 ? FEAT.OAK : FEAT.PINE;
            w.res[i] = 4;
          }
        }
      let site = null,
        bd = 1e9;
      for (let y = Math.round(cy - r); y <= cy + r; y++)
        for (let x = Math.round(cx - r); x <= cx + r; x++) {
          if (w.terr[y * W + x] !== TERR.GRASS) continue;
          let ok = true;
          for (let dy = -2; dy <= 2 && ok; dy++)
            for (let dx = -2; dx <= 2; dx++)
              if (w.terr[(y + dy) * W + x + dx] !== TERR.GRASS) {
                ok = false;
                break;
              }
          const dd = hyp(x - cx, y - cy);
          if (ok && dd < bd) {
            bd = dd;
            site = { x, y };
          }
        }
      if (!site) continue;
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const j = (site.y + dy) * W + site.x + dx;
          if (hyp(dx, dy) < 3.4 && w.terr[j] >= TERR.SAND) {
            w.feat[j] = 0;
            w.res[j] = 0;
          }
        }
      out.push({
        id: out.length + 1,
        name: name(),
        kind: kinds[out.length % kinds.length],
        x: site.x,
        y: site.y,
        cx: Math.round(cx),
        cy: Math.round(cy),
        r,
        pop: 10 + ((R() * 18) | 0),
        found: false,
        foundDay: 0,
        dist: Math.round(hyp(site.x - w.cx, site.y - w.cy)),
        reach: out.some(o => o.reach === 'boats') ? 'navigation' : 'boats'
      });
    }
    w._reg = null;
    for (const nb of out) initNeighbour(w, nb, R);
    w.neigh = out;
    w.fog = true;
    w.seen = new Uint8Array(W * H);
    revealCircle(w, w.cx, w.cy, 55);
  }

  /* build the land of a new or loaded world; w.rng is only used from the vegetation on */
  return w => {
    for (let t = 0; !shapeLand(w, t); t++) {
      w.terr.fill(0);
      w.feat.fill(0);
      w.res.fill(0);
      w._reg = null;
    }
  };
})();
