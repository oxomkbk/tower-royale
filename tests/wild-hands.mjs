import assert from 'node:assert/strict';
import {Arena,styles,STEP} from '../src/wild/arena.js';
import {routeHands} from '../src/wild/intent.js';

function drill(hero='jianchen'){
  const events=[];
  const s=new Arena({hero,free:true,seed:7,emit:e=>events.push(e)});
  const m=s.me,v=s.spawn('zhenyue',0,2.2);
  Object.assign(m,{x:0,y:0,z:0,yaw:0});
  s.bot.think=()=>({});
  const p={pending:{},queue:new Set(),keys:new Set()};
  const frame=(dx=0,dz=0)=>{
    const a={dx,dz,yaw:0,locked:true,target:v};
    routeHands(s,p,a);p.queue.clear();s.step(a);
    return a;
  };
  const run=n=>{for(let i=0;i<n;i++)frame()};
  return {p,m,v,s,frame,run,events};
}

for(const hero in styles){
  // A single-frame guard requested near the end of a cast survives
  // key-up. It cannot guard before the recovery, or reset the cooldown.
  const {p,m,v,s,frame,run,events}=drill(hero);
  m.casting=STEP*5.5;m.attackCD=.54;
  p.queue.add('guard');run(5);
  assert.ok(!m.guard);
  frame();assert.ok(m.guard);
  p.keys.add('guard');p.queue.add('attack');
  frame();assert.ok(m.guard&&!m.windup);
  s.hurt(v,m,31,false,false,1);
  assert.ok(m.riposteTime&&m.parryCD);
  assert.ok(frame().attack);
  assert.equal(m.replyCut,v);
  assert.ok(!m.guard&&m.windup>0,'return needs its own wind-up');
  run(14);
  assert.equal(events.filter(e=>e.type==='swing').length,1);
  assert.equal(events.filter(e=>e.type==='hit'&&e.riposte).length,1);
  assert.ok(m.parryCD>0);
}
for(const steer of [0,-1]){
  const {p,m,frame,run}=drill();
  m.stun=STEP*4.5;
  p.queue.add('dash');frame(1);run(4);
  assert.ok(!m.dash);
  frame(steer);
  assert.ok(m.dash>0&&Math.abs(m.dashX-(steer||1))<.001,'flick retained, live stick wins');
}
{
  const {p,m,run}=drill();
  m.stun=.44;p.queue.add('guard');p.queue.add('attack');run(29);
  assert.ok(!m.guard&&!m.windup,'expired commands after a long stun');
  p.queue.add('guard');run(7);assert.ok(!m.guard,'tap is released');
}
{
  const {p,m,frame}=drill();
  p.queue.add('arts');p.queue.add('attack');
  const a=frame();
  assert.ok(a.arts&&!a.attack&&p.pending.attack>0);
  assert.ok(m.artsCD>0);
}
console.log('Hands OK • six guard-to-reply chains, tap expiry, directional dodge and action priority');
