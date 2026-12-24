/* Village Sim © 2026 Zaat · MIT license (see LICENSE) */
'use strict';
/* ==========================================================================
   colonyfine.js — v0.57 (#379): the colony drawn in the finer style, one art pixel per map pixel: buildings, tubes, round joints, patches, pad and lander.
   Display only. It draws the plan made by colonyplan.js.
   ========================================================================== */
const colFine = (function () {
let OUTC = '#4a2a30';
const DR = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h) };
/* mock-up: the colony's buildings in the finer style (1 map pixel per unit). x,y = centre of the module */
function bx(g,x,y,w,h,c,sh,hi){DR(g,OUTC,x-1,y,w+2,h);DR(g,OUTC,x,y-1,w,h+2);DR(g,c,x,y,w,h);if(sh)DR(g,sh,x+w-Math.max(2,Math.round(w*.18)),y,Math.max(2,Math.round(w*.18)),h);if(hi)DR(g,hi,x,y,w,1)}
const CR='#f2ede0',CRS='#cfc6b8',SHD='rgba(40,12,20,.28)',GL='#8fd0ee',GLD='#4f8db5',WARM='#ffe9a0';
function shad(g,x,y,w){DR(g,SHD,x+2,y,w,4)}
function tubeF(g,ax,ay,bx_,by){const L=Math.hypot(bx_-ax,by-ay)||1,ux=(bx_-ax)/L,uy=(by-ay)/L,x0=Math.min(ax,bx_)-7,x1=Math.max(ax,bx_)+7,y0=Math.min(ay,by)-7,y1=Math.max(ay,by)+7;
 // one rule for every direction: pixels are coloured by how far they are along and across the tube; "across" always counts from the lit side (up, left)
 const s=(uy*0+(-ux)*1)<0||(Math.abs(ux)<.01&&uy>0)?1:-1,px=[];for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const dx=x+.5-ax,dy=y+.5-ay,t=dx*ux+dy*uy;if(t<0||t>L)continue;let d=dx*-uy+dy*ux;if(Math.abs(ux)>.01?ux<0:uy>0)d=-d;if(Math.abs(d)<=5.1)px.push([x,y,t,d])}
 for(const[x,y]of px){g.fillStyle=SHD;if(!((x*7+y)%1))g.fillRect(x+(Math.abs(ux)<.01?3:0),y+(Math.abs(ux)<.01?0:4),1,1);if(Math.abs(ux)<.01)continue}
 for(const[x,y,t,d]of px){const a=Math.abs(d),r=t%10;DR(g,a>4.1?OUTC:r<1.05?'#8f867d':a<1.2&&r>3&&r<8?GL:d<-2.2?'#fbf8f0':d>2?'#a99f94':'#d9d0c2',x,y,1,1)}}
function domeF(g,x,y,R){shad(g,x-R,y+8,R*2+4);
 for(let dy=-R-1;dy<=0;dy++){const w=Math.round(Math.sqrt((R+1)*(R+1)-dy*dy));DR(g,OUTC,x-w,y+dy+5,w*2,1)}
 for(let dy=-R;dy<=0;dy++){const w=Math.round(Math.sqrt(R*R-dy*dy));for(let i=-w;i<w;i++){const u=i/w,v=-dy/R,l=v*.7-u*.6;DR(g,l>.55?'#d6f1fb':l>.05?'#a6dcf0':l>-.35?'#79b9d6':'#4f8db5',x+i,y+dy+5,1,1)}}
 // life inside
 DR(g,'#5fae57',x-R+5,y,5,5);DR(g,'#86cf74',x-R+6,y-2,3,3);DR(g,'#e6d6b8',x-3,y-3,9,8);DR(g,'#c4543c',x-4,y-5,11,3);DR(g,WARM,x-1,y,2,2);DR(g,WARM,x+3,y,2,2);DR(g,'#5fae57',x+R-9,y+1,4,4);
 for(const k of[-.5,0,.5]){for(let dy=-R;dy<=0;dy++){const w=Math.sqrt(R*R-dy*dy);DR(g,'rgba(240,250,255,.75)',x+Math.round(w*k),y+dy+5,1,1)}}DR(g,'#fff',x-Math.round(R*.55),y-Math.round(R*.5)+3,3,1);DR(g,'#fff',x-Math.round(R*.65),y-Math.round(R*.4)+3,1,3);
 bx(g,x-R-1,y+5,R*2+2,4,CR,CRS,'#fff');for(let i=-R+2;i<R;i+=5)DR(g,'#e8873a',x+i,y+7,2,1)}
function greenF(g,x,y){const w=48,h=22,X=x-24,Y=y-11;shad(g,X,Y+h,w);DR(g,OUTC,X-1,Y+4,w+2,h-3);DR(g,OUTC,X+1,Y+1,w-2,4);DR(g,OUTC,X+4,Y-1,w-8,3);
 DR(g,'#cfeecb',X+5,Y,w-10,2);DR(g,'#bfe6b4',X+2,Y+2,w-4,3);DR(g,'#8cc97c',X,Y+5,w,5);DR(g,'#5d9e53',X,Y+10,w,7);
 for(let i=2;i<w-3;i+=5){DR(g,'#7a4f33',X+i,Y+14,4,3);DR(g,'#3f8a3c',X+i,Y+9,4,5);DR(g,'#7cc866',X+i+1,Y+7,2,4);DR(g,i%3?'#e8553f':'#f4c542',X+i+(i%2),Y+11,2,2)}
 for(let i=0;i<=w;i+=8)DR(g,'rgba(245,255,245,.85)',X+Math.min(i,w-1),Y+(i<4||i>w-6?5:1),1,h-7);DR(g,'rgba(255,255,255,.7)',X+6,Y+3,12,1);DR(g,'rgba(255,255,255,.5)',X+28,Y+3,9,1);bx(g,X,Y+17,w,4,CR,CRS,'#fff');DR(g,'#5fb75a',X,Y+19,w,1)}
function tankF(g,x,y,h,c){shad(g,x,y+h,9);bx(g,x,y,8,h,'#eef3f6','#aebac4');DR(g,'#fff',x+1,y+1,1,h-3);DR(g,OUTC,x+1,y-2,6,1);DR(g,'#fff',x+1,y-1,6,1);DR(g,c,x,y+h-7,8,2);DR(g,OUTC,x+3,y+4,3,3);DR(g,'#ffe08a',x+4,y+5,1,1)}
function airF(g,x,y){shad(g,x-22,y+10,26);bx(g,x-22,y-6,25,16,CR,CRS);bx(g,x-23,y-10,27,5,'#b9c3cb','#929ca5','#e3eaee');DR(g,'#9fdcff',x-22,y-3,25,2);
 DR(g,OUTC,x-19,y+1,9,8);DR(g,'#39424f',x-18,y+2,7,6);DR(g,'#c9ced4',x-15,y+2,1,6);DR(g,'#c9ced4',x-18,y+5,7,1);DR(g,'#e6eaee',x-16,y+4,3,2);DR(g,OUTC,x-6,y+1,6,9);DR(g,'#7b8ea0',x-5,y+2,4,8);DR(g,GL,x-4,y+3,2,2);
 DR(g,OUTC,x-17,y-18,5,9);DR(g,'#b9c3cb',x-16,y-17,3,8);DR(g,'#e8873a',x-16,y-15,3,1);tankF(g,x+6,y-11,21,'#9fdcff');tankF(g,x+16,y-7,17,'#9fdcff');DR(g,OUTC,x+2,y-6,6,3);DR(g,'#9aa2ab',x+2,y-5,6,1)}
function waterF(g,x,y){shad(g,x-22,y+10,24);bx(g,x-22,y-3,22,13,CR,CRS);bx(g,x-23,y-7,24,5,'#b9c3cb','#929ca5','#e3eaee');DR(g,'#3f8fd0',x-22,y,22,2);DR(g,OUTC,x-18,y+3,6,7);DR(g,'#7b8ea0',x-17,y+4,4,6);DR(g,OUTC,x-9,y+3,6,5);DR(g,GL,x-8,y+4,4,3);
 const R=12,cx=x+12,cy=y-1;DR(g,SHD,cx-8,y+10,22,4);DR(g,OUTC,cx-8,cy+8,3,5);DR(g,OUTC,cx+6,cy+8,3,5);for(let d=-R-1;d<=R+1;d++){const w=Math.round(Math.sqrt((R+1)*(R+1)-d*d));DR(g,OUTC,cx-w,cy+d,w*2+1,1)}
 for(let d=-R;d<=R;d++){const w=Math.round(Math.sqrt(R*R-d*d));for(let i=-w;i<=w;i++){const wave=d>-2+Math.round(Math.sin(i/2.4));DR(g,wave?(i+d>9?'#2f6fae':'#4f9bd8'):(i+d>5?'#a9cfe2':'#d9effa'),cx+i,cy+d,1,1)}}
 DR(g,'#fff',cx-7,cy-7,4,2);DR(g,'#fff',cx-9,cy-4,1,3);DR(g,'#bfe2f6',cx-6,cy+1,4,1);DR(g,'#bfe2f6',cx+1,cy+4,5,1);DR(g,'#8d949c',cx-R-1,cy,R*2+3,1)}
function solarF(g,x,y){for(let r=0;r<2;r++)for(let c=0;c<3;c++){const X=x-26+c*18,Y=y-14+r*15;DR(g,SHD,X+2,Y+13,16,3);DR(g,OUTC,X+3,Y+12,2,3);DR(g,OUTC,X+11,Y+12,2,3);bx(g,X,Y,15,11,'#dfe4e8',null);DR(g,'#23406f',X+1,Y+1,13,9);DR(g,'#3a63a6',X+1,Y+1,13,3);DR(g,'#5f8dd0',X+2,Y+1,4,1);for(const k of[4,7,10])DR(g,'#16294a',X+k,Y+1,1,9);for(const k of[4,7])DR(g,'#16294a',X+1,Y+k,13,1);DR(g,'rgba(200,230,255,.55)',X+3,Y+2,1,2);DR(g,'rgba(200,230,255,.35)',X+5,Y+5,1,2)}}
function shopF(g,x,y){const X=x-24,Y=y-12;shad(g,X,Y+25,50);bx(g,X,Y+2,48,23,CR,CRS);DR(g,OUTC,X-2,Y-4,52,8);DR(g,'#b8866f',X-1,Y-3,50,6);for(let i=0;i<50;i+=4){DR(g,'#d3a38b',X-1+i,Y-3,2,6);}DR(g,'#e8873a',X,Y+4,48,3);DR(g,'#ffb877',X,Y+4,48,1);
 DR(g,OUTC,X+11,Y+9,25,16);DR(g,'#2c3038',X+12,Y+10,23,15);DR(g,'#8d949c',X+12,Y+10,23,3);DR(g,'#6f767e',X+12,Y+12,23,1);for(let i=0;i<23;i+=4)DR(g,i%8?'#f0c94a':'#2c3038',X+12+i,Y+13,4,2);
 DR(g,'#ffe9a0',X+14,Y+16,19,1);DR(g,'#6b4a2a',X+14,Y+21,9,1);DR(g,'#6b4a2a',X+15,Y+22,1,3);DR(g,'#6b4a2a',X+21,Y+22,1,3);DR(g,'#d4332f',X+16,Y+19,3,2);DR(g,'#c9ced4',X+27,Y+18,5,7);DR(g,'#8fd0ee',X+28,Y+19,3,2);
 DR(g,OUTC,X+3,Y+10,6,6);DR(g,GL,X+4,Y+11,4,4);DR(g,'#fff',X+4,Y+11,1,2);DR(g,OUTC,X+39,Y+10,6,6);DR(g,GLD,X+40,Y+11,4,4);DR(g,OUTC,X+39,Y-13,5,10);DR(g,'#b9c3cb',X+40,Y-12,3,9);DR(g,'#e8873a',X+40,Y-10,3,1);
 for(const [k,c] of[[1,'#3f8fd0'],[7,'#c4543c']]){DR(g,OUTC,X+k,Y+18,6,8);DR(g,c,X+k+1,Y+19,4,6);DR(g,'rgba(255,255,255,.45)',X+k+1,Y+19,1,6);DR(g,OUTC,X+k+1,Y+22,4,1)}}
function padF(g,x,y){const E=(rx,ry,c)=>{for(let d=-ry;d<=ry;d++){const w=Math.round(rx*Math.sqrt(1-d*d/(ry*ry)));DR(g,c,x-w,y+d,w*2,1)}};E(31,17,OUTC);E(30,16,'#6d7079');E(29,14,'#7d808a');E(24,12,'#f0c94a');E(21,10,'#666973');E(19,9,'#6f727c');DR(g,'#e9e7df',x-9,y,18,2);DR(g,'#e9e7df',x-1,y-6,2,13);for(let a=0;a<12;a++){const X=Math.round(x+27*Math.cos(a*.5236)),Y=Math.round(y+13.5*Math.sin(a*.5236));DR(g,OUTC,X-1,Y-1,3,3);DR(g,a%2?'#ff6a5a':WARM,X,Y,1,1)}}
function landerF(g,x,y){const X=x-11,Y=y-48;DR(g,SHD,x-12,y,30,3);
 for(const s of[-1,1]){for(let k=0;k<12;k++)DR(g,OUTC,x+s*(10+Math.round(k*.6))-1,y-13+k,3,1);DR(g,OUTC,x+s*17-4,y-1,8,3);DR(g,'#c9ced4',x+s*17-3,y,6,1)}
 DR(g,OUTC,x-6,y-9,12,7);DR(g,'#5f646e',x-5,y-9,10,6);DR(g,'#7d838d',x-5,y-9,3,6);
 DR(g,OUTC,X-1,Y+9,24,31);DR(g,'#f7f5ee',X,Y+10,22,29);DR(g,'#d3d7dc',X+15,Y+10,7,29);DR(g,'#b8bec5',X+20,Y+10,2,29);DR(g,'#fff',X+1,Y+10,2,29);
 DR(g,OUTC,X+1,Y+3,20,7);DR(g,'#e8873a',X+2,Y+4,18,6);DR(g,'#c96a24',X+14,Y+4,6,6);DR(g,OUTC,X+4,Y-2,14,6);DR(g,'#e8873a',X+5,Y-1,12,5);DR(g,'#ffb877',X+6,Y,2,8);DR(g,OUTC,X+8,Y-6,6,5);DR(g,'#f3b06a',X+9,Y-5,4,4);DR(g,OUTC,X+10,Y-11,2,5);
 for(let d=-6;d<=6;d++){const w=Math.round(Math.sqrt(36-d*d));DR(g,OUTC,X+10-w,Y+18+d,w*2+1,1)}for(let d=-4;d<=4;d++){const w=Math.round(Math.sqrt(17-d*d));DR(g,d<0?'#a6dcf0':'#6fb4d6',X+10-w,Y+18+d,w*2+1,1)}DR(g,'#fff',X+7,Y+15,2,2);DR(g,'#e0b48a',X+9,Y+18,4,3);DR(g,'#3d2b1f',X+9,Y+17,4,1);
 DR(g,'#e8873a',X,Y+27,22,3);DR(g,'#3f78a8',X+3,Y+32,6,4);DR(g,'#e7d2a4',X+5,Y+33,2,2);DR(g,OUTC,X+13,Y+31,7,9);DR(g,'#8d949c',X+14,Y+32,5,8);for(let k=0;k<5;k++)DR(g,'#e9e7df',X+14,Y+40+k*2,5,1)}
function crateF(g,x,y,c,hi,n){for(let i=n-1;i>=0;i--){}for(let i=0;i<n;i++){const r=i<3?0:1,k=r?i-3:i,X=x+k*13+(r?6:0),Y=y-r*10;if(!r)shad(g,X,Y+9,12);bx(g,X,Y,11,8,c,'rgba(0,0,0,.18)',hi);DR(g,hi,X+1,Y+1,1,6);DR(g,'rgba(0,0,0,.25)',X+3,Y+1,1,7);DR(g,'rgba(0,0,0,.25)',X+7,Y+1,1,7);DR(g,'rgba(255,255,255,.75)',X+4,Y+3,3,2)}}
function jointF(g,x,y){for(let d=-13;d<=13;d++){const w=Math.round(Math.sqrt(169-d*d));DR(g,SHD,x-w+2,y+d+4,w*2,1)}const C=(r,f)=>{for(let d=-r;d<=r;d++){const w=Math.round(Math.sqrt(r*r-d*d));for(let i=-w;i<=w;i++)DR(g,f(i,d),x+i,y+d,1,1)}};C(12,()=>OUTC);C(11,(i,d)=>i+d>7?CRS:CR);C(8,()=>OUTC);C(7,(i,d)=>i+d>5?'#8d969f':i+d<-6?'#e3eaee':'#b9c3cb');C(3,()=>OUTC);C(2,()=>'#ff6a5a');DR(g,'#fff',x-1,y-1,1,1);for(const[a,b]of[[-10,0],[9,0],[0,-10],[0,9]])DR(g,GL,x+a-1,y+b-1,3,3)}

function sleeveF(g,x,y,d,slim){if(d==='d'){for(const[w,Y,h]of slim?[[11,-7,3],[12,-4,3],[14,-1,6]]:[[12,-7,3],[14,-4,3],[18,-1,6]]){DR(g,OUTC,x-w/2-1,y+Y,w+2,h);DR(g,CR,x-w/2,y+Y,w,h);DR(g,CRS,x+w/2-4,y+Y,4,h)}DR(g,'#fff',x-6,y-4,1,3)}else{const s=d==='l'?-1:1;for(const[h,X,w]of slim?[[11,-4,3],[12,-1,3],[13,2,7]]:[[12,-8,3],[14,-5,3],[16,-2,7]]){const L=s>0?x+X:x-X-w;DR(g,OUTC,L,y-h/2-1,w,h+2);DR(g,CR,L,y-h/2,w,h);DR(g,CRS,L,y+h/2-3,w,3);DR(g,'#fff',L,y-h/2,w,1)}}}
// fitted entrances (round 3): a patch of paved ground under each building, a low doorway where the front allows it, else the building's own door sits over the tube
const FITX={food:0,dome:0,shop:0,air:3,water:15},FITW={food:[-31,31],dome:[-27,27],shop:[-32,32],air:[-29,33],water:[-28,30]};
function patchF(g,x0,x1,y){const w=x1-x0,L='rgba(255,226,190,.34)';DR(g,L,x0+3,y-5,w-6,1);DR(g,L,x0+1,y-4,w-2,1);DR(g,L,x0,y-3,w,9);DR(g,L,x0+1,y+6,w-2,1);DR(g,'rgba(70,28,22,.34)',x0+1,y+7,w-2,1);for(let k=x0+9;k<x1-3;k+=9)DR(g,'rgba(110,55,35,.28)',k,y-3,1,9);DR(g,'rgba(110,55,35,.28)',x0,y+2,w,1)}
function shutF(g,x,y){const X=x-24,Y=y-12;DR(g,'#aeb7bf',X+12,Y+10,23,15);for(let k=0;k<5;k++){DR(g,'#d7dde1',X+12,Y+10+k*3,23,1);DR(g,'#858f98',X+12,Y+12+k*3,23,1)}DR(g,OUTC,X+35,Y+10,1,15);DR(g,CR,X+36,Y+10,3,8);DR(g,OUTC,X+13,Y+12,21,4);for(const k of[14,19,24,29])DR(g,WARM,X+k,Y+13,4,2)}
function entryF(g,k,x,y){if(k==='air'||k==='water'){DR(g,'rgba(40,15,20,.38)',x-5,y,10,2);DR(g,'rgba(40,15,20,.18)',x-5,y+2,10,2);return}
 DR(g,OUTC,x-6,y-7,12,1);DR(g,OUTC,x-7,y-6,14,7);DR(g,'#2c3038',x-5,y-6,10,6);DR(g,'#ffe08a',x-5,y-6,10,1);tubeF(g,x,y+14,x,y-2);DR(g,OUTC,x-5,y-3,10,1);DR(g,'#fff',x-4,y-2,6,1)}
// round 4: one entrance per building, always in the same place. front=true: the tube is the entrance; false: a normal door there
FITX.air=5;FITX.water=8;FITW.air=[-29,33];FITW.water=[-28,30];
function doorF(g,x,y){DR(g,OUTC,x-5,y-10,10,10);DR(g,'#7b8ea0',x-4,y-9,8,9);DR(g,'#9db0c0',x-4,y-9,8,1);DR(g,GL,x-2,y-7,4,3);DR(g,'#ffe08a',x+2,y-3,1,1);DR(g,'#d9cbb8',x-5,y,10,1)}
function wallF(g,k,x,y){if(k==='air'){DR(g,CR,x-22,y,21,10);DR(g,CRS,x-1,y,4,10);DR(g,OUTC,x-20,y+1,8,7);DR(g,'#39424f',x-19,y+2,6,5);DR(g,'#c9ced4',x-17,y+2,1,5);DR(g,'#c9ced4',x-19,y+4,6,1)}else{DR(g,CR,x-22,y+2,18,8);DR(g,CRS,x-4,y+2,4,8);DR(g,OUTC,x-21,y+3,6,5);DR(g,GL,x-20,y+4,4,3)}}
function buildF(g,k,x,y,front){const q=x+FITX[k];if(k==='food')greenF(g,q,y-11);if(k==='dome')domeF(g,q,y-9,18);if(k==='shop'){shopF(g,q,y-13);shutF(g,q,y-13)}if(k==='air'){airF(g,q,y-10);wallF(g,'air',q,y-10)}if(k==='water'){waterF(g,q,y-10);wallF(g,'water',q,y-10)}
 if(front)entryF(g,'x',x,y);else if(k==='air'||k==='water')doorF(g,x,y);else if(k!=='shop')hatchF(g,x,y)}
// round 5: air and water plant six pixels wider so window and entrance have room; greenhouse and dome have no door of their own
FITW.air=[-35,33];FITW.water=[-36,30];
wallF=function(g,k,x,y){const a=k==='air',t=a?-6:-3,r=a?-10:-7,L=a?-27:-28,st=a?'#9fdcff':'#3f8fd0',sy=a?-3:0,R=a?3:0;DR(g,SHD,x+L+1,y+11,8,2);DR(g,OUTC,x+L-1,y+t-1,8,12-t);DR(g,CR,x+L,y+r+6,R-L-4,4-r);DR(g,CRS,x+R-4,y+sy+2,4,8-sy);DR(g,st,x+L,y+sy,R-L,2);DR(g,OUTC,x+L-2,y+r-1,8,7);DR(g,'#e3eaee',x+L-1,y+r,9,1);DR(g,'#b9c3cb',x+L-1,y+r+1,9,4);DR(g,OUTC,x+L+6,y+r+5,3,1);
 if(a){DR(g,OUTC,x-25,y+1,8,7);DR(g,'#39424f',x-24,y+2,6,5);DR(g,'#c9ced4',x-22,y+2,1,5);DR(g,'#c9ced4',x-24,y+4,6,1);DR(g,OUTC,x-17,y-18,5,9);DR(g,'#b9c3cb',x-16,y-17,3,8);DR(g,'#e8873a',x-16,y-15,3,1)}else{DR(g,OUTC,x-26,y+3,7,5);DR(g,GL,x-25,y+4,5,3);DR(g,'#fff',x-25,y+4,1,2)}};
buildF=function(g,k,x,y,front,r){const q=x+FITX[k];if(k==='food')greenF(g,q,y-11);if(k==='dome')domeF(g,q,y-9,r||18);if(k==='shop'){shopF(g,q,y-13);shutF(g,q,y-13)}if(k==='air'){airF(g,q,y-10);wallF(g,'air',q,y-10)}if(k==='water'){waterF(g,q,y-10);wallF(g,'water',q,y-10)}
 if(front)entryF(g,'x',x,y);else if(k==='air'||k==='water')doorF(g,x,y)};

function reactorF(g,x,y){shad(g,x-18,y+10,38);bx(g,x-18,y+2,36,10,CR,CRS,'#fff');for(let d=-16;d<=0;d++){const w=Math.round(14*Math.sqrt(1-d*d/289));DR(g,OUTC,x-w-1,y+d+2,w*2+2,1);DR(g,d<-10?'#e3eaee':'#b9c3cb',x-w,y+d+2,w*2,1);DR(g,'#8d969f',x+w-4,y+d+2,4,1)}DR(g,'#e8873a',x-13,y-4,26,2);DR(g,OUTC,x-6,y-22,12,9);DR(g,'#d9d0c2',x-5,y-21,10,7);DR(g,'#7fe0ff',x-9,y+5,18,3)}
/* a building going up: a floor, the wall as far as it has come, scaffold and a small crane */
function siteF(g,x,y,prog){const x0=x-24,H=24,hh=Math.max(3,Math.round(H*Math.min(1,prog*1.3))),y0=y+6-H;DR(g,OUTC,x0-1,y+4,50,6);DR(g,'#8d8f95',x0,y+5,48,4);if(prog>.35){const wy=Math.round(H*(prog-.35)/.65);bx(g,x0+4,y+4-wy,38,Math.max(2,wy),CR,CRS)}for(let k=0;k<=48;k+=8)DR(g,'#d6a34a',x0+k,y+5-hh,2,hh);for(let r=y+5-hh;r<y+5;r+=8)DR(g,'#d6a34a',x0,r,49,1);DR(g,OUTC,x0+47,y0-18,4,H+18);DR(g,'#d6a34a',x0+48,y0-17,2,H+16);DR(g,'#f0cf7a',x0+26,y0-17,22,2);DR(g,'#8d919c',x0+28,y0-15,1,8);DR(g,'#e08a3a',x0+25,y0-8,7,5)}
/* a ramp over a tube where people and rovers cross it */
function plateF(g,x,y,v){DR(g,SHD,x-8,y+9,20,3);DR(g,OUTC,x-9,y-10,18,20);DR(g,'#c9ced4',x-8,y-9,16,18);DR(g,'#e6e9ec',x-8,y-9,16,2);if(v){for(let k=0;k<4;k++)DR(g,'#9aa2ab',x-6+k*4,y-7,1,14);DR(g,'#f0c94a',x-8,y-9,16,2);DR(g,'#f0c94a',x-8,y+7,16,2)}else{for(let k=0;k<4;k++)DR(g,'#9aa2ab',x-6,y-5+k*4,12,1);DR(g,'#f0c94a',x-8,y-9,2,18);DR(g,'#f0c94a',x+6,y-9,2,18)}}
const OUT = { mars: '#4a2a30', moon: '#33333f', ice: '#2c4258' };
/* the whole base on a map-sized canvas. plan from colonyplan.js; o: { broken {sys}, stock {crate, ice, metal} }; pass 'day' or 'lights' */
function paint(g, key, plan, o, pass) {
  OUTC = OUT[key] || OUT.mars;
  if (pass === 'lights') { for (const b of plan.items) { if (b.site) continue; const x = b.x + FITX[b.k], y = b.y; if (b.k === 'dome') { DR(g, 'rgba(255,224,150,.55)', x - b.r + 4, y - 6, b.r * 2 - 8, 9) } else if (b.k === 'food') DR(g, 'rgba(220,255,200,.55)', x - 22, y - 16, 44, 12); else { DR(g, '#ffe9a0', x - 14, y - 6, 4, 4); DR(g, '#ffe9a0', x + 2, y - 6, 4, 4) } } for (const j of plan.joints) DR(g, '#ff8a7a', j.x - 1, j.y - 1, 3, 3); return }
  const line = (pts, w, c) => { g.lineJoin = 'round'; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke() };
  if (!o.noPad && o.life) for (const tr of o.life.tracks) { g.beginPath(); for (const off of [-6, 6]) for (const [a, b] of tr) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * off, ny = (b[0] - a[0]) / L * off * 0.7; g.moveTo(a[0] + nx, a[1] + ny); g.lineTo(b[0] + nx, b[1] + ny) } g.lineWidth = 2; g.strokeStyle = 'rgba(30,18,30,.16)'; g.stroke() }
  for (const cb of plan.cables) { line(cb, 2.6, OUTC); line(cb, 1.1, '#f0c94a') }
  for (const t of plan.tubes) tubeF(g, t[0], t[1], t[2], t[3]);
  if (o.life) for (const p of o.life.plates) plateF(g, p.x, p.y, p.v);
  for (const b of plan.items) if (b.side) sleeveF(g, b.ex, b.ey, b.side, b.k === 'dome' || b.k === 'food');
  for (const b of plan.items) { const r = (b.r || 18) - 18, w = FITW[b.k] || [-30, 30]; patchF(g, b.x + (FITX[b.k] || 0) + w[0] - r, b.x + (FITX[b.k] || 0) + w[1] + r, b.y) }
  const list = [];
  for (const j of plan.joints) list.push({ y: j.y, fn: () => jointF(g, j.x, j.y) });
  for (const b of plan.items) list.push({ y: b.y, fn: () => b.site ? siteF(g, b.x + (FITX[b.k] || 0), b.y, b.prog) : buildF(g, b.k, b.x, b.y, b.front, b.r) });
  for (const f of plan.fields) list.push({ y: f.y, fn: () => f.site ? siteF(g, f.x, f.y, f.prog) : f.k === 'reactor' ? reactorF(g, f.x, f.y) : solarF(g, f.x, f.y) });
  const P = plan.pad; if (!o.noPad) list.push({ y: P.y, fn: () => { padF(g, P.x, P.y); if (o.stock.crate) crateF(g, P.x + 38, P.y + 6, '#e8873a', '#ffb877', Math.min(6, o.stock.crate)); if (o.stock.ice) crateF(g, P.x + 38, P.y + 30, '#cfe9f8', '#ffffff', Math.min(5, o.stock.ice)) } });
  list.sort((a, b) => a.y - b.y); for (const it of list) it.fn();
}
// the people and the rovers (1 art px = 1 map px); x,y = the feet or the middle of the ground under the wheels
function colonist(g,x,y,o={}){ // x,y = feet centre
  const {dir=1,step=0,band='#e8873a',skin='#e0b48a',hair='#3d2b1f',carry=null,out=OUTC,sit=0}=o;g.save();g.translate(Math.round(x),Math.round(y));g.scale(dir,1);
  DR(g,'rgba(0,0,0,.25)',-5,-1,11,2);
  // legs
  const a=step?1:0;DR(g,out,-4,-6,4,6);DR(g,out,0,-6,4,6);DR(g,'#e9e7df',-3,-6,2,4-a);DR(g,'#d3d1c8',1,-6,2,4-(1-a)*0);DR(g,'#6b6f78',-3,-2-a,3,2);DR(g,'#5a5e66',1,-2,3,2);
  // pack
  DR(g,out,-7,-13,3,8);DR(g,'#aab0b8',-6,-12,2,6);DR(g,'#c9ced4',-6,-12,2,1);
  // body
  DR(g,out,-5,-14,10,9);DR(g,'#f2f1ea',-4,-13,8,7);DR(g,'#d6d4cb',2,-13,2,7);DR(g,band,-4,-10,8,2);DR(g,'#8d939c',-4,-7,8,1);
  // arms
  if(carry){DR(g,out,3,-12,8,7);DR(g,carry,4,-11,6,5);DR(g,'rgba(255,255,255,.4)',4,-11,6,1);DR(g,out,1,-10,4,3);DR(g,'#f2f1ea',1,-10,3,2);DR(g,'#6b6f78',4,-10,1,2)}
  else{DR(g,out,3,-13+a,3,6);DR(g,'#e6e4dc',3,-12+a,2,4);DR(g,'#6b6f78',3,-8+a,2,1)}
  // helmet
  DR(g,out,-4,-23,8,1);DR(g,out,-5,-22,10,8);DR(g,out,-4,-14,8,1);DR(g,'#f7f6f1',-4,-22,8,8);DR(g,'#d6d4cb',-4,-22,1,8);
  DR(g,'#39424f',-2,-21,6,5);DR(g,skin,-1,-20,5,4);DR(g,hair,-1,-21,5,1);DR(g,hair,-2,-20,1,3);DR(g,'#222',2,-19,1,1);DR(g,'rgba(190,230,255,.55)',3,-21,1,2);
  DR(g,'#ffffff',-3,-22,3,1);g.restore()}
function roverSide(g,x,y,o={}){ // x,y = ground centre
  const {dir=1,cargo='#e8873a',out=OUTC}=o;g.save();g.translate(Math.round(x),Math.round(y));g.scale(dir,1);
  DR(g,'rgba(0,0,0,.25)',-21,-1,44,3);
  // bed and cargo
  if(cargo)for(let k=0;k<3;k++){DR(g,out,-19+k*8,-20,9,9);DR(g,cargo,-18+k*8,-19,7,7);DR(g,'rgba(255,255,255,.4)',-18+k*8,-19,7,1);DR(g,'rgba(0,0,0,.18)',-15+k*8,-18,1,6)}
  DR(g,out,-21,-13,42,8);DR(g,'#f2ede0',-20,-12,40,6);DR(g,'#fff',-20,-12,40,1);DR(g,'#d9d2c0',-20,-8,40,2);DR(g,'#e8873a',-20,-10,26,1);
  // cab
  DR(g,out,6,-24,14,13);DR(g,out,20,-21,2,10);DR(g,'#f2ede0',7,-23,13,11);DR(g,'#fff',7,-23,13,1);DR(g,'#39424f',11,-21,10,7);DR(g,'#7fc2ec',12,-20,9,5);DR(g,'#f7f6f1',13,-19,5,4);DR(g,'#e0b48a',15,-18,3,2);DR(g,'rgba(255,255,255,.7)',18,-20,2,1);
  DR(g,'#ffe9a0',21,-12,1,2);DR(g,'#8d919c',8,-30,1,6);DR(g,'#e8873a',9,-30,4,2);
  for(const wx of[-15,-2,12]){DR(g,out,wx-5,-8,10,8);DR(g,out,wx-4,-9,8,10);DR(g,'#3a3f48',wx-4,-7,8,6);DR(g,'#3a3f48',wx-3,-8,6,8);DR(g,'#aab0b8',wx-2,-6,4,4);DR(g,'#5a5f68',wx-1,-5,2,2);DR(g,'#565c66',wx-3,-7,3,1)}
  g.restore()}
function roverFront(g,x,y,o={}){const {out=OUTC}=o;g.save();g.translate(Math.round(x),Math.round(y));DR(g,'rgba(0,0,0,.25)',-12,-1,26,3);
  for(const s of[-1,1]){DR(g,out,s<0?-13:7,-10,6,11);DR(g,'#3a3f48',s<0?-12:8,-9,4,9);DR(g,'#565c66',s<0?-12:8,-7,4,1);DR(g,'#565c66',s<0?-12:8,-4,4,1)}
  DR(g,out,-9,-13,18,9);DR(g,'#f2ede0',-8,-12,16,7);DR(g,'#d9d2c0',-8,-7,16,2);DR(g,'#e8873a',-8,-9,16,1);DR(g,'#ffe9a0',-7,-11,2,2);DR(g,'#ffe9a0',5,-11,2,2);
  DR(g,out,-8,-25,16,13);DR(g,'#f2ede0',-7,-24,14,11);DR(g,'#fff',-7,-24,14,1);DR(g,'#39424f',-6,-22,12,7);DR(g,'#7fc2ec',-5,-21,10,5);DR(g,'#f7f6f1',-3,-20,5,4);DR(g,'#e0b48a',-2,-19,3,2);DR(g,'rgba(255,255,255,.7)',3,-21,1,2);DR(g,'#8d919c',-6,-31,1,6);DR(g,'#e8873a',-5,-31,4,2);g.restore()}
/* one building on its own, for its card: (x, y) is about the middle of its foot */
function portrait(g,key,k,x,y){OUTC=OUT[key]||OUT.mars;if(k==='dome')domeF(g,x,y+8,18);else if(k==='air'){airF(g,x,y+4)}else if(k==='water')waterF(g,x,y+4);else if(k==='food')greenF(g,x,y+4);else if(k==='shop'){shopF(g,x,y+2);shutF(g,x,y+2)}else if(k==='solar')solarF(g,x,y);else if(k==='reactor')reactorF(g,x,y+6);else siteF(g,x,y+10,.6)}
const parts = { use: key => { OUTC = OUT[key] || OUT.mars }, DR, dome: domeF, green: greenF, water: waterF, tube: tubeF };
return { paint, portrait, parts, FITX, FITW, colonist, roverSide, roverFront, lander: landerF };
})();
