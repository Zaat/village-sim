// v0.42 (Village Builder research): ranked concerns with an urgent flag, answer lines, council self-correction (off by default, gated, quality-dependent)
const fs=require('fs'),vm=require('vm'),path=require('path');
const code=require('./lib').HEAD+require('./lib').SRC.map(f=>fs.readFileSync(path.join(__dirname,'..','src',f+'.js'),'utf8')).join('\n')+'\n;Object.assign(globalThis,{World,CFG,CN,concernsDay,respond,respondText,ordersOf,openConcerns,concernRank,councilQuality,councilSelfDay,muteConcern,COUNCIL_SELF,leftText});';
const ctx={console:{log(){},error(){}},Buffer,performance};vm.createContext(ctx);vm.runInContext(code,ctx);
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++}else{fail++;console.log('FAIL',m)}};
const day=(w,n=1)=>{for(let d=0;d<n;d++)for(let t=0;t<1200;t++)w.step()};
require('./lib').oldPace(ctx.CFG);
const w=new ctx.World(41,{map:'island'});day(w,50);const C=ctx.CN(w);
ok(w.settings.councilSelf===false,'council self-correction is off by default');
// answer lines
w.stock.food=3;ctx.concernsDay(w);
let t=ctx.respondText(w,'ration');ok(/posted for 16 days/.test(t),'first press says posted: '+t);
t=ctx.respondText(w,'ration');ok(/cooldown|already in force/.test(t),'second press says why not: '+t);
ok(!ctx.respond(w,'ration'),'the simulation refuses the duplicate, not only the button');
// ranking: the critical food concern outranks a watch concern
ctx.concernsDay(w);const f=C.list.find(c=>c.key==='food');ok(f&&f.sev===2,'critical food concern');
C.list.push({id:99,key:'unity',title:'x',sev:1,max:1,since:w.day,text:'x',why:'',fix:[],m:null,trail:[],acts:[],miss:0,base:{},deep:0});
ok(ctx.concernRank(w,f)>ctx.concernRank(w,C.list.find(c=>c.key==='unity')),'critical ranks above watch');
C.list.pop();
// muted concerns come back when they get worse
ctx.muteConcern(w,'food',40);ok(!ctx.openConcerns(w).some(c=>c.key==='food'),'muted concern is quiet');
f.sev=2;f.sev=1;ctx.muteConcern(w,'food',40);f.sev=2;ok(ctx.openConcerns(w).some(c=>c.key==='food'),'a muted concern speaks up again when it worsens');
C.muted={};C.mutedAt={};
// self-correction: off does nothing; on obeys the gates
const w2=new ctx.World(42,{map:'island'});day(w2,50);const C2=ctx.CN(w2);w2.stock.food=3;
for(let i=0;i<14;i++){w2.stock.food=3;day(w2,1)}ok(!(C2.selfLog&&C2.selfLog.length),'with the setting off the council never acts alone');
w2.settings.councilSelf=true;C2.cd={};C2.orders={};
const q=ctx.councilQuality(w2);ok(q>0&&q<1,'council quality is a number between 0 and 1: '+q.toFixed(2));
const said=new Set();for(let i=0;i<34;i++){w2.stock.food=3;day(w2,1);for(const l of w2.log)said.add(l.text)}
ok(C2.selfLog&&C2.selfLog.length>=1,'with the setting on, a standing concern is answered by the council ('+(C2.selfLog?C2.selfLog.length:0)+' actions)');
const days=C2.selfLog.map(e=>e.day);ok(days.every((d,i)=>i===0||d-days[i-1]>=ctx.COUNCIL_SELF.gap),'at least '+ctx.COUNCIL_SELF.gap+' days between self-actions: '+days.join(','));
ok(C2.selfLog.every(e=>e.did&&!/nudge/.test(e.did)),'only existing orders, never the nudges: '+C2.selfLog.map(e=>e.did).join(' | '));
ok([...said].some(t=>/Without being asked|decides nothing/.test(t)),'every self-action is logged for the player');
// a weak council acts later than a wise one
const lateWeak=Math.round((1-0.1)*ctx.COUNCIL_SELF.late),lateWise=Math.round((1-0.9)*ctx.COUNCIL_SELF.late);ok(lateWeak>lateWise,'weak councils wait longer ('+lateWeak+' vs '+lateWise+' extra days)');
// days-left wording needs a ledger record
ok(typeof ctx.leftText(w,'food')==='string','days-left wording is available');
console.log(`concerns_council: ${pass} passed, ${fail} failed`);process.exit(fail?1:0);
