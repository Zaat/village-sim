/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* v3land.js: the land, the sea, the sky, clouds and weather */
'use strict';
(() => {
const { h2, vn, fbm, U, NOISE, dress, glsl, makeStreets, STREET, STREET_HEAD } = V3D;
const tex = (d, w, h, f) => { const t = new THREE.DataTexture(d, w, h, f); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t };
/* Everything about the ground that follows from the live village, worked out in small steps (each `yield` is a place to
   stop until the next picture). V: what view3d.js copied from the world. Nothing here touches the screen. */
function* blurG(a, w, h, r, n = 2) {
  let b = new Float32Array(a.length), row = 0;
  for (let k = 0; k < n; k++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)] } if ((++row & 63) === 0) yield }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x] } if ((++row & 63) === 0) yield }
  } return a;
}
const R = 2;       // height points to a tile
function* landData(V) {
  const { W, H, terr, road } = V, N = W * H, w2 = W * R + 1, h2_ = H * R + 1, at = (a, x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : a[y * W + x];
  const kind = new Uint8Array(N), park = new Uint8Array(N), L = { W, H, R, w2, at, terr, road, kind, park, city: V.city, S: null };
  for (const [t, x, y, w, h] of V.b) for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) { if (t === 'park') park[j * W + i] = 1; else kind[j * W + i] = t === 'farm' ? 2 : t === 'plaza' ? 3 : 1 }
  /* lone paving stones in the grass are really paths of trodden earth */
  { const seen = new Uint8Array(N); for (let i = 0; i < N; i++) if (road[i] && !seen[i]) { const q = [i]; seen[i] = 1; for (let k = 0; k < q.length; k++) { const x = q[k] % W, y = (q[k] / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(road, x + a, y + b) && !seen[(y + b) * W + x + a]) { seen[(y + b) * W + x + a] = 1; q.push((y + b) * W + x + a) } } if (q.length < 14) for (const k of q) road[k] = 1 } } yield;
  if (L.city) yield* makeStreets(V, L);
  const built = i => kind[i] || road[i] || park[i];
  /* how far a tile lies inside rock, or inside open country */
  const inside = function* (test, max) { const d = new Float32Array(N); for (let i = 0; i < N; i++) d[i] = test(i) ? max : 0; for (let p = 0; p < 2; p++) for (let q = 0; q < N; q++) { const i = p ? N - 1 - q : q; if ((q & 4095) === 4095) yield; if (!d[i]) continue; const x = i % W, y = (i / W) | 0, s = p ? 1 : -1; let v = d[i]; if (x + s >= 0 && x + s < W) v = Math.min(v, d[i + s] + 1); if (y + s >= 0 && y + s < H) { v = Math.min(v, d[i + s * W] + 1); if (x > 0) v = Math.min(v, d[i + s * W - 1] + 1.41); if (x < W - 1) v = Math.min(v, d[i + s * W + 1] + 1.41) } d[i] = v } return d };
  const rockIn = yield* inside(i => terr[i] >= 4 && !built(i), 14), wild = yield* inside(i => !built(i) && terr[i] > 1, 10), peakIn = yield* inside(i => terr[i] === 5 && !built(i), 30); L.wild = wild;
  const lerp2 = (d, x, y) => { x = Math.max(0, Math.min(W - 1.001, x - .5)); y = Math.max(0, Math.min(H - 1.001, y - .5)); const i = x | 0, j = y | 0, u = x - i, v = y - j, k = j * W + i; return (d[k] * (1 - u) + d[k + 1] * u) * (1 - v) + (d[k + W] * (1 - u) + d[k + W + 1] * u) * v };
  /* heights, two points to a tile. A brook (a ford) is a shallow dip */
  const base = new Float32Array(w2 * h2_), hard = new Float32Array(w2 * h2_);
  for (let y = 0; y < h2_; y++) { for (let x = 0; x < w2; x++) { const X = Math.min(W - 1, x / R | 0), Y = Math.min(H - 1, y / R | 0), i = Y * W + X, t = terr[i], b = built(i), k = y * w2 + x; hard[k] = b && t > 1 ? 1 : 0; base[k] = b && t > 1 ? .45 : t === 0 ? -1.9 : t === 1 ? (V.ford[i] ? -.35 : -.5) : t === 2 ? .2 : .5 } if ((y & 31) === 31) yield }
  const soft = yield* blurG(base.slice(), w2, h2_, 4, 2); yield* blurG(base, w2, h2_, 1, 2); yield* blurG(hard, w2, h2_, 1, 1); for (let k = 0; k < base.length; k++) if (base[k] < -.12) base[k] = Math.min(-.12, base[k] * .3 + soft[k] * .7);
  yield; const hh = L.hh = base; for (let y = 0; y < h2_; y++) { for (let x = 0; x < w2; x++) { const k = y * w2 + x, X = Math.min(W - 1, x / R | 0), Y = Math.min(H - 1, y / R | 0), i = Y * W + X, gx = x / R, gy = y / R; let v = hh[k];
    if (v > .1 && hard[k] < 1) { const wd = Math.min(1, Math.max(0, wild[i] - 1.5) / 6), rk = Math.max(0, lerp2(rockIn, gx, gy) - .5), pk = Math.max(0, lerp2(peakIn, gx, gy) - .5); if (wd > 0) v += wd * wd * (fbm(gx * .11, gy * .11) * 1.7 - .3) + wd * .1 * (vn(gx * .9, gy * .9) - .5); if (rk > 0) v += Math.pow(rk, .85) * .42 * (.55 + vn(gx * .45, gy * .45) * .9); if (pk > 0) { const rg = 1 - Math.abs(vn(gx * .16, gy * .16) * 2 - 1), r2 = 1 - Math.abs(vn(gx * .4 + 9, gy * .4) * 2 - 1), r3 = 1 - Math.abs(vn(gx * .95 + 3, gy * .95) * 2 - 1); v += Math.pow(pk, 1.05) * (.25 + rg * .7 + r2 * .27 + r3 * .13) * .7 } v = Math.max(v, .1) }
    hh[k] = v * (1 - hard[k]) + Math.max(.45, Math.min(v, .5)) * hard[k]; const e = Math.min(gx, gy, W - gx, H - gy); if (e < 7) hh[k] = Math.min(hh[k], -1.9 + (hh[k] + 1.9) * Math.pow(Math.max(0, e - vn(gx * .4, gy * .4) * 1.5) / 7, .7)) } if ((y & 7) === 7) yield }
  /* craters, pits and basins */
  for (const q of V.dents) { const rx = q.rx, ry = q.ry, m = 1.35; for (let y = Math.max(0, (q.y - ry * m) * R | 0); y <= Math.min(h2_ - 1, (q.y + ry * m) * R); y++) for (let x = Math.max(0, (q.x - rx * m) * R | 0); x <= Math.min(w2 - 1, (q.x + rx * m) * R); x++) { const d = Math.hypot((x / R - q.x) / rx, (y / R - q.y) / ry), k = y * w2 + x; if (d < 1) hh[k] = q.flat ? q.lv : Math.min(hh[k], q.lv + (Math.max(q.lv, hh[k]) - q.lv) * d * d); else if (d < m && hh[k] > .1) { const u = (m - d) / (m - 1); if (q.rim) hh[k] += q.rim * Math.sin(u * Math.PI) * (.7 + .6 * h2(x, y)); if (q.flat) hh[k] += (q.lv - hh[k]) * u * u } } } yield;
  L.hAt = (x, y) => { const a = Math.min(w2 - 1.001, Math.max(0, x * R)), b = Math.min(h2_ - 1.001, Math.max(0, y * R)), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * w2 + i; return (hh[k] * (1 - u) + hh[k + 1] * u) * (1 - v) + (hh[k + w2] * (1 - u) + hh[k + w2 + 1] * u) * v };
  for (const b of V.b) { const [t, x, y, w, h] = b; let m = -9; for (const [i, j] of [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2]]) m = Math.max(m, L.hAt(x + i, y + j)); b.base = t === 'dock' ? .34 : Math.max(.3, m) }
  yield;
  /* what covers the ground, as soft maps for the shader */
  const A = new Uint8Array(N * 4), B = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const t = terr[i], r = road[i], k = kind[i], q = i * 4; if (k === 2) A[q + 3] = 255; else if (k === 3) B[q + 3] = 255; else if (L.S && L.S.verge[i]) B[q] = 95; else if (r === 1) B[q] = 255; else if (r === 2) B[q + 1] = 255; else if (r > 2) B[q + 2] = 255; else if (k === 1) { if (L.city && L.S.core[i] > .8) B[q + 3] = 150; else B[q] = 120 } else if (t === 2) A[q] = 255; else if (t >= 4) A[q + 1] = 255; else if (t <= 1) { A[q] = 160; A[q + 2] = t ? 90 : 255 } }
  for (const q of V.dents) if (!q.flat) for (let y = Math.max(0, q.y - q.ry | 0); y < Math.min(H, q.y + q.ry + 1); y++) for (let x = Math.max(0, q.x - q.rx | 0); x < Math.min(W, q.x + q.rx + 1); x++) { const i = y * W + x; if (Math.hypot(x + .5 - q.x, y + .5 - q.y) < q.rx && !kind[i] && !road[i]) { A[i * 4 + 1] = 0; B[i * 4] = 220 } }
  const Q = 4, fw = W * Q, fh = H * Q, foot = new Float32Array(fw * fh); for (const [t, x, y, w, h] of V.b) if (t !== 'farm' && t !== 'plaza' && t !== 'dock' && t !== 'park') for (let j = y * Q + 1; j < (y + h) * Q - 1; j++) for (let i = x * Q + 1; i < (x + w) * Q - 1; i++) if (i >= 0 && j >= 0 && i < fw && j < fh) foot[j * fw + i] = 1;
  yield; const f1 = yield* blurG(foot.slice(), fw, fh, 1, 2), f2 = yield* blurG(foot, fw, fh, 3, 2), FD = new Uint8Array(fw * fh * 4); for (let i = 0; i < fw * fh; i++) { FD[i * 4] = f1[i] * 255; FD[i * 4 + 1] = Math.min(1, f2[i] * 1.3) * 255; if ((i & 131071) === 131071) yield }
  const HD = new Uint8Array(w2 * h2_ * 4); for (let i = 0; i < w2 * h2_; i++) HD[i * 4] = Math.max(0, Math.min(255, (hh[i] + 2) / 3 * 255));
  L.maps = { A: [A, W, H], B: [B, W, H], F: [FD, fw, fh], H: [HD, w2, h2_] }; if (L.S) L.maps.S = [L.S.T, W, H]; return L;
}

/* the ground as squares of land; only a square whose heights changed is made again */
const CH = 48;
function groundSquare(L, cx, cy) {
  const { hh, w2, W, H } = L, x0 = cx * CH * R, y0 = cy * CH * R, x1 = Math.min(W * R, x0 + CH * R), y1 = Math.min(H * R, y0 + CH * R), n = x1 - x0 + 1, pos = [], nor = [], idx = [], id = new Int32Array(n * (y1 - y0 + 1)).fill(-1), top = W * R, bot = H * R;
  const v = (x, y) => { const q = (y - y0) * n + x - x0; if (id[q] < 0) { id[q] = pos.length / 3; const k = y * w2 + x, a = hh[y * w2 + Math.max(0, x - 1)], b = hh[y * w2 + Math.min(top, x + 1)], c = hh[Math.max(0, y - 1) * w2 + x], d = hh[Math.min(bot, y + 1) * w2 + x], nx = (a - b) * R / 2, nz = (c - d) * R / 2, l = Math.hypot(nx, 1, nz); pos.push(x / R, hh[k], y / R); nor.push(nx / l, 1 / l, nz / l) } return id[q] };
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = y * w2 + x; if (hh[k] < -1.88 && hh[k + 1] < -1.88 && hh[k + w2] < -1.88 && hh[k + w2 + 1] < -1.88) continue; const a = v(x, y), b = v(x + 1, y), c = v(x + 1, y + 1), d = v(x, y + 1); if ((x + y) & 1) idx.push(a, d, c, a, c, b); else idx.push(a, d, b, b, d, c) }
  if (!idx.length) return null; const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setIndex(idx); G.computeBoundingSphere(); return G;
}
const put = (t, [d, w, h]) => { if (t && t.image.width === w && t.image.height === h) { t.image.data.set(d); t.needsUpdate = true; return t } if (t) t.dispose(); return tex(d, w, h, THREE.RGBAFormat) };
/* the parts that stay: materials, sea, sea floor, and the squares of ground. set(D) takes over a new state of the land */
function makeLand(W, H) {
  const L = { W, H, ground: new THREE.Group(), sq: new Map() }, u = { tA: { value: null }, tB: { value: null }, tF: { value: null }, uCity: { value: 0 }, tS: { value: null } };
  const c = glsl, gm = dress(new THREE.MeshStandardMaterial({ roughness: 1 }), {
    key: 'land', snow: '(1.-gTar*(.62+.3*vns(vW.xz*2.)))*(1.-gPath*(.5+.35*vns(vW.xz*3.1)))*smoothstep(-.03,.09,vW.y)', uniforms: u, vHead: 'varying vec3 vN;uniform sampler2D uSeen;uniform vec2 uSize;', vMain: 'vN=normal;{float un=smoothstep(.35,.95,texture2D(uSeen,position.xz/uSize).r);transformed.y=mix(transformed.y,min(transformed.y,.55),un);}' /* hills nobody has seen do not rise above the mist */, fHead: `varying vec3 vN;uniform sampler2D tA,tB,tF;uniform float uCity;float vor(vec2 p,out float id){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 o=vec2(h21(i+g),h21(i+g+17.))*.7+.15;float d=length(g+o-f);if(d<a){b=a;a=d;id=h21(i+g+5.);}else if(d<b)b=d;}return b-a;}float gRough,gStreet,gRock,gPath;${STREET_HEAD}`,
    fColor: `gStreet=0.;gRock=0.;gPath=0.;{vec2 p=vW.xz;float px=max(length(dFdx(p)),length(dFdy(p))),near=1.-smoothstep(.03,.16,px),mid=1.-smoothstep(.1,.5,px);
vec2 wa=vec2(vns(p*1.3),vns(p*1.3+31.))-.5,wb=vec2(vns(p*5.),vns(p*5.+31.))-.5;vec4 a=texture2D(tA,(p+wa*1.1+wb*.25)/uSize),b=texture2D(tB,(p+wb*.12)/uSize),af=texture2D(tA,(p+wb*.05)/uSize),f=texture2D(tF,p/uSize);
float n1=fb(p*.35),n2=fb(p*1.7+9.),n3=vns(p*11.),n4=vns(p*31.);float up=normalize(vN).y;
vec3 g=mix(${c('#5f8439')},${c('#82a04a')},smoothstep(.25,.75,n1));g=mix(g,${c('#9da75c')},smoothstep(.55,.85,n2)*.45);g*=.86+.28*mix(.5,n3,mid);g*=.9+.2*mix(.5,n4,near);g=mix(g,${c('#8b7a4a')},smoothstep(.78,.9,vns(p*2.3+50.))*.35);
float cut=.5+(n2-.5)*.35;gRock=max(smoothstep(cut-.14,cut+.14,a.g),smoothstep(.72,.58,up)*step(.3,vW.y)*(1.-uCity*step(.5,streetAt(p).g)));vec3 k=g;if(gRock>.004){
vec3 an=abs(normalize(vN));vec2 side=an.x>an.z?vec2(p.y,vW.y):vec2(p.x,vW.y);float steep=smoothstep(.35,.75,1.-an.y);float st=mix(fb(p*.9+wa*.8),fb(side*vec2(.8,1.15)+wa*.6),steep);st=st*.7+.3*vns(vec2(side.x*.35+wa.x,vW.y*2.6+wa.y*1.5));vec3 rock=mix(${c('#6f6a60')},${c('#959085')},st);{float a=mix(fb(p*2.6),fb(side*2.4),steep);rock*=.7+.58*mix(.5,a,mid);}
vec3 earth=mix(${c('#66503a')},${c('#8b7350')},smoothstep(.25,.8,n2));earth*=.84+.32*mix(.5,n3,mid);earth*=.9+.2*mix(.5,n4,near);vec3 dry=mix(${c('#6f8a3c')},${c('#8f9a50')},smoothstep(.3,.7,vns(p*.8+20.)))*(.86+.28*mix(.5,n3,mid));float stone=max(smoothstep(.86,.74,up),smoothstep(2.6,3.8,vW.y+(n2-.5)*1.6));stone=max(stone,smoothstep(.76,.84,vns(p*1.9+40.))*.55);
rock=mix(mix(earth,dry,smoothstep(.3,.52,fb(p*.75+3.)+(n3-.5)*.2+(n4-.5)*.08)*smoothstep(.72,.9,up)),rock,stone);rock=mix(rock,vec3(.88,.91,.96),smoothstep(6.2,8.6,vW.y+n2*2.4+n3*.5)*smoothstep(.42,.66,up+(n2-.5)*.25));
k=mix(k,rock,gRock);}
vec3 sand=mix(${c('#e6d29a')},${c('#d3bb80')},n2);sand*=.95+.1*mix(.5,n4,near);sand*=mix(1.,.62,smoothstep(.12,-.06,vW.y));
vec3 bed=mix(${c('#b7ab7c')},${c('#4d7f8e')},smoothstep(-.2,-1.3,vW.y));
k=mix(k,sand,smoothstep(cut-.16,cut+.16,max(a.r,1.-smoothstep(.1,.24,vW.y))));k=mix(k,bed,smoothstep(.02,-.12,vW.y));
float man=max(max(b.r,b.g),max(b.b,b.a))+f.g;if(man>.02){vec3 dirt=mix(${c('#a98455')},${c('#c3a06c')},n2);dirt*=.9+.2*mix(.5,n3,mid);vec3 cob=vec3(0.);if(b.g>.3){float ci;float cv=vor(p*4.8+wb*.2,ci);cob=mix(${c('#8d8a84')},${c('#b3aea4')},ci)*mix(1.,mix(.62,1.,smoothstep(.04,.16,cv)),near*.9+.1);cob*=.92+.16*n1;}
vec2 tl=abs(fract(p*1.)-.5);vec3 lot=mix(${c('#a7a59f')},${c('#b9b6ae')},h21(floor(p)))*mix(1.,.86,near*step(.47,max(tl.x,tl.y)));vec3 asp=mix(${c('#4e5257')},${c('#5a5e62')},n3);asp=mix(asp,${c('#b5b2aa')},smoothstep(.1,.16,f.g));
vec3 plz=mix(${c('#c6b99f')},${c('#d9cdb4')},h21(floor(p*2.+vec2(floor(p.y*2.)*.5,0.))));vec2 pl=abs(fract(p*2.+vec2(floor(p.y*2.)*.5,0.))-.5);plz*=mix(1.,.84,near*step(.45,max(pl.x,pl.y)));
gPath=clamp(max(max(b.r*smoothstep(.55,.9,b.r),b.g),b.b),0.,1.);float ed=.5+(n3-.5)*.3;k=mix(k,dirt,smoothstep(ed-.2,ed+.2,b.r)*.95);k=mix(k,dirt*.93,(1.-uCity)*smoothstep(.12,.5,f.g)*.7*(1.-b.g));k=mix(k,cob,smoothstep(.42,.56,b.g+(n4-.5)*.08));k=mix(k,asp,smoothstep(.44,.54,b.b));k=mix(k,uCity>.5?lot:plz,smoothstep(.44,.56,uCity>.5?max(b.a*1.4,0.)*step(.2,b.a):b.a));
}if(uCity>.5&&streetAt(p).g+streetAt(p).b>.4)${STREET.replace('SIDE1', c('#aeaba3')).replace('SIDE2', c('#bfbbb2')).replace('TAR1', c('#3d4145')).replace('TAR2', c('#4b4f53'))}
float fm=smoothstep(.42,.58,af.a);if(fm>.004){float fr=sin(p.y*18.85+wb.x*.8);vec3 soil=mix(${c('#5b3b22')},${c('#87603a')},.5+.5*mix(0.,fr,mid))*(.88+.24*n3);k=mix(k,soil,fm);gPath=max(gPath,fm*.55*(.5+.5*fr*mid));}
k*=1.-.5*f.r;k*=1.-.2*f.g*(1.-uCity*.5);k=mix(k,vec3(dot(k,vec3(.3,.55,.15))),uWet*.3);diffuseColor.rgb=k;gRough=mix(1.,.3,uWet*max(gStreet,smoothstep(.4,.6,max(b.g,max(b.b,b.a)))));}`, fRough: 'roughnessFactor=gRough;', fNormal: '{float px=length(fwidth(vW.xz)),q=gRock*(1.-smoothstep(.06,.4,px));if(q>.02){vec2 s=vec2(vW.x+vW.y*.6,vW.z+vW.y*.6)*2.2;float e=.16,a=fb(s),bx=fb(s+vec2(e,0.)),bz=fb(s+vec2(0.,e));normal=normalize(normal+(viewMatrix*vec4((a-bx)*3.2*q,0.,(a-bz)*3.2*q,0.)).xyz);}}'
  });
  /* the sea: colour and foam follow the depth */
  const seaU = { tH: { value: null }, uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color('#fff') }, uDeep: { value: new THREE.Color('#1f5f8a') }, uShal: { value: new THREE.Color('#4fb7bd') } }; L.seaU = seaU;
  const sm = dress(new THREE.MeshStandardMaterial({ transparent: true, roughness: .2, metalness: 0 }), {
    key: 'sea', noSnow: true, uniforms: seaU, fEnd: '{vec3 q=cameraPosition-vW;float l=length(q),hz=smoothstep(45.,135.,l)*(1.-smoothstep(.12,.4,abs(q.y)/l));gl_FragColor.rgb=mix(gl_FragColor.rgb,uMist*1.12,hz*.88);}' /* far off, seen from low down, the sea fades into the haze */, fHead: 'uniform sampler2D tH;uniform vec3 uSunV,uSunC,uDeep,uShal;vec3 wN;float foam;float wv(vec2 p){float t=uTime;return vnp(p*.9+vec2(t*.35,t*.2))*.6+vnp(p*2.1+vec2(-t*.4,t*.3))*.3+vnp(p*5.+t*.6)*.12;}',
    fColor: `{vec2 p=vW.xz,q=p/uSize;float inb=step(0.,q.x)*step(0.,q.y)*step(q.x,1.)*step(q.y,1.);float d=mix(2.,2.-texture2D(tH,clamp(q,0.,1.)).r*3.,inb);float px=length(fwidth(p));float am=1.-smoothstep(.1,1.2,px);
float e=.12;float a=wv(p),bx=wv(p+vec2(e,0.)),bz=wv(p+vec2(0.,e));wN=normalize(vec3(-(bx-a)*1.1*am,1.,-(bz-a)*1.1*am));
float s=smoothstep(-.1,2.1,d+(fb(p*.35)-.5)*.6);diffuseColor.rgb=mix(uShal,uDeep,smoothstep(0.,.95,s+(fb(p*.12+uTime*.01)-.5)*.18));vec3 V=normalize(cameraPosition-vW);float fr=pow(1.-max(0.,dot(V,wN)),3.);diffuseColor.rgb=mix(diffuseColor.rgb,uSky,fr*.6);
float w=sin(d*16.-uTime*1.3+vns(p*1.2)*5.)*.5+.5;foam=smoothstep(.17,.02,d)*smoothstep(.45,.9,w+vns(p*7.+uTime*.3)*.35)+smoothstep(.1,.0,d)*.6;foam*=mix(.6,1.,am);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.95,.98,1.),clamp(foam,0.,.9));diffuseColor.a=clamp(mix(.38,.95,s)+foam*.6+fr*.3,0.,1.);}`,
    fNormal: 'normal=normalize((viewMatrix*vec4(wN,0.)).xyz);', fEmit: `{vec3 V=normalize(cameraPosition-vW);vec3 R=reflect(-V,wN);totalEmissiveRadiance+=uSunC*pow(max(0.,dot(R,uSunV)),220.)*1.6;
if(uNight>.4){vec2 h=normalize(cameraPosition.xz-vW.xz),sd=vec2(-h.y,h.x);float fl=clamp((1.-abs(V.y)),.25,1.);vec3 c=vec3(0.);float wt=0.;for(int i=0;i<9;i++){float k=.5+float(i)*(.75+float(i)*.2)*(.6+fl);vec2 q=vW.xz-h*k+sd*(wN.x*1.6+(vnp(vW.xz*1.7+vec2(uTime*.3,-uTime*.2))-.5)*.5);float a=exp(-k*.11);c+=texture2D(uLight,clamp(q/uSize,0.,1.)).rgb*a;wt+=a;}float rip=.35+.95*smoothstep(.35,.75,vnp(vW.xz*2.6+vec2(-uTime*.4,uTime*.5))*.6+vnp(vW.xz*6.+uTime*.5)*.4);totalEmissiveRadiance+=c/wt*rip*smoothstep(.45,.95,uNight)*1.5*(1.-foam*.6);}}`
  });
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), sm); sea.position.set(W / 2, 0, H / 2); sea.receiveShadow = true; L.sea = sea; L.seaM = sm;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), dress(new THREE.MeshStandardMaterial({ color: '#4d7f8e', roughness: 1 }), { key: 'floor', noSnow: true })); floor.position.set(W / 2, -1.92, H / 2); floor.renderOrder = 2; L.floor = floor;
  L.set = function* (D) { const old = L.hh; for (const k of ['terr', 'road', 'kind', 'park', 'wild', 'hh', 'hAt', 'at', 'city', 'S', 'w2', 'R']) L[k] = D[k]; const M = D.maps;
    u.tA.value = put(u.tA.value, M.A); u.tB.value = put(u.tB.value, M.B); yield; u.tF.value = put(u.tF.value, M.F); yield; seaU.tH.value = put(seaU.tH.value, M.H); u.uCity.value = D.city ? 1 : 0; u.tS.value = put(u.tS.value, M.S || [new Uint8Array(4), 1, 1]); u.tS.value.magFilter = u.tS.value.minFilter = THREE.NearestFilter;
    for (let cy = 0; cy * CH < H; cy++) for (let cx = 0; cx * CH < W; cx++) { const key = cy * 100 + cx; if (old) { let same = true; for (let y = Math.max(0, cy * CH * R - 1); same && y <= Math.min(H * R, (cy + 1) * CH * R + 1); y++) for (let x = Math.max(0, cx * CH * R - 1), e = Math.min(W * R, (cx + 1) * CH * R + 1); x <= e; x++) if (old[y * L.w2 + x] !== L.hh[y * L.w2 + x]) { same = false; break } if (same) continue }
      yield; const G = groundSquare(L, cx, cy); let m = L.sq.get(key); if (m) { m.geometry.dispose(); if (!G) { L.ground.remove(m); L.sq.delete(key); continue } m.geometry = G } else if (G) { m = new THREE.Mesh(G, gm); m.receiveShadow = m.castShadow = true; m.renderOrder = 1; L.sq.set(key, m); L.ground.add(m) } } };
  return L;
}

/* the mist over lands nobody has seen: a few thin sheets above each other make soft, slowly moving banks with a wide edge */
function makeMist(W, H) {
  const g = new THREE.Group(), u = { seen: U.uSeen, noise: U.uNoise, time: U.uTime, size: U.uSize, lo: { value: new THREE.Color() }, hi: { value: new THREE.Color() }, far: { value: new THREE.Color() }, near: { value: 130 }, end: { value: 560 } }, sheets = [], N = 6, geo = new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2);
  for (let i = 0; i < N; i++) { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...u, lv: { value: i / (N - 1) } }, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}', fragmentShader: `varying vec3 w;uniform sampler2D seen,noise;uniform vec2 size;uniform float time,lv,near,end;uniform vec3 lo,hi,far;float n(vec2 p){vec2 i=floor(p),f=p-i;return textureLod(noise,(i+f*f*(3.-2.*f)+.5)/256.,0.).r;}float fb(vec2 p){return n(p)*.52+n(p*2.1+7.)*.3+n(p*4.4+3.)*.18;}
void main(){float s=texture2D(seen,w.xz/size).r;if(s<.02)discard;vec2 p=w.xz*.11+vec2(time*.018,time*.007);float a=fb(p),e=fb(p*2.6-time*.012+9.),h=a*.68+e*.32;float cov=smoothstep(.16,.98,s);float d=smoothstep(lv*.5+.16,lv*.5+.46,h*(.42+.74*cov))*smoothstep(.02,.4,s);float l=clamp((a-fb(p+vec2(.16,.1)))*3.2+.5,0.,1.);vec3 c=mix(lo,hi,clamp(lv*.55+.45*l+(h-.5)*.35,0.,1.));float dist=length(cameraPosition-w);c=mix(c,far,smoothstep(near,end,dist));gl_FragColor=vec4(c,d*mix(.5,.36,lv));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.position.set(W / 2, .55 + i * .5, H / 2); m.frustumCulled = false; m.renderOrder = 4; g.add(m); sheets.push(m) }
  return { g, u, sheets(n) { const on = new Set(Array.from({ length: n }, (_, k) => Math.round(k * (N - 1) / Math.max(1, n - 1)))); sheets.forEach((m, i) => { m.visible = on.has(i) }) } };
}
/* light on the ground at night: painted once, one warm or cool pool for each lamp, window and fire */
function lightMap(L, lights) {
  const k = 4, c = document.createElement('canvas'); c.width = L.W * k; c.height = L.H * k; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
  for (const [x, z, r, col, a] of lights) { const G = g.createRadialGradient(x * k, z * k, 0, x * k, z * k, r * k); G.addColorStop(0, `rgba(${col},${a})`); G.addColorStop(.35, `rgba(${col},${a * .42})`); G.addColorStop(1, `rgba(${col},0)`); g.fillStyle = G; g.fillRect((x - r) * k, (z - r) * k, 2 * r * k, 2 * r * k) }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const softDot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'), G = q.createRadialGradient(32, 32, 1, 32, 32, 31); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.25, 'rgba(255,255,255,.55)'); G.addColorStop(.6, 'rgba(255,255,255,.14)'); G.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = G; q.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })();

/* the sky: a dome with sun, moon and stars; clouds as clusters of soft puffs */
function makeSky(small) {
  const u = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunD: { value: new THREE.Vector3(0, 1, 0) }, sunC: { value: new THREE.Color() }, moonD: { value: new THREE.Vector3(.45, .55, -.7).normalize() }, night: U.uNight, time: U.uTime, over: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1100, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunD,sunC,moonD;uniform float night,over,time;float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec3 v=normalize(d);float y=max(0.,v.y);vec3 c=mix(hor,top,pow(y,.55));float s=max(0.,dot(v,sunD));c+=sunC*(pow(s,900.)*4.+pow(s,24.)*.28+pow(s,5.)*.12)*(1.-over)*(1.-night);
float sk=smoothstep(.72,1.,night)*(1.-over)*smoothstep(.0,.2,v.y);if(sk>.01){float w=.0004+.62*length(fwidth(v));for(int i=0;i<2;i++){float n=i==0?70.:150.;vec3 q=v*n,g=floor(q);float r=h(g+float(i)*31.),lim=i==0?.972:.962;if(r>lim){vec3 o=vec3(h(g+1.),h(g+2.),h(g+3.))*.6+.2;float b=h(g+5.),ds=length(normalize(g+o)-v),z=w*(i==0?1.+.5*b:.8);float st=smoothstep(z*1.5,z*.35,ds)*(i==0?.45+1.1*b*b:.2+.5*b);c+=mix(vec3(1.,.86,.7),vec3(.78,.88,1.),h(g+7.))*st*sk*(.9+.1*sin(time*(1.5+2.*b)+b*40.));}}float mw=exp(-pow(dot(v,normalize(vec3(.62,.35,.7)))*3.4,2.));c+=vec3(.10,.12,.19)*mw*sk*.32;}float m=max(0.,dot(v,moonD));c+=vec3(.95,.96,.88)*(smoothstep(.9984,.9987,m)*(.86+.14*smoothstep(.2,.7,h(floor(v*60.))))+pow(m,60.)*.2)*night*(1.-over);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); dome.frustumCulled = false; dome.renderOrder = 3;
  const n = small ? 11 : 16, per = 11, off = [], q = []; for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) { const a = h2(i, k) * 6.28, r = h2(k, i + 9) * 9; off.push(Math.cos(a) * r * 1.7, h2(i + 4, k) * 2.6 - (r > 6 ? .4 : 0), Math.sin(a) * r * .8, 5.5 + h2(k + 2, i) * 5.5); q.push(i, k) }
  const g = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.setAttribute('position', pl.attributes.position); g.setAttribute('uv', pl.attributes.uv); g.setAttribute('off', new THREE.InstancedBufferAttribute(new Float32Array(off), 4)); g.setAttribute('cid', new THREE.InstancedBufferAttribute(new Float32Array(q), 2)); g.instanceCount = n * per;
  const cu = { t: { value: softDot }, time: U.uTime, col: { value: new THREE.Color('#fff') }, dark: { value: new THREE.Color('#ccd') }, amt: { value: 1 }, mid: { value: new THREE.Vector2(130, 100) } };
  const clouds = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: cu, vertexShader: `attribute vec4 off;attribute vec2 cid;varying vec2 u;varying float a,s;uniform float time;uniform vec2 mid;float r(float x){return fract(sin(x*91.7)*4375.5);}void main(){float i=cid.x;vec3 c=vec3(mod(r(i)*300.+time*(.7+.5*r(i+3.)),300.)-150.+mid.x,27.+r(i+7.)*9.,(r(i+5.)-.5)*230.+mid.y);float ed=abs(c.x-mid.x)/150.;c+=off.xyz;vec4 v=viewMatrix*vec4(c,1.);v.xy+=position.xy*off.w;float dist=-v.z;a=(1.-smoothstep(.75,1.,ed))*smoothstep(10.,48.,dist)*(cameraPosition.y>36.?.55:1.);s=clamp(off.y/2.6,0.,1.);u=uv;gl_Position=projectionMatrix*v;}`, fragmentShader: 'varying vec2 u;varying float a,s;uniform sampler2D t;uniform vec3 col,dark;uniform float amt;void main(){float k=texture2D(t,u).a;gl_FragColor=vec4(mix(dark,col,s*.6+u.y*.4),k*a*.55*amt);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); clouds.frustumCulled = false; clouds.renderOrder = 5;
  /* rain and snow fall in a box that follows the view */
  const M = small ? 2200 : 4200, rp = new Float32Array(M * 6), rs = new Float32Array(M * 2); for (let i = 0; i < M; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); for (let k = 0; k < 2; k++) { rp.set([x, y, z], i * 6 + k * 3); rs[i * 2 + k] = k } }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); fg.setAttribute('e', new THREE.BufferAttribute(rs, 1)); const fu = { time: U.uTime, c: { value: new THREE.Vector3() }, box: { value: 30 }, op: { value: 0 }, dot: { value: softDot }, px: { value: 1 } };
  const rain = new THREE.LineSegments(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fu, vertexShader: 'attribute float e;uniform float time,box;uniform vec3 c;void main(){vec3 p=position;p.y=fract(p.y-time*1.5);vec3 w=c+(fract(p-c/box)-.5)*box;w.y+=e*box*.028;w.x+=e*box*.004;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: 'uniform float op;void main(){gl_FragColor=vec4(.78,.86,.95,op*.3);}' }));
  const snow = new THREE.Points(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: fu, vertexShader: 'uniform float time,box,px;uniform vec3 c;void main(){vec3 p=position;p.y=fract(p.y-time*.09);p.x+=sin(time*.7+position.z*40.)*.012;vec3 w=c+(fract(p-c/box)-.5)*box;vec4 v=viewMatrix*vec4(w,1.);gl_PointSize=min(9.,px*box*.42/-v.z)*(.6+position.x*.8);gl_Position=projectionMatrix*v;}', fragmentShader: 'uniform sampler2D dot;uniform float op;void main(){gl_FragColor=vec4(1.,1.,1.,texture2D(dot,gl_PointCoord).a*op*1.3);}' }));
  rain.frustumCulled = snow.frustumCulled = false; rain.visible = snow.visible = false; rain.renderOrder = snow.renderOrder = 6;
  return { dome, u, clouds, cu, rain, snow, fu };
}
Object.assign(V3D, { landData, makeLand, makeMist, lightMap, softDot, makeSky });
})();
