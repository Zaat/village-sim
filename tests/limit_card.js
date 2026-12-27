// v0.50 (#291, #293): the order brake has no floor and rises with police, and the limit card names one cause at a time
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=require('./lib').HEAD+require('./lib').SRC.map(f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')+'\n;Object.assign(globalThis,{World,CFG,CN,concernsDay,stuckRules,limitRules,limitCause,orderCapacity,svcFx,prosperityDay,techFx,svcWorking,growthStatus});';
const ctx={console:{log(){},error(){}},Buffer,performance};vm.createContext(ctx);vm.runInContext(code,ctx);
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('FAIL',m)}};
const BITE=ctx.CFG.ORDER_BITE;require('./lib').oldPace(ctx.CFG);ctx.CFG.ORDER_BITE=BITE;const w=new ctx.World(41,{map:'island'});for(let d=0;d<50;d++)for(let t=0;t<1200;t++)w.step();
const C=ctx.CN(w);let P=0;const setPop=n=>{P=n};Object.defineProperty(w,'pop',{get:()=>P,configurable:true});setPop(200);
// the brake: smooth, no floor, police raise the limit
const base=ctx.orderCapacity(w).keep;ok(base>0,'the village has an order limit');
const sv=ctx.svcFx;ctx.svcFx=()=>({police:1});const withPol=ctx.orderCapacity(w).keep;ctx.svcFx=sv;
ok(withPol>base*1.2,'police coverage raises the limit');
setPop(base*2);ctx.prosperityDay(w);const o1=w.order;setPop(base*8);ctx.prosperityDay(w);const o2=w.order;setPop(base*60);ctx.prosperityDay(w);const o3=w.order;
ok(o1<1&&o2<o1&&o3<o2&&o3>0,'order falls smoothly as the village outgrows its limit and has no floor ('+[o1,o2,o3].map(x=>x.toFixed(3))+')');
ok(w.orderKeep>0,'the limit is kept for the card');
// the card
const fresh=()=>{w.orderKeep=0;w.order=1;w.trees=w.trees0;C.limit=null;C.gate={};C.pop=Array(100).fill(500);setPop(500);w.stock.wood=500};
fresh();ok(ctx.limitCause(w,C)===null,'a growing or well-supplied village raises no card (flat but no cause)');
C.gate={land:{d:20,bridge:false,boats:false}};let c=ctx.limitCause(w,C);ok(c&&c.id==='land'&&/new world/.test(c.todo),'no room: names it and what could open more');
C.gate={land:{d:20},research:'a neighbour'};ok(ctx.limitCause(w,C).id==='land','one cause at a time: no room comes before research');
C.gate={research:'a neighbour who trades'};c=ctx.limitCause(w,C);ok(c&&c.id==='research','a research gate nothing can open is a card cause even while the village still grows');
C.gate={};C.pop=Array(100).fill(300);setPop(300);ok(ctx.limitCause(w,C)===null,'a growing village (300 now vs 300 before is flat, but no cause) raises none');
fresh();w.stock.wood=0;w.trees=3;ok(ctx.limitCause(w,C).id==='wood','no timber is a cause when growth is flat');
fresh();w.tech.known.lawcodes=true;w.orderKeep=100;w.order=0.5;ok(ctx.limitCause(w,C).id==='order'&&/police/i.test(ctx.limitCause(w,C).todo),'too little order for the size is a cause, with what raises it');
w.order=1;ok(ctx.limitCause(w,C)===null,'order is not named while the brake is not biting');
// a cause must stand 12 days before the card changes to it; "Got it" folds, a new cause unfolds
fresh();C.gate={research:'x'};for(let i=0;i<2;i++)ctx.limitRules(w,C);ok(C.limit&&C.limit.id==='research'&&C.limit.size==='City','the first cause shows at once, titled by size');
C.limit.got=true;w.stock.wood=0;w.trees=3;for(let i=0;i<5;i++)ctx.limitRules(w,C);ok(C.limit.id==='research'&&C.limit.got,'a new cause does not flicker in');
for(let i=0;i<14;i++)ctx.limitRules(w,C);ok(C.limit.id==='wood'&&!C.limit.got,'after twelve days the card changes and is open again');
w.stock.wood=500;w.trees=w.trees0+999;C.gate={};for(let i=0;i<14;i++)ctx.limitRules(w,C);ok(C.limit===null,'the card goes when the cause is gone');
// v0.52 (#326): with every lever used up there is no card; the growth line says so instead
{ const oc = ctx.orderCapacity; w.tech.known.lawcodes = true; w.tech.known.telegraph = true; ctx.orderCapacity = () => ({ keep: 100, def: 3, auth: 1, police: 1.75, cov: 1.5, halls: 5, hall: 1.5 });
  fresh(); w.orderKeep = 100; w.order = 0.5; ok(ctx.limitCause(w, C) === null, 'no lever left: no limit card (v0.52)');
  ok(ctx.growthStatus(w, C).reasons.some(r => /size it can keep in order/.test(r)), 'no lever left: the growth line says the town is at the size it can keep in order');
  ctx.orderCapacity = oc }
console.log(`limit_card: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
