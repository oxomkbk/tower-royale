import assert from 'node:assert/strict';
import {Arena,styles,STEP} from '../src/wild/arena.js';
import {AutoPilot,takeTap} from '../src/wild/auto.js';
import {weapon} from '../src/wild/footwork.js';

function drill(hero,d=2.45){
  const log=[];
  const s=new Arena({hero,seed:1,free:true,emit:e=>log.push({...e,tick:s.tick})});
  const m=s.me,v=s.spawn('lingxiao',0,d);
  Object.assign(m,{x:0,y:0,z:0,yaw:0,energy:0});
  v.hp=v.maxHp=1e4;
  s.bot.think=()=>({});
  const frames=(n,f=()=>({}))=>{for(let i=0;i<n;i++)s.step(f())};
  return {s,m,v,frames,log};
}
function catchBlade(s,m,v,arrow=false){
  Object.assign(m,{guard:true,guardTime:.12,attackCD:.56,stamina:50,dashCD:.7,artsCD:4});
  s.hurt(v,m,35,false,arrow,arrow?0:1);
}

// Manual, buffered and assisted replies must all use real wind-up and range.
for(const hero in styles){
  const {s,m,v,frames,log}=drill(hero);
  catchBlade(s,m,v);
  assert.ok(m.riposteTime>0&&v.stun);
  assert.ok(takeTap(s,{attack:STEP*3},'attack'));
  s.step({guard:true,attack:true,yaw:0,target:v});
  assert.ok(!m.guard&&m.windup&&m.replyCut===v&&!m.riposteTime);
  assert.equal(v.hp,v.maxHp);
  frames(16);
  const hits=log.filter(e=>e.type==='hit'&&e.riposte);
  assert.equal(hits.length,1,hero);
  assert.equal(hits[0].damage,weapon(hero).damage[0]+10);
  assert.equal(hits[0].target,v);
  if(hero==='jianchen')assert.ok(m.artsCD<1.8);
  if(hero==='yueying')assert.equal(m.dashCD,0);
  if(hero==='lingxiao')assert.ok(v.air&&v.vy>0);
  if(hero==='zhenyue')assert.ok(v.stamina<80);
  if(hero==='leisun')assert.ok(Math.abs(m.x)>.45);
  if(hero==='zhuguang')assert.ok(m.z<-.6);
  frames(30,()=>({attack:true,target:v}));
  assert.equal(log.filter(e=>e.type==='hit'&&e.riposte).length,1);

  const auto=drill(hero);
  catchBlade(auto.s,auto.m,auto.v);
  const ai=new AutoPilot(auto.s,auto.v);
  auto.frames(34,()=>ai.next());
  assert.ok(auto.log.some(e=>e.type==='hit'&&e.riposte),hero+' can answer after O');
  ai.release();
}
for(const scenario of ['arrow','timeout','miss','blocked','interrupted','behind']){
  const {s,m,v,frames,log}=drill('jianchen');
  catchBlade(s,m,v,scenario==='arrow');
  if(scenario==='timeout')frames(54);
  if(scenario==='behind')v.z=-3;
  s.step({attack:true,target:v,yaw:0});
  if(scenario==='miss')v.x=12;
  if(scenario==='blocked'){
    v.stun=0;v.guardTime=.5;
    s.bot.think=()=>({guard:true,yaw:Math.PI});
  }
  if(scenario==='interrupted'){m.dashCD=0;s.step({dash:true,dx:1});assert.ok(m.dash)}
  frames(16);
  assert.ok(!log.some(e=>e.type==='hit'&&e.riposte),scenario);
}

// First cut → X → second X → second cut. Swap or guard before the
// recast lands and there must be no carried combo.
for(const scenario of ['keep','guard','swap']){
  const {s,m,v,frames,log}=drill('lingxiao');
  s.step({attack:true,target:v});frames(11);
  assert.ok(m.lastClash?.target===v);
  s.step({arts:true,target:v});frames(18);
  assert.ok(m.linkTime>0&&m.linkChain===1);
  const w=scenario==='swap'?s.spawn('jianchen',2.8,1):v;
  s.step({arts:true,target:w});
  if(scenario==='guard'){
    v.stun=0;v.guardTime=.5;
    s.bot.think=()=>({guard:true,yaw:Math.PI});
  }
  frames(27);
  assert.equal(log.filter(e=>e.type==='hit'&&e.weave).length,1);
  assert.equal(!!m.bridge,scenario==='keep',scenario);
  if(scenario==='keep'){
    s.step({attack:true,target:v,yaw:Math.atan2(v.x-m.x,v.z-m.z)});
    assert.equal(m.combo,2);
  }
}

// The lead should point into a strafe. Reversing after release must be
// able to beat the projectile instead of dragging the cast with the foe.
for(const hero of ['leisun','zhuguang']){
  const {s,m,v,frames,log}=drill(hero,9);
  v.vx=5;
  s.step({arts:true,target:v});
  const point=s.pending[0].to;
  assert.ok(point.x>1);
  const x=point.x;
  v.x=-3.8;
  frames(26);
  assert.equal(point.x,x);
  assert.ok(!log.some(e=>e.type==='hit'));
  assert.equal(m.linkTime,0);
}
// A held guard or a missed normal cannot feed a skill confirm. Multiple
// waves of one ultimate count once, even when all three damage the target.
for(const kind of ['guard','miss','hit']){
  const {s,m,v,frames,log}=drill('jianchen');
  if(kind==='guard'){
    v.guardTime=.5;
    s.bot.think=()=>({guard:true,yaw:Math.PI});
  }
  s.step({attack:true,target:v});
  if(kind==='miss')v.x=4;
  frames(10);
  assert.equal(m.lastClash.result,kind);
  s.bot.think=()=>({});v.x=0;
  m.energy=100;
  s.step({ult:true,target:v});
  frames(42);
  assert.equal(log.filter(e=>e.type==='hit'&&e.weave).length,kind==='hit'?1:0);
}

// A stationary opponent exposes opening cadence. None of these inputs
// may be replayed from a scripted rotation after the target dies.
for(const hero in styles){
  const {s,m,v,frames,log}=drill(hero);
  frames(184,()=>s.bot.assist(v));
  const own=log.filter(e=>e.u===m);
  const keys=own.filter(e=>['swing','shot','arts','flow','dash','plunge'].includes(e.type));
  const sequence=keys.map(e=>e.type==='swing'?e.combo:e.type);
  if(hero==='lingxiao')assert.deepEqual(sequence.slice(0,4),[1,'arts','flow',2]);
  if(hero==='jianchen'||hero==='zhenyue')assert.deepEqual(sequence.slice(0,3),[1,2,'arts']);
  if(hero==='yueying')assert.deepEqual(sequence.slice(0,5),[1,2,3,4,'plunge']);
  if(hero==='zhuguang')assert.deepEqual(sequence.slice(0,3),['dash','shot','arts']);
  if(hero==='leisun')assert.deepEqual(sequence.slice(0,4),['dash','shot','shot','arts']);
  v.dead=true;
  const next=s.bot.assist(v);
  assert.ok(!next.arts&&!next.attack&&!next.ult);
}
console.log('Exchanges OK • six ripostes, manual/O, guard, expiry, interrupt, skill confirms and six openings');
