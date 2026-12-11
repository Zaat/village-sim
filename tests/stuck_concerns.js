// v0.49 (#272): the four "stuck" concerns (no room, research held up, age held back, colony ship cannot launch) and the Look-for-new-ground order
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=require('./lib').SRC.map(f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')+'\n;Object.assign(globalThis,{World,CFG,CN,concernsDay,stuckRules,RESPONSES,ordersOf,SP,councilRecord,concernRecord});';
const ctx={console:{log(){},error(){}},Buffer,performance};vm.createContext(ctx);vm.runInContext(code,ctx);
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('FAIL',m)}};
require('./lib').oldPace(ctx.CFG);const w=new ctx.World(41,{map:'island'});for(let d=0;d<50;d++)for(let t=0;t<1200;t++)w.step();
const C=ctx.CN(w);
// a calm village raises none of the four
let found=[];for(let i=0;i<30;i++)ctx.stuckRules(w,C,found);
ok(!found.length,'a village with room, research and no colony plan raises none of them');
// no room: needs the village to have been out of room, with nothing reachable, for a week and a bit
const pf=ctx.placeFunnel;ctx.placeFunnel=()=>({free:14,reach:1});w.pop=Math.max(w.pop,40);
found=[];for(let i=0;i<10;i++){w.noRoom=w.day;ctx.stuckRules(w,C,found)}
ok(found.some(f=>f.key==='land'&&f.fix.includes('settle')&&/bridge|settlement|boats/.test(f.why)),'out of room for days raises the land concern with ways to open more');
found=[];ctx.placeFunnel=()=>({free:30,reach:40});C.stuck.land=0;for(let i=0;i<10;i++){w.noRoom=w.day;ctx.stuckRules(w,C,found)}
ok(!found.some(f=>f.key==='land'),'room that can be reached raises nothing');
ctx.placeFunnel=pf;
// colony ship: missing pieces for a long time, once the village knows how
const cb=ctx.colonyBlockers;w.tech.known.offworld=true;ctx.colonyBlockers=()=>['there is no launch site','the treasury holds 10 of the 900 coins'];
found=[];C.stuck.launch=0;for(let i=0;i<30;i++)ctx.stuckRules(w,C,found);
ok(found.some(f=>f.key==='launch'&&/launch site/.test(f.why)),'a colony ship held up for weeks says what is missing');
ctx.colonyBlockers=cb;delete w.tech.known.offworld;
// like the other concerns: critical once they have stood a long time, and graded in the council record
ctx.placeFunnel=()=>({free:14,reach:1});C.stuck.land=0;found=[];for(let i=0;i<70;i++){w.noRoom=w.day;ctx.stuckRules(w,C,found)}
ok(found.some(f=>f.key==='land'&&f.sev===1)&&found.some(f=>f.key==='land'&&f.sev===2),'a land concern starts as a watch and turns critical when it stands long');
ctx.placeFunnel=pf;
// the order
const R=ctx.RESPONSES.settle;ok(R&&typeof R.run==='function'&&R.can(w)==='','settle order is available');
w.city=w.city||{hamlets:[],nextHam:99999};w.city.nextHam=99999;w.stock.wood=100;R.run(w);ok(w.city.nextHam<=w.day,'the order brings the next settlement forward');
ok(ctx.CN(w).orders.settle>w.day&&R.can(w)==='Already looking','and cannot be given twice');
console.log(`stuck_concerns: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
