import assert from 'node:assert/strict';
import {Arena} from '../src/wild/arena.js';
import {AutoPilot} from '../src/wild/auto.js';
import {chargeEdge} from '../src/wild/chime.js';

function duel(){
  const log=[],s=new Arena({free:true,seed:97,emit:e=>log.push(e.type)});
  const m=s.me,v=s.spawn('lingxiao',0,2.5);
  Object.assign(m,{x:0,z:0,y:0,yaw:0});
  Object.assign(v,{yaw:Math.PI,hp:999,maxHp:999});
  s.bot.think=()=>({yaw:Math.PI});
  return {s,m,v,log};
}
{
  const {s,m,v,log}=duel();
  Object.assign(m,{stamina:54,artsCD:4});
  s.hurt(m,v,10,false,false,1);
  const pilot=new AutoPilot(s,v);
  assert.equal(m.notes,1);
  pilot.release();
  assert.equal(m.notes,1);
  s.hurt(m,v,10,false,false,1);
  assert.equal(m.notes,1);
  for(let i=0;i<147;i++)s.step({});
  assert.equal(m.notes,0);
  assert.ok(!log.includes('chime'));
}
{
  const {s,m,v,log}=duel();
  Object.assign(m,{stamina:69,artsCD:3,guard:true,guardTime:.1});
  s.hurt(v,m,50);
  assert.equal(m.notes,2);assert.equal(m.hp,m.maxHp);
  s.hurt(m,v,25,false,false,1);
  assert.equal(m.notes,0);assert.equal(m.stamina,85);assert.equal(m.artsCD,2);
  assert.equal(v.hp,974);
  assert.deepEqual(log,['parry','hit','chime']);
  chargeEdge(s,m,v,true);
  assert.equal(m.notes,0);
}
{
  const {s,m,v,log}=duel();
  m.dash=.12;m.immune=.16;
  s.hurt(v,m,33);
  assert.equal(m.notes,2);
  v.guard=true;v.guardTime=.46;
  s.hurt(m,v,25,false,false,1);
  assert.ok(!log.includes('chime'));
  m.dash=m.immune=0;v.guard=false;
  s.hurt(m,v,20,false,true,0); // A spell pulse is not a basic shot.
  assert.equal(m.notes,2);
  s.shoot(m);
  for(let i=0;i<8;i++)s.step({});
  assert.equal(log.filter(t=>t==='chime').length,1);
}
{
  const {s,m,v,log}=duel();
  for(let i=0;i<101;i++)s.step({attack:true,target:v,yaw:0});
  assert.equal(log.filter(t=>t==='chime').length,1);
  assert.equal(log.filter(t=>t==='finisher').length,1);
  assert.equal(m.notes,0);
}
console.log('Chime OK • parry, perfect dodge, arrow, expiry, one per strike, cooldown, handoff and launcher');
