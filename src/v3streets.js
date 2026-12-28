/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
/* v3streets.js: turns the paved ground of the saved city into streets with two lanes, sidewalks, crossings, parks and car parks */
'use strict';
(() => {
const { h2 } = V3D;
const D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // bits 1, 2, 4, 8: north, east, south, west
function* makeStreets(V, L) {
  const { W, H, road, kind, at, terr } = L, N = W * H, paved = new Uint8Array(N), S = { park: L.park, lots: [], stops: [], bits: new Uint8Array(N), junction: [], paved }; L.S = S;
  /* how dense the town is round each tile */
  const core = new Float32Array(N); for (const b of V.b) if (b[0] === 'house' && b[5] >= 5) for (let y = Math.max(0, b[2] - 9); y < Math.min(H, b[2] + 11); y++) for (let x = Math.max(0, b[1] - 9); x < Math.min(W, b[1] + 11); x++) { const d = Math.hypot(x - b[1] - 1, y - b[2] - 1); if (d < 9) core[y * W + x] += 1 - d / 9 } S.core = core;
  const urban = (x, y) => core[Math.min(H - 1, y | 0) * W + Math.min(W - 1, x | 0)]; S.urban = urban;
  yield;
  for (let i = 0; i < N; i++) paved[i] = road[i] ? 1 : 0;
  /* thin the paved ground to lines one tile wide: these carry the cars */
  const sk = paved.slice(), P = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : sk[y * W + x]; let ch = true; while (ch) { ch = false; for (const ph of [0, 1]) { yield; const del = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { if (x === 1 && (y & 31) === 0) yield; if (!sk[y * W + x]) continue; const n = [P(x, y - 1), P(x + 1, y - 1), P(x + 1, y), P(x + 1, y + 1), P(x, y + 1), P(x - 1, y + 1), P(x - 1, y), P(x - 1, y - 1)]; let B = 0, A = 0; for (let k = 0; k < 8; k++) { B += n[k]; if (!n[k] && n[(k + 1) % 8]) A++ } if (B < 2 || B > 6 || A !== 1) continue; if (ph ? n[0] * n[2] * n[6] || n[0] * n[4] * n[6] : n[0] * n[2] * n[4] || n[2] * n[4] * n[6]) continue; del.push(y * W + x) } if (del.length) { ch = true; for (const i of del) sk[i] = 0 } } }
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (P(x, y)) for (const [a, b] of [[1, 1], [-1, 1]]) if (P(x + a, y + b) && !P(x + a, y) && !P(x, y + b)) { if (paved[y * W + x + a]) sk[y * W + x + a] = 1; else if (paved[(y + b) * W + x]) sk[(y + b) * W + x] = 1 }
  const deg = (x, y) => D4.reduce((s, [a, b]) => s + P(x + a, y + b), 0); const prune = m => { for (let k = 0; k < m; k++) { const del = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (sk[y * W + x] && deg(x, y) <= 1 && (k < 4 || urban(x, y) < 1.4)) del.push(y * W + x); if (!del.length) break; for (const i of del) sk[i] = 0 } }; prune(16); yield;
  yield; { const seen = new Uint8Array(N); for (let s = 0; s < N; s++) { if ((s & 8191) === 0) yield; if (sk[s] || seen[s]) continue; const q = [s]; seen[s] = 1; let house = 0; for (let k = 0; k < q.length; k++) { const x = q[k] % W, y = (q[k] / W) | 0; if (kind[q[k]] === 1 || kind[q[k]] === 3 || S.park[q[k]]) house++; for (const [a, b] of D4) { const X = x + a, Y = y + b, j = Y * W + X; if (X < 0 || Y < 0 || X >= W || Y >= H || sk[j] || seen[j]) continue; seen[j] = 1; q.push(j) } } if (q.length > 40 || house) continue;
      /* a loop around nothing but fields: open its longest stretch that serves no building */
      const inn = new Set(q), rim = new Set(); for (const i of q) for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (sk[i + a + b * W]) rim.add(i + a + b * W); let best = []; const done = new Set(); for (const i of rim) { if (done.has(i) || deg(i % W, i / W | 0) !== 2) continue; const l = [i]; done.add(i); for (let k = 0; k < l.length; k++) for (const [a, b] of D4) { const j = l[k] + a + b * W; if (rim.has(j) && !done.has(j) && deg(j % W, j / W | 0) === 2) { done.add(j); l.push(j) } } const uses = l.some(k => D4.some(([a, b]) => kind[k + a + b * W] === 1)); if (!uses && l.length > best.length) best = l } for (const i of best) sk[i] = 0 } prune(16) }
  for (let k = 0; k < 5; k++) { const del = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (sk[y * W + x] && deg(x, y) <= 1) del.push(y * W + x); if (k < 4) for (const i of del) sk[i] = 0; else S.ends = del }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (sk[y * W + x]) { let b = 0; D4.forEach(([a, c], k) => { if (P(x + a, y + c)) b |= 1 << k }); S.bits[y * W + x] = b ? b | 16 : 0; if (b && [1, 2, 4, 8].filter(q => b & q).length > 2) S.junction.push([x, y]) }
  yield; S.car = (x, y) => x >= 0 && y >= 0 && x < W && y < H && S.bits[y * W + x] > 0;
  /* paved corners off the street: car parks where there is room, benches and trees elsewhere; bus stops along straight streets */
  const used = new Uint8Array(N); for (let y = 2; y < H - 3; y++) for (let x = 2; x < W - 3; x++) { const f = (i, j) => paved[(y + j) * W + x + i] && !S.bits[(y + j) * W + x + i] && !used[(y + j) * W + x + i]; if (f(0, 0) && f(1, 0) && urban(x, y) > .8 && (S.car(x, y + 1) || S.car(x, y - 1)) && (S.car(x + 1, y + 1) || S.car(x + 1, y - 1)) && h2(x, y) < .5) { used[y * W + x] = used[y * W + x + 1] = 1; S.lots.push([x, y, S.car(x, y + 1) ? 1 : -1]) } }
  for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) if ((S.bits[y * W + x] & 15) === 10 && (S.bits[y * W + x + 1] & 15) === 10 && (S.bits[y * W + x - 1] & 15) === 10 && urban(x, y) > 1.5 && h2(x * 3, y * 5) < .12 && !S.stops.some(s => Math.hypot(s[0] - x, s[1] - y) < 9)) S.stops.push([x, y, h2(x, y) > .5 ? 1 : -1]);
  yield; S.used = used; S.verge = new Uint8Array(N); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (paved[i] && !S.bits[i] && core[i] < .45 && !D4.some(([a, b]) => kind[i + a + b * W] === 1)) S.verge[i] = 1 } const T = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { T[i * 4] = S.bits[i] * 8; T[i * 4 + 1] = paved[i] && !S.verge[i] ? 255 : 0; T[i * 4 + 2] = S.park[i] ? 255 : 0; T[i * 4 + 3] = 0 } for (const [x, y, d] of S.lots) for (const e of [0, 1]) T[(y * W + x + e) * 4 + 3] = d > 0 ? 255 : 128;
  S.T = T; return S;
}
/* the shader part: lanes, curbs, dashes and crossings are worked out exactly, so they stay sharp at any zoom */
const STREET_HEAD = `float gTar=0.;uniform sampler2D tS;float bitOf(float b,float k){return step(.5,mod(floor(b/k+.01),2.));}
vec4 streetAt(vec2 p){return texture2D(tS,(floor(p)+.5)/uSize);}`;
const STREET = `{vec4 s=streetAt(p);float b=floor(s.r*255./8.+.5);vec2 f=fract(p)-.5;float on=step(15.5,b);b=mod(b,16.);float n=bitOf(b,1.),e=bitOf(b,2.),so=bitOf(b,4.),w=bitOf(b,8.),cnt=n+e+so+w;
float d=9.;vec2 q;q=vec2(f.x,f.y-clamp(f.y,-.5,0.));if(n>.5)d=min(d,length(q));q=vec2(f.x,f.y-clamp(f.y,0.,.5));if(so>.5)d=min(d,length(q));q=vec2(f.x-clamp(f.x,0.,.5),f.y);if(e>.5)d=min(d,length(q));q=vec2(f.x-clamp(f.x,-.5,0.),f.y);if(w>.5)d=min(d,length(q));
float px2=max(length(dFdx(p)),length(dFdy(p))),aa=max(.004,px2*.7);vec2 sl=abs(fract(p*4.)-.5);vec3 side=mix(${'SIDE1'},${'SIDE2'},h21(floor(p*4.)))*mix(1.,.86,near*step(.46,max(sl.x,sl.y)));side*=.93+.1*n1;
vec3 tar=mix(${'TAR1'},${'TAR2'},fb(p*3.))*(.93+.14*mix(.5,n4,near));float al=abs(f.y)>abs(f.x)?1.:0.;vec2 g=al>.5?f:f.yx;float arm=al>.5?(f.y<0.?n:so):(f.x<0.?w:e);
float line=arm*step(cnt,2.5)*(1.-smoothstep(.009,.009+aa,abs(g.x)))*step(.5,fract(g.y*3.+.25));if(cnt>2.5)line=max(line*0.,arm*step(.36,abs(g.y))*step(abs(g.y),.47)*step(.5,fract(g.x*9.+.25))*step(abs(g.x),.3));if(cnt<2.5&&(n*so+e*w)<.5)line=0.;
tar=mix(tar,vec3(.78,.77,.72),line*(1.-smoothstep(.06,.4,px2)*.8));float edge=smoothstep(.325-aa,.325+aa,d),cb=smoothstep(.35-aa,.35+aa,d);vec3 st=mix(tar,mix(vec3(.62,.61,.58),side,cb),mix(1.,edge,on));
if(s.a>.2){vec2 u=fract(p);float bay=1.-smoothstep(.012,.012+aa,abs(fract(u.x*2.5+.5)-.5)/2.5);float ys=s.a>.8?u.y:1.-u.y;bay*=step(.1,ys)*step(ys,.82);st=mix(tar*1.12,vec3(.78),bay*.8);}
if(s.b>.5){vec2 c=p+wa*.5;float path=min(abs(fract(c.x/3.+.17)-.5)*3.,abs(fract(c.y/2.+.37)-.5)*2.);vec3 lawn=mix(vec3(.105,.23,.045),vec3(.16,.3,.06),n2)*(.9+.2*n3);lawn*=.94+.12*step(.5,fract(p.x*1.5));st=mix(vec3(.5,.42,.29)*(.9+.2*n3),lawn,smoothstep(.09,.13,path));}
float use=max(step(.5,s.g),step(.5,s.b));k=mix(k,st,use);gTar=use*step(s.b,.5)*(1.-edge*on)*step(.5,max(on,s.a*4.));if(use>.5&&s.b<.5)gStreet=1.;}`;
const D = D4;
Object.assign(V3D, { makeStreets, STREET_HEAD, STREET, D });
})();
