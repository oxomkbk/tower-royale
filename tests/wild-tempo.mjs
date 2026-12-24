import assert from 'node:assert/strict';
import {Arena,styles} from '../src/wild/arena.js';
import {armLink,tunedLink} from '../src/wild/links.js';
import {chargeEdge} from '../src/wild/chime.js';
import {canPursue} from '../src/wild/exchange.js';
import {AutoPilot} from '../src/wild/auto.js';
import {weapon} from '../src/wild/footwork.js';

function trial(hero='jianchen',d=2.6){
  const log=[];
  const s=new Arena({hero,seed:21,free:true,emit:e=>log.push(e)});
  const u=s.me,v=s.spawn('lingxiao',0,d);
  Object.assign(u,{x:0,y:0,z:0,yaw:0,energy:0});
  s.bot.think=()=>({});
  const tick=(n,ai)=>{while(n-->0)s.step(ai?.next()||{})};
  const miss=()=>{
    Object.assign(v,{combo:2,cutTarget:u,slashYaw:0});
    s.strike(v);
  };
  return {s,u,v,log,tick,miss};
}

// A near miss is a short permission for the original opponent. It gives
// no damage up front. One contact pays out, never every tick of a cleave.
for(const hero in styles){
  const {s,u,v,log,tick,miss}=trial(hero);
  miss();
  assert.ok(canPursue(s,u,v,0)&&!canPursue(s,u,v,Math.PI));
  assert.ok(!canPursue(s,u,s.spawn('jianchen',2,2),0));
  u.artsCD=4;u.attackCD=.11;
  s.step({attack:true,target:v,yaw:0});
  assert.ok(!u.openTime&&u.pursuitCut===v&&u.windup&&v.hp===v.maxHp,hero);
  tick(16);
  const hits=log.filter(e=>e.type==='hit'&&e.pursuit);
  assert.equal(hits.length,1);
  assert.equal(hits[0].target,v);
  assert.equal(hits[0].damage,weapon(hero).damage[0]);
  assert.ok(u.artsCD<3.2&&u.energy>=10);
}
for(const d of [2.6,6]){
  const {u,v,tick,miss}=trial('lingxiao',d);
  miss();
  assert.equal(u.openTarget,d<5?v:null);
  tick(35);assert.equal(u.openTarget,null);
}
for(const [combo,stamina,earned] of [[2,100,false],[3,19,false],[4,100,true]]){
  const {s,u,v}=trial();
  Object.assign(u,{guard:true,guardTime:.44,stamina});
  s.hurt(v,u,40,combo>=3,false,combo);
  assert.equal(!!u.openTime,earned);
}
{
  const {s,u,v,log,tick,miss}=trial();
  const ai=new AutoPilot(s,v);
  u.artsCD=3;
  miss();tick(1,ai);
  assert.ok(!u.pursuitCut,'give the attacker a reaction window');
  tick(30,ai);
  assert.ok(log.some(e=>e.type==='hit'&&e.pursuit));
  ai.release();
}
for(const wait of [0,32]){
  const {s,u,v,tick}=trial('lingxiao');
  s.step({attack:true,target:v});tick(11+wait);
  s.step({arts:true,target:v});tick(18);
  assert.ok(u.linkTime);
  assert.equal(tunedLink(s,u),!wait,'same-target weapon → X has a real time limit');
}
{
  const {s,u,v,tick}=trial();
  u.notes=2;u.noteEnd=s.time+2;
  chargeEdge(s,u,v);armLink(u,{x:0,y:0,z:0},v);
  assert.ok(tunedLink(s,u));
  u.stamina=10;s.step({arts:true,target:v});
  assert.ok(tunedLink(s,u)&&!u.flow);
  tick(250);armLink(u,{x:0,y:0,z:0},v);
  assert.ok(!tunedLink(s,u));
}

// Compare actual hit shapes with exactly the same opponents on both casts.
const ranges={jianchen:2.3,yueying:2.4,lingxiao:9,zhuguang:8,zhenyue:6.95,leisun:6};
for(const hero in styles)for(const powered of [false,true]){
  const {s,u,v,log,tick}=trial(hero,ranges[hero]);
  // Leave room for the longer lance without spawning inside the river bank.
  if(hero==='lingxiao'){u.z-=4;v.x=0;v.z=u.z+ranges[hero]}
  const rear=hero==='jianchen'?s.spawn('yueying',0,-2):null;
  if(hero==='leisun')for(let j=1;j<=4;j++)s.spawn('jianchen',1.7*j,6);
  armLink(u,{x:0,y:0,z:4},v,0,powered);
  s.step({arts:true,target:v});
  assert.ok(u.flow&&u.stamina===88);
  assert.equal(u.flow.tuned,powered);
  assert.ok(!u.linkTime&&!tunedLink(s,u));
  if(hero==='yueying')assert.equal(u.immune>0,powered);
  for(let i=0;i<29&&u.flow;i++)tick(1);
  const e=log.find(e=>e.type==='flowHit');
  assert.equal(e.tuned,powered);
  if(rear)assert.equal(rear.hp<rear.maxHp,powered);
  if(hero==='lingxiao'||hero==='zhenyue')assert.equal(v.hp<v.maxHp,powered,hero);
  if(hero==='zhenyue')assert.equal(v.stamina<90,powered);
  if(hero==='leisun')assert.equal(e.points.length,powered?5:3);
  if(hero==='zhuguang'){
    assert.equal(s.arrows.length,powered?5:3);
    tick(24);assert.equal(v.maxHp-v.hp,36);
  }
}
console.log('Tempo OK • whiffs, guard, expiry, O, hit confirms and six distinct powered recasts');
