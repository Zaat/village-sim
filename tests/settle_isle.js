// v0.49 (#245), v0.50 (#299: only an island of 300 tiles or more): an outpost on another island grows into a real settlement (villagers, homes, a store) when the home island is full
const L=require('./lib');const S=L.loadSim('World,CFG,deserializeWorld,siteRead,isleDay,isleHam,regionAt,homeRegion,cityState,placeFunnel,landRegions');
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
const w=L.loadCheckpoint(S,'a12h0_y24');
const C=S.cityState(w), home=S.homeRegion(w);
ok(w.out&&w.out.list.length>0,'the checkpoint has outposts');
// no sea outpost in the checkpoint: make one the way the council would (an active, settled outpost on a grassy tile of another landmass)
const R=S.landRegions(w);let o=null,best=0;
for(let y=4;y<S.CFG.H-4&&!o;y+=3)for(let x=4;x<S.CFG.W-4;x+=3){const r=R.label[y*S.CFG.W+x];if(!r||r===home||R.sizes[r]<300)continue;const sr=S.siteRead(w,x,y);if(sr.grass>=60&&sr.grass>best){best=sr.grass;o={id:w.out.next++,name:'Test Isle',x,y,role:'farm',mode:'sea',state:'active',day:w.day-30,pop:12,fl:8,founders:[],leader:'Test',loyalty:0.7,temper:0,stage:0,cap:12,cargo:[],log:[],food:0,wood:0,stone:0,rich:1}}}
ok(!!o,'there is grass on another landmass');
if(o)w.out.list.push(o);
if(o){
  o.pop=Math.max(o.pop,10);o.loyalty=Math.max(o.loyalty,0.6);w.stock.wood=Math.max(w.stock.wood,200);w.stock.food=Math.max(w.stock.food,w.pop+200);
  w.noRoom=w.day;C.nextIsle=0;const before=w.vills.length,isles0=C.hamlets.filter(h=>S.isleHam(w,h)).length;
  for(let i=0;i<3&&!C.hamlets.some(h=>S.isleHam(w,h));i++){w.noRoom=w.day;C.nextIsle=0;S.isleDay(w)}
  const h=C.hamlets.find(h=>S.isleHam(w,h));
  ok(!!h,'an island settlement was founded');
  if(h){
    ok(o.state==='gone'&&o.fate==='settled','the outpost is recorded as settled');
    const here=w.vills.filter(v=>S.regionAt(w,v.x,v.y)===S.regionAt(w,h.x,h.y)).length;ok(here>=6,'real villagers live there ('+here+')');
    let houses=0,stores=0;for(const b of w.buildings.values()){if(S.regionAt(w,b.x,b.y)!==S.regionAt(w,h.x,h.y))continue;if(b.type==='house')houses++;if(b.type==='store')stores++}
    ok(houses>=1&&stores>=1,'it has homes and a store ('+houses+', '+stores+')');
    // two more years: nothing breaks, the settlement keeps people and keeps building
    for(let t=0;t<2*4*S.CFG.DPS*1200;t++)w.step();
    const here2=w.vills.filter(v=>S.regionAt(w,v.x,v.y)===S.regionAt(w,h.x,h.y)).length;
    ok(here2>=3,'the island settlement lives on ('+here2+' people after two years)');
    ok(!(w.faults&&w.faults.length),'no faults ('+(w.faults&&w.faults.length)+')');
  }
}
console.log(`settle_isle: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
