/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* v3core.js: shared helpers: noise, the shape kit, and what every material has in common (snow, cloud shadows, warm light on the ground at night) */
'use strict';
(() => {
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
const sm = t => t * t * (3 - 2 * t);
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v };
const fbm = (x, y) => vn(x, y) * .55 + vn(x * 2.1 + 7, y * 2.1) * .3 + vn(x * 4.3, y * 4.3 + 3) * .15;
const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const C = new THREE.Color();
const lin = h => { C.set(h); return [C.r, C.g, C.b] };
const glsl = h => `vec3(${lin(h).map(v => v.toFixed(4)).join(',')})`;

/* everything the light and the weather need to know, shared by all materials */
const NT = (() => { const d = new Uint8Array(65536); let s = 1234567; for (let i = 0; i < 65536; i++) { s = Math.imul(s ^ s >>> 15, 2246822519) + 1013904223 | 0; d[i] = (s >>> 11) & 255 } const t = new THREE.DataTexture(d, 256, 256, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t })();
const U = { uNoise: { value: NT }, uTime: { value: 0 }, uNight: { value: 0 }, uSnow: { value: 0 }, uCloud: { value: .5 }, uWet: { value: 0 }, uLight: { value: null }, uSize: { value: new THREE.Vector2(1, 1) }, uSky: { value: new THREE.Color('#9cc4d8') }, uHour: { value: 9 }, uGrow: { value: 1 }, uSeen: { value: null }, uMist: { value: new THREE.Color('#aeb8bd') } };
const NOISE = `
uniform float uTime,uNight,uSnow,uCloud,uWet,uHour;uniform sampler2D uLight,uNoise,uSeen;uniform vec2 uSize;uniform vec3 uSky,uMist;varying vec3 vW;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vns(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(uNoise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}
float vnp(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vns(p)*.55+vns(p*2.1+7.)*.3+vns(p*4.3+3.)*.15;}
float cloudAt(vec2 p){vec2 q=p*.028+vec2(uTime*.012,uTime*.005);return smoothstep(.5,.72,vns(q)*.68+vns(q*2.3+7.)*.32)*uCloud;}`;
/* what weather and use do to walls and roofs: streaks, dirt near the ground, moss, bleached patches */
const WORN = `{vec3 wf=normalize(cross(dFdx(vW),dFdy(vW)));float age=smoothstep(.2,.8,vns(vW.xz*.31+4.))*.7+.35,side=1.-smoothstep(.2,.5,abs(wf.y));vec2 q=vec2(vW.x+vW.z*1.1,vW.y);float st=smoothstep(.42,.85,fb(vec2(q.x*5.,q.y*.9)))*side,bl=fb(vW.xz*2.3+vW.y*1.7);diffuseColor.rgb*=mix(1.,.7,st*age);diffuseColor.rgb*=.86+.26*bl;float foot=side*smoothstep(.95,.5,vW.y+(bl-.5)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.095,.055),foot*.42*age);float rf=smoothstep(.35,.6,abs(wf.y))*smoothstep(.9,1.1,vW.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.15,.045),rf*smoothstep(.55,.78,fb(vW.xz*1.6+9.))*.55*age);diffuseColor.rgb*=1.-.12*rf*vns(vW.xz*9.);}`;
function dress(m, o = {}) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;uniform float uTime;${o.vHead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vMain || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}${o.fHead || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.fColor || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.fRough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.fNormal || ''}
{vec3 wn=inverseTransformDirection(normal,viewMatrix);float sn=uSnow*smoothstep(.3,.6,wn.y+(vns(vW.xz*3.)-.5)*.2)*${o.noSnow ? '0.' : o.snow || '1.'};if(sn>.003){float sl=smoothstep(.5,1.3,vW.y),wd=fb(vW.xz*.42+3.),pt=mix(1.,smoothstep(.12,.34,fb(vW.xz*1.1+vW.y*.4+11.)),sl*.7);sn*=pt;vec3 sc=mix(vec3(.4,.52,.78),vec3(.68,.74,.84),smoothstep(.22,.74,wd+(vns(vW.xz*5.)-.5)*.14));sc*=.95+.07*vns(vW.xz*17.);diffuseColor.rgb=mix(diffuseColor.rgb,sc,sn*.95);}diffuseColor.rgb*=1.-.42*cloudAt(vW.xz)*(1.-uNight);diffuseColor.rgb*=1.-.3*uWet;float gn=clamp((diffuseColor.g-max(diffuseColor.r,diffuseColor.b))*5.,0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.55,.15))*vec3(.72,.92,1.02),uNight*.62*gn);}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*texture2D(uLight,vW.xz/uSize).rgb*uNight*2.1*exp(-max(0.,vW.y-.4)*.62);${o.fEmit || ''}`).replace('#include <fog_fragment>', '').replace('#include <tonemapping_fragment>', '{float ms=texture2D(uSeen,vW.xz/uSize).r;if(ms>.003){float mn=vns(vW.xz*.35+vec2(uTime*.05,0.))*.6+vns(vW.xz*1.1-uTime*.04)*.4;ms=smoothstep(.3,.95,ms+(mn-.5)*.3*step(.02,ms)*step(ms,.98));gl_FragColor.rgb=mix(gl_FragColor.rgb,uMist*(.72+.2*mn),ms);}}'+(o.fEnd||'')+'\n#ifdef USE_FOG\n{vec3 fc=mix(pow((fogColor+.055)/1.055,vec3(2.4)),fogColor/12.92,vec3(lessThanEqual(fogColor,vec3(.04045))));gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,smoothstep(fogNear,fogFar,vFogDepth));}\n#endif\n#include <tonemapping_fragment>');
  };
  m.customProgramCacheKey = () => o.key || 'dress'; return m;
}
const mat = (p = {}, o) => dress(p.roughness ? new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, ...p }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...p }), o);

/* ---------- the shape kit: many small shapes in one model ---------- */
function kit() {
  const p = [], c = [], t = []; let tag = null; const put = (v, k, s) => { p.push(v[0], v[1], v[2]); const q = Array.isArray(k) ? k : (cache[k] || (cache[k] = lin(k))); c.push(q[0] * s, q[1] * s, q[2] * s); if (tag) t.push(tag[0], tag[1]) };
  const K = {
    n: () => p.length / 9, tag(a, b) { tag = [a, b] },
    tri(a, b, d, k, s = 1, s2 = s, s3 = s) { put(a, k, s); put(b, k, s2); put(d, k, s3) },
    quad(a, b, d, e, k, lo = 1, hi = 1) { put(a, k, lo); put(b, k, lo); put(d, k, hi); put(a, k, lo); put(d, k, hi); put(e, k, hi) },
    box(x, y, z, w, h, d, k, top, lo = .8) { const X = x + w, Y = y + h, Z = z + d; K.quad([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], k, lo); K.quad([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], k, lo); K.quad([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], k, lo); K.quad([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], k, lo); K.quad([x, Y, Z], [X, Y, Z], [X, Y, z], [x, Y, z], top || k) },
    /* a sloping roof side laid in rows of tiles: a, b along the eaves, d, e along the ridge */
    slope(a, b, d, e, k, rows = 6, cols = 9, th = .017, jit = .16) {
      const L = (u, v, w) => u.map((q, i) => q + (v[i] - q) * w), U1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], V1 = [e[0] - a[0], e[1] - a[1], e[2] - a[2]]; let N = [U1[1] * V1[2] - U1[2] * V1[1], U1[2] * V1[0] - U1[0] * V1[2], U1[0] * V1[1] - U1[1] * V1[0]]; const l = Math.hypot(...N) || 1; N = N.map(v => v / l * th);
      const add = q => [q[0] + N[0], q[1] + N[1], q[2] + N[2]];
      K.quad(a, b, d, e, k, .6, .6);
      for (let i = 0; i < rows; i++) { const l0 = L(a, e, i / rows), r0 = L(b, d, i / rows), l1 = L(a, e, (i + 1) / rows), r1 = L(b, d, (i + 1) / rows); for (let j = 0; j < cols; j++) { const s = 1 - jit / 2 + h2(i * 7 + a[0] * 3.1, j * 5 + a[2] * 1.7) * jit, A = add(L(l0, r0, j / cols)), B = add(L(l0, r0, (j + 1) / cols)), D = L(l1, r1, (j + 1) / cols), E = L(l1, r1, j / cols); K.quad(A, B, D, E, k, s, s * .9) } K.quad(l0, r0, add(r0), add(l0), k, .55, .6) }
    },
    gable(x, y, z, w, h, d, k, wall, o = {}) { // ridge along x, or along z with o.turn
      const v = o.over ?? .14, dr = v * h / ((o.turn ? w : d) / 2), R = [o.rows || 6, o.cols || 9, o.th || .017, o.jit ?? .16], X = x + w, Z = z + d, Y = y + h;
      if (!o.turn) { const m = z + d / 2; K.slope([x - v, y - dr, Z + v], [X + v, y - dr, Z + v], [X + v, Y, m], [x - v, Y, m], k, ...R); K.slope([X + v, y - dr, z - v], [x - v, y - dr, z - v], [x - v, Y, m], [X + v, Y, m], k, ...R); for (const [q, s] of [[X, 1], [x, -1]]) { s > 0 ? K.tri([q, y, Z], [q, y, z], [q, Y - .03, m], wall) : K.tri([q, y, z], [q, y, Z], [q, Y - .03, m], wall) } K.box(x - v, Y - .02, m - .035, w + 2 * v, .06, .07, o.ridge || k, null, 1); K.quad([x - v, y - dr, z - v], [x - v, y - dr, Z + v], [x - v, Y, m], [x - v, Y, m], k, .5, .5); K.quad([X + v, y - dr, Z + v], [X + v, y - dr, z - v], [X + v, Y, m], [X + v, Y, m], k, .5, .5) }
      else { const m = x + w / 2; K.slope([X + v, y - dr, Z + v], [X + v, y - dr, z - v], [m, Y, z - v], [m, Y, Z + v], k, ...R); K.slope([x - v, y - dr, z - v], [x - v, y - dr, Z + v], [m, Y, Z + v], [m, Y, z - v], k, ...R); K.tri([x, y, Z], [X, y, Z], [m, Y - .03, Z], wall); K.tri([X, y, z], [x, y, z], [m, Y - .03, z], wall); K.box(m - .035, Y - .02, z - v, .07, .06, d + 2 * v, o.ridge || k, null, 1) }
    },
    hip(x, y, z, w, h, d, k, o = {}) { const v = o.over ?? .12, x0 = x - v, X = x + w + v, z0 = z - v, Z = z + d + v, i = Math.min(X - x0, Z - z0) / 2 * (o.flat || .96), Y = y + h, R = [o.rows || 6, o.cols || 9, o.th || .009], q = (a, b) => [a, Y, b]; K.slope([x0, y, Z], [X, y, Z], q(X - i, Z - i), q(x0 + i, Z - i), k, ...R); K.slope([X, y, z0], [x0, y, z0], q(x0 + i, z0 + i), q(X - i, z0 + i), k, ...R); K.slope([X, y, Z], [X, y, z0], q(X - i, z0 + i), q(X - i, Z - i), k, ...R); K.slope([x0, y, z0], [x0, y, Z], q(x0 + i, Z - i), q(x0 + i, z0 + i), k, ...R); K.quad(q(x0 + i, Z - i), q(X - i, Z - i), q(X - i, z0 + i), q(x0 + i, z0 + i), k); K.quad([x0, y, z0], [X, y, z0], [X, y, Z], [x0, y, Z], k, .5, .5) },
    cyl(x, y, z, r, h, k, r2 = r, n = 10, top, lo = .82) { for (let i = 0; i < n; i++) { const a = i / n * 6.28318, b = (i + 1) / n * 6.28318, A = [Math.cos(a), Math.sin(a)], B = [Math.cos(b), Math.sin(b)], q = (t, R, Y) => [x + t[0] * R, Y, z + t[1] * R]; if (r2) K.quad(q(B, r, y), q(A, r, y), q(A, r2, y + h), q(B, r2, y + h), k, lo); else K.tri(q(B, r, y), q(A, r, y), [x, y + h, z], k, lo, lo, 1); if (r2) K.tri([x, y + h, z], q(B, r2, y + h), q(A, r2, y + h), top || k) } },
    beam(a, b, w, k) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), u = Math.abs(dy) > .9 * l ? [1, 0, 0] : [0, 1, 0], d = [dx / l, dy / l, dz / l], s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], sl = Math.hypot(...s), S = s.map(v => v / sl * w / 2), T = [S[1] * d[2] - S[2] * d[1], S[2] * d[0] - S[0] * d[2], S[0] * d[1] - S[1] * d[0]], P = (q, i, j) => [q[0] + S[0] * i + T[0] * j, q[1] + S[1] * i + T[1] * j, q[2] + S[2] * i + T[2] * j]; for (const [i, j, m, n] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) { K.quad(P(a, i, j), P(a, m, n), P(b, m, n), P(b, i, j), k); K.quad(P(a, m, n), P(a, i, j), P(b, i, j), P(b, m, n), k) } },
    /* a lumpy ball: light on top, dark below */
    ball(x, y, z, r, k, sq = .85, seed = 1, det = 1) { const g = new THREE.IcosahedronGeometry(1, det).attributes.position; for (let i = 0; i < g.count; i += 3) { const v = [0, 1, 2].map(j => { const a = g.getX(i + j), b = g.getY(i + j), d = g.getZ(i + j), q = r * (.86 + .28 * h2(a * 3.3 + seed + b * 9.1, d * 4.7 + seed)); return [x + a * q, y + b * q * sq, z + d * q, b] }); const s = v.map(q => .72 + .34 * (q[3] * .5 + .5) + (h2(i, seed) - .5) * .08); K.tri(v[0], v[1], v[2], k, s[0], s[1], s[2]) } },
    geo() { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); if (tag) G.setAttribute('tag', new THREE.Float32BufferAttribute(t, 2)); G.computeVertexNormals(); return G }
  }; const cache = {}; return K;
}
/* walls with rows of windows, for tall buildings: uv counts windows across and floors up */
function facade() {
  const p = [], c = [], u = [], e = [], gl = [], mem = {}, LN = h => mem[h] || (mem[h] = lin(h)), pal = k => typeof k === 'string' ? [LN(k), LN(k).map(v => v * .5)] : [LN(k.f), LN(k.g)]; const F = {
    n: () => p.length / 9,
    wall(a, b, d, f, nu, nv, k, seed, kind, u0 = 0, v0 = 0) { const [q, qg] = pal(k), P = [a, b, d, a, d, f], T = [[u0, v0], [u0 + nu, v0], [u0 + nu, v0 + nv], [u0, v0], [u0 + nu, v0 + nv], [u0, v0 + nv]]; for (let i = 0; i < 6; i++) { p.push(...P[i]); c.push(...q); gl.push(...qg); u.push(...T[i]); e.push(seed, kind) } },
    block(x, y, z, w, h, d, k, seed, kind, fl = .4, ww = .3) { const X = x + w, Y = y + h, Z = z + d, nv = Math.max(1, Math.round(h / fl)), a = Math.max(1, Math.round(w / ww)), b = Math.max(1, Math.round(d / ww)); F.wall([x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], a, nv, k, seed, kind); F.wall([X, y, z], [x, y, z], [x, Y, z], [X, Y, z], a, nv, k, seed + 1, kind); F.wall([X, y, Z], [X, y, z], [X, Y, z], [X, Y, Z], b, nv, k, seed + 2, kind); F.wall([x, y, z], [x, y, Z], [x, Y, Z], [x, Y, z], b, nv, k, seed + 3, kind) },
    /* a tower of any outline: rings of points, each ring may be turned and scaled */
    ring(cx, cz, y0, y1, pts0, pts1, k, seed, kind, fl = .4, per = 1) { const n = pts0.length, nv = Math.max(1, Math.round((y1 - y0) / fl)), v0 = Math.round(y0 / fl); for (let i = 0; i < n; i++) { const a = pts0[i], b = pts0[(i + 1) % n], d = pts1[(i + 1) % n], f = pts1[i]; F.wall([cx + b[0], y0, cz + b[1]], [cx + a[0], y0, cz + a[1]], [cx + f[0], y1, cz + f[1]], [cx + d[0], y1, cz + d[1]], per, nv, k, seed, kind, i * per, v0) } },
    geo() { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); G.setAttribute('fx', new THREE.Float32BufferAttribute(e, 2)); G.setAttribute('gcol', new THREE.Float32BufferAttribute(gl, 3)); G.computeVertexNormals(); return G }
  }; return F;
}
const facadeMat = () => dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: 0 }), {
  key: 'facade', vHead: 'attribute vec2 fx;attribute vec3 gcol;flat varying vec2 vFx;varying vec2 vG;varying vec3 vGl;', vMain: 'vFx=vec2(floor(fx.x),fx.y);vG=uv;vGl=gcol;', fHead: 'flat varying vec2 vFx;varying vec2 vG;varying vec3 vGl;float wMask,wLit;',
  fColor: `{vec2 f=fract(vG),id=floor(vG),fw=fwidth(vG);float k=floor(vFx.y+.5),far=smoothstep(.35,1.1,max(fw.x,fw.y));vec2 e=fw*.8;
#define BX(a,b) (smoothstep(a-e.x,a+e.x,f.x)*(1.-smoothstep(b-e.x,b+e.x,f.x)))
#define BY(a,b) (smoothstep(a-e.y,a+e.y,f.y)*(1.-smoothstep(b-e.y,b+e.y,f.y)))
float m,av,rim=1.;if(k<.5){m=BX(.24,.76)*BY(.28,.8);av=.27;rim=1.-.25*BX(.16,.84)*BY(.18,.28);}else if(k<1.5){m=BX(.045,.955)*BY(.1,1.02);av=.82;}else if(k<2.5){m=BY(.34,.88);av=.54;}else if(k<3.5){m=BX(.26,1.02)*(.35+.65*BY(.14,1.02));av=.66;rim=mix(.8,1.12,f.x*4.);}else if(k<4.5){m=BX(.09,.91)*BY(.2,.98);av=.64;}else if(k<5.5){m=BY(.16,1.02);av=.66;rim=1.05;}else if(k<6.5){vec2 q=vec2(vG.x*.5+vG.y*.25,vG.x*.5-vG.y*.25);vec2 l=abs(fract(q)-.5);float w=fwidth(q.x);m=1.-max(1.-smoothstep(.05,.05+w*1.5,l.x),1.-smoothstep(.05,.05+w*1.5,l.y));av=.8;m*=mix(.86,1.,BY(.1,1.02));}else if(k>7.5){m=BX(.04,.96)*BY(.04,.98);av=.85;}else{m=BX(.3,.72)*BY(.2,.82);av=.24;rim=mix(1.12,.84,smoothstep(.1,.3,abs(f.x-.5)));}
wMask=mix(m,av,far);float late=uHour>22.5||uHour<5.?.14:.36;wLit=mix(step(1.-late,h21(id+vFx.x*3.)),late*.8,far);
vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-abs(V.y)*.5,2.);vec3 glass=vGl*(.8+.4*h21(id+3.));float cl=smoothstep(.35,.75,fb(vec2(vW.x+vW.z,vW.y*.8)*.22+vFx.x));glass=mix(glass,uSky*(.55+.55*cl),(.1+.34*fr)*(1.-uNight*.6));
if(k<7.5){float dp=1.-far;glass*=1.-dp*.5*smoothstep(.62,1.,f.y)*(k<.5||k>6.5?smoothstep(.6,.8,f.y):.8);float sl=fract((f.x+id.x)*.31+(f.y+id.y)*.13+h21(vec2(vFx.x,1.))*3.+dot(cameraPosition.xz,vec2(.013,.017)));glass+=uSky*dp*.13*smoothstep(.0,.06,sl)*smoothstep(.34,.24,sl)*(1.-uNight);if(k<.5){float in1=BX(.275,.725)*BY(.32,.77);glass=mix(diffuseColor.rgb*.42,glass,mix(1.,in1,dp));glass=mix(glass,diffuseColor.rgb*1.12,dp*(1.-smoothstep(.012,.012+e.x,abs(f.x-.5)))*.8);}}
if(k>4.5&&k<5.5){float rl=BY(.16,.44);glass=mix(glass*.72,mix(glass,vec3(.75,.82,.85),.45),rl*(1.-far*.5));glass=mix(glass,diffuseColor.rgb*.8,step(.93,fract(vG.x*.5))*(1.-far));}
vec3 fc=diffuseColor.rgb*mix(rim,1.,far)*(.93+.12*fb(vW.xz*1.3+vW.y*.7));diffuseColor.rgb=mix(fc,glass,wMask)*mix(.7,1.,smoothstep(.3,2.6,vW.y));}`,
  fRough: 'roughnessFactor=mix(.85,.18,wMask);', fEmit: `{float k=floor(vFx.y+.5);vec2 id=floor(vG),f=fract(vG);float far=smoothstep(.35,1.1,max(fwidth(vG.x),fwidth(vG.y)));bool home=k<.5||(k>4.5&&k<5.5)||k>6.5;/* every building has its own evening: how full it is (o), and lights go out as the night goes on (hf) */ float o=h21(vec2(vFx.x*1.7,11.)),hf=uHour<12.?mix(.3,.55,smoothstep(4.,6.5,uHour)):1.-.68*smoothstep(20.5,24.,uHour);o=o<.14?.12:.35+.75*o;if(k>1.5&&k<2.5||k>4.5&&k<5.5)id.x=floor(vG.x*2.);float hs=h21(id+vFx.x*3.),fl=h21(vec2(floor(id.x/(3.+floor(h21(vec2(vFx.x,id.y))*4.))),id.y)+vFx.x*2.),grp=h21(vec2(floor(id.x*.34+vFx.x),floor(id.y*.5)+vFx.x*3.)),on=home?step(1.-.6*hf*o*smoothstep(.2,.8,grp),hs):step(1.-.36*hf*o,fl)*step(.2,hs);
float br=home?.12+.95*pow(h21(id+9.),2.8):.1+.42*pow(h21(vec2(id.y,vFx.x)),2.4)+.12*hs;vec3 lc=home?mix(vec3(1.,.52,.18),vec3(1.,.74,.42),h21(id+5.)):mix(vec3(1.,.7,.38),vec3(.72,.86,1.),step(.62,h21(vec2(vFx.x,3.))));float ceil_=mix(.55,1.35,smoothstep(.35,.95,f.y)),mull=home?1.:mix(.72,1.,step(.1,abs(fract(f.x*2.)-.5)));
if(k>7.5){on=step(.62,h21(vec2(vFx.x,7.)));br=.16;lc=vec3(1.,.8,.52);ceil_=1.;}totalEmissiveRadiance+=lc*wMask*uNight*mix(on*br*ceil_*mull,.125*hf*o,far)*1.05;}`
});
Object.assign(V3D, { h2, vn, fbm, rng, lin, glsl, U, NOISE, WORN, dress, mat, kit, facade, facadeMat });
})();
