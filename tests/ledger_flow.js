// v0.42 flow ledger: every change of a store is booked, the books reconcile with the real stock each day, and nothing bypasses the Proxy
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=require('./lib').HEAD+require('./lib').SRC.map(f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')+'\n;Object.assign(globalThis,{World,CFG,LEDGER_KEYS,ledgerRate,daysLeft,claimedStock,serializeWorld,deserializeWorld,dealPreview,makeBp,TRADE_KEYS});';
const ctx={console:{log(){},error(){}},Buffer,performance};vm.createContext(ctx);vm.runInContext(code,ctx);
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('FAIL',m)}};
require('./lib').oldPace(ctx.CFG);const w=new ctx.World(41,{map:'island'});for(let d=0;d<60;d++)for(let t=0;t<1200;t++)w.step();
const H=w.ledger.hist;ok(H.length>=10,'a history of closed days is kept: '+H.length);
let worst=0,total=0,other=0;
for(const r of H)for(const k of ctx.LEDGER_KEYS){const e=r.flow[k]||{in:{},out:{}},sum=o=>Object.values(o).reduce((a,b)=>a+b,0),net=sum(e.in)-sum(e.out),real=r.close[k]-r.open[k];worst=Math.max(worst,Math.abs(net-real));total+=sum(e.in)+sum(e.out);other+=(e.in.other||0)+(e.out.other||0)}
ok(worst<1e-6,'books reconcile with the real stock change every day (worst gap '+worst.toFixed(8)+')');
ok(total>0,'flows were booked ('+Math.round(total)+')');
const r=ctx.ledgerRate(w,'food');ok(r.n>=3&&r.in>0&&r.out>0,'food has real inflow and outflow rates: '+JSON.stringify({in:+r.in.toFixed(1),out:+r.out.toFixed(1)}));
const tags=Object.keys(r.by);ok(tags.includes('work')||tags.includes('crowd')||tags.includes('upkeep'),'flows carry a source tag: '+tags.join(','));
// a drain shows up as days left
w.stock.food=50;const before=w.ledger.cur.food;ok(w.ledger.cur.food&&Object.keys(w.ledger.cur.food.out).length>0,'a drop is booked as an outflow today');
// save and load keep the stock and re-arm the ledger
const d=JSON.parse(JSON.stringify(ctx.serializeWorld(w)));const w2=ctx.deserializeWorld(d);w2.stock.wood+=10;ok(w2.ledger&&w2.ledger.cur.wood&&Object.keys(w2.ledger.cur.wood.in).length>0,'a loaded world books its stock changes too');
// claimed stock: trade never sells what a waiting building has claimed
w.stock.stone=300;w.stock.wood=50;w.stock.food=100;const tg=ctx.dealPreview(w,'sell',{cap:500});
const free=tg.sell.stone||0;for(const b of w.bps.slice())b.alive=false;const bp=ctx.makeBp(w,'house',w.cx+4,w.cy+4);bp.cost={wood:0,stone:280};bp.have={wood:0,stone:0};
const tg2=ctx.dealPreview(w,'sell',{cap:500});ok((tg2.sell.stone||0)<free||free===0,'a waiting building\'s stone is not offered for sale ('+free+' -> '+(tg2.sell.stone||0)+')');
ok(ctx.claimedStock(w,'stone')>=280,'claimed stone counts the waiting site: '+ctx.claimedStock(w,'stone'));
console.log(`ledger_flow: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
