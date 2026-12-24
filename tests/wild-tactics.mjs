/** Replay a telegraphed flank, then play out a double-jump punish. */
import assert from 'node:assert/strict';
import {Arena,STEP} from '../src/wild/arena.js';
import {finishArts} from '../src/wild/arts.js';
import {AutoPilot,bufferTaps} from '../src/wild/auto.js';
import {PERCHES} from '../src/wild/realm.js';

{
  const s=new Arena({free:true,seed:19}),m=s.me;
  Object.assign(m,{x:0,z:0,y:0,yaw:0,attackCD:5,immune:0});
  const v=s.spawn('jianchen',0,2.7),w=s.spawn('yueying',2.45,0);
  s.free=false;
  let dodged=false;
  for(let i=0;i<24;i++){
    if(i===8)Object.assign(w,{windup:.27,slashYaw:-Math.PI/2,combo:4});
    const k=s.bot.assist(v);
    assert.equal(k.target,v);
    if(i<13)assert.ok(!k.guard&&!k.dash);
    if(k.dash){
      assert.ok(k.dx<0 && w.windup>0,'leave the flank before impact');
      dodged=true;
      break;
    }
    w.windup=Math.max(0,w.windup-STEP);
    s.time+=STEP;
  }
  assert.ok(dodged);
}

for(const earned of [false,true]){
  const events=[];
  const s=new Arena({free:true,seed:22,emit:e=>events.push(e.type)}),m=s.me;
  Object.assign(m,{x:0,z:0,y:0,yaw:0});
  if(earned)s.boons.add('bird');
  const rival=s.spawn('lingxiao',0,2.6);
  s.bot.think=()=>({guard:true,yaw:Math.PI});
  for(let n=0;n<75;n++)s.step(s.bot.assist(rival));
  const air=events.filter(x=>['jump','lift','plunge','crash'].includes(x));
  assert.deepEqual(air,earned?['jump','lift','plunge','crash']:[]);
}

// The paired blades should keep enough distance to cross the target.
{
  const events=[];
  const s=new Arena({hero:'yueying',free:true,seed:1237,emit:e=>events.push(e)});
  const pilot=new AutoPilot(s);
  assert.ok(s.spar(s.me.yaw));
  for(let i=0;i<54;i++)s.step(pilot.next());
  const first=events.find(e=>e.u===s.me&&['hook','arts','swing'].includes(e.type));
  assert.equal(first?.type,'arts');
  pilot.release();
}

// A miss has its own air current, and X resolves exactly once. There
// must be no free hit or lingering effect from a dead caster.
for(const hero of ['jianchen','lingxiao','yueying','zhuguang']){
  const events=[];
  const s=new Arena({hero,free:true,seed:74,emit:e=>events.push(e)});
  s.step({attack:true,yaw:2.356});
  for(let i=0;i<50;i++)s.step({});
  assert.equal(events.filter(e=>e.type==='cutAir').length,1);
  assert.ok(!events.some(e=>e.type==='hit'));
  s.step({arts:true,yaw:2.356});
  assert.ok(!events.some(e=>e.type==='artImpact'));
  for(let i=0;i<40;i++)s.step({});
  const impacts=events.filter(e=>e.type==='artImpact');
  assert.equal(impacts.length,1);
  assert.ok(Number.isFinite(impacts[0].to.x));
  s.me.artsCD=0;
  s.step({arts:true,yaw:2.356});
  assert.equal(s.pending.length,1);
  s.me.dead=true;s.time+=1;
  finishArts(s);
  assert.equal(s.pending.length,0);
  assert.equal(events.filter(e=>e.type==='artImpact').length,1);
}
// Same weapon and spawn, three distinct approach angles across fixed seeds.
{
  const headings=new Set();
  for(const seed of [35,44,26]){
    const s=new Arena({free:true,seed});
    Object.assign(s.me,{x:0,y:0,z:0,yaw:0});
    const v=s.spawn('lingxiao',0,7.6);
    s.bot.think(v);
    s.time=.3;
    const key=s.bot.think(v);
    assert.equal(key.target,s.me);
    assert.ok(key.dz<0);
    headings.add(Math.abs(Math.atan2(key.dx,-key.dz)).toFixed(2));
  }
  assert.equal(headings.size,3);
}

// Different elevations, remote archers and a genuine three-sided trap.
{
  const s=new Arena({free:true,seed:302,perches:PERCHES}),m=s.me;
  s.free=false;
  Object.assign(m,{x:5,y:6.2,z:-25,yaw:0,hookCD:3});
  for(const drop of s.loot)drop.taken=true;
  s.drop(6.85,-26.7,'armor',0);
  s.spawn('jianchen',60,-49);
  s.bot.think=()=>({});
  for(let n=0;n<120 && !m.looted;n++)s.step(s.bot.survive());
  assert.equal(m.looted,1,'step off a deck for the chest underneath');
}
{
  const s=new Arena({free:true,seed:19}),m=s.me;
  Object.assign(m,{x:0,z:0,y:0,yaw:0,attackCD:5});
  const v=s.spawn('jianchen',0,2.7),w=s.spawn('zhuguang',14,0);
  s.free=false;
  let response=-1;
  for(let n=0;n<25;n++){
    if(n===8) s.arrows.push({x:14,y:1.06,z:0,dx:-1,dy:0,dz:0,range:32,u:w});
    const k=s.bot.assist(v);
    assert.equal(k.target,v);
    if(k.dash||k.guard){response=n;break}
    if(n>=8)s.arrows[0].x-=52*STEP;
    s.time+=STEP;
  }
  assert.ok(response>=13 && response<24,'react to a visible arrow before contact, after a perception delay');
}
{
  const s=new Arena({free:true,seed:27}),m=s.me;
  Object.assign(m,{x:0,z:0,y:0,yaw:0,attackCD:1,energy:0});
  const v=s.spawn('jianchen',0,2.7);
  s.spawn('yueying',-2,-1);s.spawn('lingxiao',2,-1);
  s.free=false;
  s.bot.think=()=>({});
  for(let i=0;i<34;i++){
    const key=s.bot.assist(v);
    assert.equal(key.target,v);
    assert.ok(Math.hypot(key.dx,key.dz)<=1.001);
    s.step(key);
  }
  for(const w of s.units.slice(1)){
    assert.ok(Math.hypot(w.x-m.x,w.z-m.z)>3.45,'clear all three light-attack arcs');
    assert.ok((w.z-m.z)*Math.cos(m.yaw)+(w.x-m.x)*Math.sin(m.yaw)>0,'keep enemies in front');
  }
}

// Seamless takeover in a crowd. The closer opponent must not steal the
// existing lock while the player's queued strike is waiting for recovery.
{
  const s=new Arena({free:true,seed:42}),m=s.me;
  s.free=false;
  Object.assign(m,{x:0,y:0,z:0,attackCD:.1,yaw:0,energy:0});
  const locked=s.spawn('jianchen',0,2.75);
  s.spawn('yueying',1.6,0);
  for(let i=0;i<17;i++)s.spawn('lingxiao',35+i%5*3,30+Math.floor(i/5)*3);
  assert.equal(s.units.length,20);
  s.bot.think=()=>({});
  const pending={};
  bufferTaps(s,new Set(['attack']),pending);
  const p=new AutoPilot(s,locked,{pending,dx:0,dz:0,yaw:0,pitch:0,aim:false});
  let swings=0;
  for(let i=0;i<13;i++){
    const key=p.next(0);
    assert.equal(key.target,locked);
    if(key.attack)swings++;
    s.step(key);
  }
  assert.equal(swings,1);
  assert.equal(pending.attack,undefined);
  assert.ok(m.windup>0 && m.cutTarget===locked);
  p.release();
  assert.ok(!s.bot.minds.has(m.id));
  s.step({});
  assert.ok(m.attackCD>0);
}
{
  const s=new Arena({free:true,seed:43}),m=s.me;
  Object.assign(m,{x:0,z:0,yaw:1.2,pitch:.2,guard:true});
  const locked=s.spawn('jianchen',0,4);
  s.free=false;
  const p=new AutoPilot(s,locked),key=p.next();
  assert.equal(key.guard,true);
  assert.equal(key.yaw,1.2);
  assert.equal(key.pitch,.2);
  p.release();
}
{
  // A ready archer should pick the group over an isolated, slightly closer target.
  const s=new Arena({hero:'zhuguang',free:true,seed:21}),m=s.me;
  Object.assign(m,{x:0,z:0,yaw:0,energy:100});
  s.free=false;
  const isolated=s.spawn('jianchen',-3.6,3.25);
  const group=[s.spawn('lingxiao',2.5,5.2),s.spawn('zhuguang',3.8,5.25),s.spawn('yueying',2.85,6.1)];
  s.bot.think=()=>({});
  const p=new AutoPilot(s);
  let rain=false;
  for(let i=0;i<16;i++){
    const key=p.next(0);
    assert.notEqual(key.target,isolated);
    assert.ok(group.includes(key.target));
    if(key.ult)rain=true;
    s.step(key);
  }
  assert.ok(rain);
}

console.log('Tactics OK • flank defence, stable target, punish, misses, casts, decks, arrows, escape lanes, crowd takeover and area targeting');
