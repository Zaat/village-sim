/* detmath.js (v0.58, #415): the same maths in every browser.
   The language does not fix the last digit of Math.sin, cos, pow and hypot, and Safari and Firefox round them (and atan, log, exp) differently from
   Chrome, so the same seed grew a different village there. These are fixed versions, loaded before everything else:
   sin, cos, pow, atan, log and exp are ports of fdlibm (Sun Microsystems, freely usable with this notice) as used by Chrome's engine, and hypot
   follows the same engine's method, so Chrome and the node tests give exactly the results they gave before. */
(function () {
  const F = new Float64Array(1), U = new Uint32Array(F.buffer), B = new Uint8Array(F.buffer);
  F[0] = 1; const HI = B[7] === 0x3f ? 1 : 0, LO = 1 - HI;
  const hiw = x => { F[0] = x; return U[HI] | 0 }, low = x => { F[0] = x; return U[LO] >>> 0 };
  const withHi = (x, h) => { F[0] = x; U[HI] = h >>> 0; return F[0] }, withLo = (x, l) => { F[0] = x; U[LO] = l >>> 0; return F[0] };

  const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04, S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10;
  const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05, C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11;
  const ksin = (x, y, iy) => {
    const ix = hiw(x) & 0x7fffffff; if (ix < 0x3e400000 && (x | 0) === 0) return x;
    const z = x * x, v = z * x, r = S2 + z * (S3 + z * (S4 + z * (S5 + z * S6)));
    return iy === 0 ? x + v * (S1 + z * r) : x - ((z * (0.5 * y - v * r) - y) - v * S1);
  };
  const kcos = (x, y) => {
    const ix = hiw(x) & 0x7fffffff; if (ix < 0x3e400000 && (x | 0) === 0) return 1;
    const z = x * x, r = z * (C1 + z * (C2 + z * (C3 + z * (C4 + z * (C5 + z * C6)))));
    if (ix < 0x3fd33333) return 1 - (0.5 * z - (z * r - x * y));
    const qx = ix > 0x3fe90000 ? 0.28125 : withLo(withHi(0, ix - 0x00200000), 0), hz = 0.5 * z - qx, a = 1 - qx;
    return a - (hz - (z * r - x * y));
  };
  const invpio2 = 6.36619772367581382433e-01, p1 = 1.57079632673412561417e+00, p1t = 6.07710050650619224932e-11, p2 = 6.07710050630396597660e-11, p2t = 2.02226624879595063154e-21, p3 = 2.02226624871116645580e-21, p3t = 8.47842766036889956997e-32;
  const NPIO2 = [0x3ff921fb, 0x400921fb, 0x4012d97c, 0x401921fb, 0x401f6a7a, 0x4022d97c, 0x4025fdbb, 0x402921fb, 0x402c463a, 0x402f6a7a, 0x4031475c, 0x4032d97c, 0x40346b9c, 0x4035fdbb, 0x40378fdb, 0x403921fb, 0x403ab41b, 0x403c463a, 0x403dd85a, 0x403f6a7a, 0x40407e4c, 0x4041475c, 0x4042106c, 0x4042d97c, 0x4043a28c, 0x40446b9c, 0x404534ac, 0x4045fdbb, 0x4046c6cb, 0x40478fdb, 0x404858eb, 0x404921fb];
  let y0 = 0, y1 = 0;
  /* x = n * pi/2 + (y0 + y1); beyond about 800,000 the remainder by a full turn is taken first (exact in every engine) */
  const reduce = x => {
    let hx = hiw(x), ix = hx & 0x7fffffff;
    if (ix < 0x4002d97c) {
      const s = hx > 0 ? 1 : -1; let z = x - s * p1;
      if (ix !== 0x3ff921fb) { y0 = z - s * p1t; y1 = (z - y0) - s * p1t } else { z -= s * p2; y0 = z - s * p2t; y1 = (z - y0) - s * p2t }
      return s;
    }
    if (ix > 0x413921fb) { x = x % (2 * Math.PI); hx = hiw(x); ix = hx & 0x7fffffff; if (ix <= 0x3fe921fb) { y0 = x; y1 = 0; return 0 } return reduce(x) }
    let t = Math.abs(x); const n = (t * invpio2 + 0.5) | 0, fn = n; let r = t - fn * p1, w = fn * p1t;
    if (n < 32 && ix !== NPIO2[n - 1]) y0 = r - w;
    else {
      const j = ix >> 20; y0 = r - w; let i = j - ((hiw(y0) >> 20) & 0x7ff);
      if (i > 16) {
        t = r; w = fn * p2; r = t - w; w = fn * p2t - ((t - r) - w); y0 = r - w; i = j - ((hiw(y0) >> 20) & 0x7ff);
        if (i > 49) { t = r; w = fn * p3; r = t - w; w = fn * p3t - ((t - r) - w); y0 = r - w }
      }
    }
    y1 = (r - y0) - w;
    if (hx < 0) { y0 = -y0; y1 = -y1; return -n }
    return n;
  };
  const sin = x => {
    x = +x; const ix = hiw(x) & 0x7fffffff;
    if (ix <= 0x3fe921fb) return ksin(x, 0, 0);
    if (ix >= 0x7ff00000) return NaN;
    const n = reduce(x) & 3;
    return n === 0 ? ksin(y0, y1, 1) : n === 1 ? kcos(y0, y1) : n === 2 ? -ksin(y0, y1, 1) : -kcos(y0, y1);
  };
  const cos = x => {
    x = +x; const ix = hiw(x) & 0x7fffffff;
    if (ix <= 0x3fe921fb) return kcos(x, 0);
    if (ix >= 0x7ff00000) return NaN;
    const n = reduce(x) & 3;
    return n === 0 ? kcos(y0, y1) : n === 1 ? -ksin(y0, y1, 1) : n === 2 ? -kcos(y0, y1) : ksin(y0, y1, 1);
  };

  const bp = [1.0, 1.5], dp_h = [0.0, 5.84962487220764160156e-01], dp_l = [0.0, 1.35003920212974897128e-08], two53 = 9007199254740992.0,
    L1 = 5.99999999999994648725e-01, L2 = 4.28571428578550184252e-01, L3 = 3.33333329818377432918e-01, L4 = 2.72728123808534006489e-01, L5 = 2.30660745775561754067e-01, L6 = 2.06975017800338417784e-01,
    P1 = 1.66666666666666019037e-01, P2 = -2.77777777770154933991e-03, P3 = 6.61375632143793436117e-05, P4 = -1.65339022054652515390e-06, P5 = 4.13813679705723846039e-08,
    lg2 = 6.93147180559945286227e-01, lg2_h = 6.93147182464599609375e-01, lg2_l = -1.90465429995776804525e-09, ovt = 8.0085662595372944372e-0017, cp = 9.61796693925975554329e-01, cp_h = 9.61796700954437255859e-01, cp_l = -7.02846165095275826516e-09,
    ivln2 = 1.44269504088896338700e+00, ivln2_h = 1.44269502162933349609e+00, ivln2_l = 1.92596299112661746887e-08, huge = 1.0e300, tiny = 1.0e-300;
  const pow = (x, y) => {
    x = +x; y = +y;
    let z, ax, z_h, z_l, p_h, p_l, t1, t2, r, t, u, v, w, i, j, k, yisint, n;
    const hx = hiw(x), lx = low(x), hy = hiw(y), ly = low(y); let ix = hx & 0x7fffffff; const iy = hy & 0x7fffffff;
    if ((iy | ly) === 0) return 1;
    if (y !== y || x !== x) return NaN;
    yisint = 0;
    if (hx < 0) {
      if (iy >= 0x43400000) yisint = 2;
      else if (iy >= 0x3ff00000) {
        k = (iy >> 20) - 0x3ff;
        if (k > 20) { j = ly >>> (52 - k); if ((j << (52 - k)) >>> 0 === ly) yisint = 2 - (j & 1) }
        else if (ly === 0) { j = iy >> (20 - k); if ((j << (20 - k)) === iy) yisint = 2 - (j & 1) }
      }
    }
    if (ly === 0) {
      if (iy === 0x7ff00000) { if (((ix - 0x3ff00000) | lx) === 0) return NaN; if (ix >= 0x3ff00000) return hy >= 0 ? y : 0; return hy < 0 ? -y : 0 }
      if (iy === 0x3ff00000) return hy < 0 ? 1 / x : x;
      if (hy === 0x40000000) return x * x;
      if (hy === 0x3fe00000 && hx >= 0) return Math.sqrt(x);
    }
    ax = Math.abs(x);
    if (lx === 0 && (ix === 0x7ff00000 || ix === 0 || ix === 0x3ff00000)) {
      z = ax; if (hy < 0) z = 1 / z;
      if (hx < 0) { if (((ix - 0x3ff00000) | yisint) === 0) z = NaN; else if (yisint === 1) z = -z }
      return z;
    }
    n = (hx >> 31) + 1;
    if ((n | yisint) === 0) return NaN;
    let s = 1; if ((n | (yisint - 1)) === 0) s = -1;
    if (iy > 0x41e00000) {
      if (iy > 0x43f00000) { if (ix <= 0x3fefffff) return hy < 0 ? huge * huge : tiny * tiny; if (ix >= 0x3ff00000) return hy > 0 ? huge * huge : tiny * tiny }
      if (ix < 0x3fefffff) return hy < 0 ? s * huge * huge : s * tiny * tiny;
      if (ix > 0x3ff00000) return hy > 0 ? s * huge * huge : s * tiny * tiny;
      t = ax - 1; w = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25)); u = ivln2_h * t; v = t * ivln2_l - w * ivln2; t1 = withLo(u + v, 0); t2 = v - (t1 - u);
    } else {
      let ss, s2, s_h, s_l, t_h, t_l;
      n = 0;
      if (ix < 0x00100000) { ax *= two53; n -= 53; ix = hiw(ax) }
      n += (ix >> 20) - 0x3ff; j = ix & 0x000fffff; ix = j | 0x3ff00000;
      if (j <= 0x3988e) k = 0; else if (j < 0xbb67a) k = 1; else { k = 0; n += 1; ix -= 0x00100000 }
      ax = withHi(ax, ix);
      u = ax - bp[k]; v = 1 / (ax + bp[k]); ss = u * v; s_h = withLo(ss, 0);
      t_h = withHi(0, (((ix >> 1) | 0x20000000) + 0x00080000 + (k << 18))); t_h = withLo(t_h, 0);
      t_l = ax - (t_h - bp[k]); s_l = v * ((u - s_h * t_h) - s_h * t_l);
      s2 = ss * ss; r = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6))))); r += s_l * (s_h + ss); s2 = s_h * s_h;
      t_h = withLo(3.0 + s2 + r, 0); t_l = r - ((t_h - 3.0) - s2);
      u = s_h * t_h; v = s_l * t_h + t_l * ss; p_h = withLo(u + v, 0); p_l = v - (p_h - u);
      z_h = cp_h * p_h; z_l = cp_l * p_h + p_l * cp + dp_l[k]; t = n;
      t1 = withLo(((z_h + z_l) + dp_h[k]) + t, 0); t2 = z_l - (((t1 - t) - dp_h[k]) - z_h);
    }
    const y_1 = withLo(y, 0); p_l = (y - y_1) * t1 + y * t2; p_h = y_1 * t1; z = p_l + p_h; j = hiw(z); i = low(z) | 0;
    if (j >= 0x40900000) { if (((j - 0x40900000) | i) !== 0) return s * huge * huge; if (p_l + ovt > z - p_h) return s * huge * huge }
    else if ((j & 0x7fffffff) >= 0x4090cc00) { if (((j - (0xc090cc00 | 0)) | i) !== 0) return s * tiny * tiny; if (p_l <= z - p_h) return s * tiny * tiny }
    i = j & 0x7fffffff; k = (i >> 20) - 0x3ff; n = 0;
    if (i > 0x3fe00000) {
      n = j + (0x00100000 >> (k + 1)); k = ((n & 0x7fffffff) >> 20) - 0x3ff; t = withHi(0, n & ~(0x000fffff >> k));
      n = ((n & 0x000fffff) | 0x00100000) >> (20 - k); if (j < 0) n = -n; p_h -= t;
    }
    t = withLo(p_l + p_h, 0); u = t * lg2_h; v = (p_l - (t - p_h)) * lg2 + t * lg2_l; z = u + v; w = v - (z - u);
    t = z * z; t1 = z - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    r = (z * t1) / (t1 - 2) - (w + z * w); z = 1 - (r - z); j = hiw(z) + (n << 20);
    if ((j >> 20) <= 0) z = z * twoTo(n); else z = withHi(z, hiw(z) + (n << 20));
    return s * z;
  };
  const twoTo = n => { let r = 1; for (let k = 0; k < -n; k++) r /= 2; return r };

  /* two numbers are nearly every call: the correction below is always zero for them, so this short form gives the same bits (v0.59, #433; tests/detmath.js compares them) */
  const hypot = function (a, b) {
    if (arguments.length === 2) {
      const x = Math.abs(+a), y = Math.abs(+b);
      if (x > y) { if (x !== Infinity) { const q = y / x; return Math.sqrt(1 + q * q) * x } }
      else if (x <= y && y !== Infinity) { if (y === 0) return 0; const q = x / y; return Math.sqrt(q * q + 1) * y }
    }
    return hypotAny.apply(null, arguments);
  };
  const hypotAny = function () {
    const n = arguments.length, v = new Array(n); let max = 0, nan = false;
    for (let i = 0; i < n; i++) { const x = Math.abs(+arguments[i]); v[i] = x; if (x !== x) nan = true; else if (x > max) max = x }
    if (max === Infinity) return Infinity;
    if (nan) return NaN;
    if (max === 0) return 0;
    let sum = 0, comp = 0;
    for (let i = 0; i < n; i++) { const q = v[i] / max, summand = q * q - comp, pre = sum + summand; comp = (pre - sum) - summand; sum = pre }
    return Math.sqrt(sum) * max;
  };
  const atanhi = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00], atanlo = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
  const aT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01, 9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02, 4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
  const atan = x => {
    x = +x; let id; const hx = hiw(x), ix = hx & 0x7fffffff;
    if (ix >= 0x44100000) { if (x !== x) return NaN; return hx > 0 ? atanhi[3] + atanlo[3] : -atanhi[3] - atanlo[3] }
    if (ix < 0x3fdc0000) { if (ix < 0x3e400000) return x; id = -1 }
    else {
      x = Math.abs(x);
      if (ix < 0x3ff30000) { if (ix < 0x3fe60000) { id = 0; x = (2 * x - 1) / (2 + x) } else { id = 1; x = (x - 1) / (x + 1) } }
      else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / (1 + 1.5 * x) } else { id = 3; x = -1 / x }
    }
    const z = x * x, w = z * z, s1 = z * (aT[0] + w * (aT[2] + w * (aT[4] + w * (aT[6] + w * (aT[8] + w * aT[10]))))), s2 = w * (aT[1] + w * (aT[3] + w * (aT[5] + w * (aT[7] + w * aT[9]))));
    if (id < 0) return x - x * (s1 + s2);
    const r = atanhi[id] - ((x * (s1 + s2) - atanlo[id]) - x);
    return hx < 0 ? -r : r;
  };
  const PI = 3.1415926535897931160e+00, PI_O_2 = 1.5707963267948965580e+00, PI_O_4 = 7.8539816339744827900e-01, PI_LO = 1.2246467991473531772e-16;
  const atan2 = (y, x) => {
    y = +y; x = +x; if (x !== x || y !== y) return NaN;
    const hx = hiw(x), lx = low(x), hy = hiw(y), ly = low(y), ix = hx & 0x7fffffff, iy = hy & 0x7fffffff;
    if ((((hx - 0x3ff00000) | 0) | lx) === 0) return atan(y);
    const m = ((hy >> 31) & 1) | ((hx >> 30) & 2);
    if ((iy | ly) === 0) return m < 2 ? y : m === 2 ? PI : -PI;
    if ((ix | lx) === 0) return hy < 0 ? -PI_O_2 : PI_O_2;
    if (ix === 0x7ff00000) {
      if (iy === 0x7ff00000) return m === 0 ? PI_O_4 : m === 1 ? -PI_O_4 : m === 2 ? 3 * PI_O_4 : -3 * PI_O_4;
      return m === 0 ? 0 : m === 1 ? -0 : m === 2 ? PI : -PI;
    }
    if (iy === 0x7ff00000) return hy < 0 ? -PI_O_2 : PI_O_2;
    const k = (iy - ix) >> 20; let z, mm = m;
    if (k > 60) { z = PI_O_2 + 0.5 * PI_LO; mm &= 1 } else if (hx < 0 && k < -60) z = 0; else z = atan(Math.abs(y / x));
    return mm === 0 ? z : mm === 1 ? -z : mm === 2 ? PI - (z - PI_LO) : (z - PI_LO) - PI;
  };
  const ln2_hi = 6.93147180369123816490e-01, ln2_lo = 1.90821492927058770002e-10, two54 = 1.80143985094819840000e+16,
    Lg1 = 6.666666666666735130e-01, Lg2 = 3.999999999940941908e-01, Lg3 = 2.857142874366239149e-01, Lg4 = 2.222219843214978396e-01, Lg5 = 1.818357216161805012e-01, Lg6 = 1.531383769920937332e-01, Lg7 = 1.479819860511658591e-01;
  const log = x => {
    x = +x; let hx = hiw(x), k = 0; const lx = low(x);
    if (hx < 0x00100000) {
      if (((hx & 0x7fffffff) | lx) === 0) return -Infinity;
      if (hx < 0) return NaN;
      k -= 54; x *= two54; hx = hiw(x);
    }
    if (hx >= 0x7ff00000) return x + x;
    k += (hx >> 20) - 1023; hx &= 0x000fffff;
    let i = (hx + 0x95f64) & 0x100000; x = withHi(x, hx | (i ^ 0x3ff00000)); k += i >> 20;
    const f = x - 1, dk = k;
    if ((0x000fffff & (2 + hx)) < 3) {
      if (f === 0) return k === 0 ? 0 : dk * ln2_hi + dk * ln2_lo;
      const R = f * f * (0.5 - 0.33333333333333333 * f);
      return k === 0 ? f - R : dk * ln2_hi - ((R - dk * ln2_lo) - f);
    }
    const s = f / (2 + f), z = s * s, w = z * z; i = hx - 0x6147a; const j = 0x6b851 - hx;
    const t1 = w * (Lg2 + w * (Lg4 + w * Lg6)), t2 = z * (Lg1 + w * (Lg3 + w * (Lg5 + w * Lg7)));
    i |= j; const R = t2 + t1;
    if (i > 0) { const hfsq = 0.5 * f * f; return k === 0 ? f - (hfsq - s * (hfsq + R)) : dk * ln2_hi - ((hfsq - (s * (hfsq + R) + dk * ln2_lo)) - f) }
    return k === 0 ? f - s * (f - R) : dk * ln2_hi - ((s * (f - R) - dk * ln2_lo) - f);
  };
  const o_threshold = 7.09782712893383973877e+02, u_threshold = -7.45133219101941108420e+02, invln2 = 1.44269504088896338700e+00, twom1000 = 9.33263618503218878990e-302, two1023 = 8.98846567431158e307;
  const exp = x => {
    x = +x; let hx = hiw(x) >>> 0; const xsb = hx >>> 31; hx &= 0x7fffffff;
    let hi = 0, lo = 0, k = 0;
    if (hx >= 0x40862e42) {
      if (hx >= 0x7ff00000) { if (x !== x) return NaN; return xsb === 0 ? x : 0 }
      if (x > o_threshold) return Infinity;
      if (x < u_threshold) return 0;
    }
    if (hx > 0x3fd62e42) {
      if (hx < 0x3ff0a2b2) { if (x === 1) return Math.E; hi = x - (xsb ? -ln2_hi : ln2_hi); lo = xsb ? -ln2_lo : ln2_lo; k = 1 - xsb - xsb }
      else { k = (invln2 * x + (xsb ? -0.5 : 0.5)) | 0; const t = k; hi = x - t * ln2_hi; lo = t * ln2_lo }
      x = hi - lo;
    } else if (hx < 0x3e300000) return 1 + x;
    const t = x * x, c = x - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
    if (k === 0) return 1 - ((x * c) / (c - 2) - x);
    const y = 1 - ((lo - (x * c) / (2 - c)) - hi);
    if (k >= -1021) { if (k === 1024) return y * 2 * two1023; return y * withHi(0, 0x3ff00000 + (k << 20)) }
    return y * withHi(0, 0x3ff00000 + ((k + 1000) << 20)) * twom1000;
  };
  Math.sin = sin; Math.cos = cos; Math.pow = pow; Math.hypot = hypot;
  Math.atan = atan; Math.atan2 = atan2; Math.log = log; Math.exp = exp;
})();
