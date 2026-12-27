// v0.42 #193: shortage by use (stone, metal), titles, locate spot, tech advice, stone order
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=require('./lib').HEAD+require('./lib').SRC.map(f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')+'\n;Object.assign(globalThis,{World,CFG,CN,concernsDay,respond,ordersOf,assignRoles,techAdvice,concernSpot,concernTitle,makeBp,responseState,SHORT});';
const ctx={console:{log(){},error(){}},Buffer,performance};vm.createContext(ctx);vm.runInContext(code,ctx);
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('FAIL',m)}};
require('./lib').oldPace(ctx.CFG);const w=new ctx.World(41,{map:'island'});for(let d=0;d<45;d++)for(let t=0;t<1200;t++)w.step();
const C=ctx.CN(w);
// a plenty of stone with nothing waiting raises nothing, even when the stock is a sliver of a big cap
w.stock.stone=5;for(const b of w.bps.slice())b.alive=false;for(let i=0;i<8;i++)ctx.concernsDay(w);
ok(!C.list.some(c=>c.key==='stone'),'low stone with no building waiting is not a concern');
// a site that needs more stone than the stores hold, for several days, is
const [x,y]=[w.cx+3,w.cy+3];const bp=ctx.makeBp(w,'house',x,y);bp.cost={wood:0,stone:200};bp.have={wood:0,stone:0};w.stock.stone=10;
for(let i=0;i<ctx.SHORT.days+1;i++)ctx.concernsDay(w);
const s=C.list.find(c=>c.key==='stone');ok(s,'stone concern after '+ctx.SHORT.days+' days of unmet need');
ok(s&&/waiting for 200 stone/.test(s.text)&&/hold 10|holds? 10|stores hold 10/.test(s.text),'text states need against stock: '+(s&&s.text));
ok(s&&/held up for want of stone/.test(s.title),'title states the problem: '+(s&&s.title));
ok(s&&s.at&&s.at.x===x&&s.at.y===y,'locate spot is the waiting site');
ok(s&&s.fix.includes('hands_stone'),'offers more hands on stone');
ok(ctx.respond(w,'hands_stone')&&ctx.ordersOf(w).stone,'stone order takes effect');
const miners0=w.vills.filter(v=>v.role==='miner').length;ctx.assignRoles(w);ok(w.vills.filter(v=>v.role==='miner').length>=miners0,'stone order does not reduce miners');
// enough stock ends it
w.stock.stone=500;for(let i=0;i<6;i++)ctx.concernsDay(w);ok(!C.list.some(c=>c.key==='stone'),'stone concern ends when the stores cover the need');
ok(ctx.concernTitle('power',null)==='The power stations are short of fuel','power concern has a real title');
ok(ctx.concernSpot(w,'pop_fall')===null,'a concern about people has no spot, so no Locate button');
ok(ctx.concernSpot(w,'food')===null||ctx.concernSpot(w,'food').x>=0,'a food spot is a real place or nothing');
console.log(`concerns_shortage: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
