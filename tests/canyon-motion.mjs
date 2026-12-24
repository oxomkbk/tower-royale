import assert from 'node:assert/strict';
import * as T from 'three';
import {CanyonMotion} from '../src/render/canyon-motion.js';
import {CanyonWakes} from '../src/render/canyon-wakes.js';
import {HEROES} from '../src/data/heroes.js';
import {Sim} from '../src/sim/sim.js';

function actor(u){
  const body=new T.Group(),b={};
  for(const k of ['spine_01','spine_03','thigh_l','thigh_r','calf_l','calf_r','upperarm_l','upperarm_r']){
    b[k]=new T.Bone();body.add(b[k]);
  }
  const an={st:{atk:u.hero.atk},combo:0,bow:u.hero.id==='zhuguang',
    play(kind,dur){
      const a=new T.AnimationMixer(body).clipAction(new T.AnimationClip(kind,1,[]));
      a.play();return {a,dur,out:.16,on:true};
    }};
  return new CanyonMotion({m:{body,b},u,an,dir:0});
}

for(const fps of [30,60,144]){
  const u={hero:HEROES.jianchen,alive:true,wind:{}};
  const d=actor(u);
  d.attack({n:1,w:.22,iv:.8},0);
  const dt=1/fps;
  for(let i=1;i*dt<.22;i++){d.prepare(dt,i*dt);d.pose(0,false);}
  const a=d.action;
  assert.ok(a.o.a.time<=.55);
  d.release(.222);d.connect(true,.222);u.wind=null;
  d.prepare(dt,.222);d.pose(0,false);
  assert.ok(Math.abs(a.o.a.time-.55)<.001);
  d.prepare(dt,.222+dt);
  assert.equal(a.post,0,'confirmed contact holds only the action');
  d.prepare(.11,.333+dt);assert.ok(a.post>0);
  d.reset();u.wind={};d.attack({n:2,w:.22,iv:.8},1);
  u.wind=null;d.prepare(dt,1.05);
  assert.equal(d.action,null,'cancelled attack cannot follow through');
  d.receive(1,0,1,true);d.prepare(.059,2);d.pose(0,false);
  const {body,b}=d.h.m;
  assert.ok(body.position.x>0&&body.position.y<0&&b.spine_01.quaternion.z<0);
  assert.ok(b.thigh_l.quaternion.x<0&&b.calf_l.quaternion.x>0);
  d.prepare(.147,2.147);d.pose(0,false);
  assert.ok(body.position.x<0,'rebound passes the neutral stance');
  d.prepare(.3,2.447);d.pose(0,false);
  assert.equal(body.position.length(),0);
  assert.ok(Object.values(b).every(j=>j.quaternion.equals(new T.Quaternion())));
  d.receive(-1,0,1,true);d.prepare(.059,3);d.pose(5,false);
  assert.equal(body.position.length(),0,'a moving actor keeps locomotion');
  assert.ok(b.spine_01.quaternion.z>0);
  d.reset();
}

// Fire actual ultimates. A miss, a burn or the first wave cannot count as
// the last hit. Replay exactly the ordering used by Match.onEvent.
for(const hero of Object.keys(HEROES)){
  const sim=new Sim({teams:[[{hero,human:true}],[{hero:'zhuguang',human:true}]],
    noMinions:true,autoAttack:false,seed:314,startLevel:12});
  const [u,t]=sim.heroes,duel=actor(u);
  Object.assign(u,{x:-2,z:-2,skills:[1,1,1,1]});
  Object.assign(t,{x:0,z:0,hp:100000,maxHp:100000});
  sim.rehash();sim.vision.update(sim);sim.events=[];
  const ends=[],skill=u.hero.skills[3];
  assert.ok(sim.tryCast(u,3,{id:t.id,x:0,z:0}));
  for(let i=0;i<195;i++){
    sim.step();
    for(const e of sim.events){
      if(e.e==='cast'&&e.id===u.id)duel.cast(e,sim.time,skill.anim,1);
      if(e.e==='proj'){
        const p=sim.projs.find(q=>q.id===e.id);
        if(p?.src===u)duel.projectile(p,sim.time);
      }
      if(e.e==='areahit'){duel.area=e.vis;duel.areaAt=sim.time;}
      if(e.e==='dmg'&&e.src===u.id&&e.id===t.id&&duel.finisher(e,t,sim.time))ends.push(sim.time);
    }
    sim.events=[];
  }
  const hits=t.recent.filter(r=>r.skill===skill.name);
  assert.ok(hits.length>0,hero);
  assert.deepEqual(ends,[hero==='yanhuang'?hits[0].t:hits.at(-1).t],hero);
}
const wakes=new CanyonWakes(new T.Scene());
const v={time:1,q:1,crowd:1,flash:true,resonance:{calm:false},colors:()=>['#56ccff']};
const u={hero:HEROES.lingxiao};
wakes.impact(v,u,0,1,0,0,2);
wakes.finish(v,u,0,1,0,0);
wakes.impact(v,u,0,1,0,0,2);
wakes.update(.016);
assert.equal(wakes.geom.instanceCount,1,'only one burst where contact and finisher coincide');
assert.equal(wakes.geom.attributes.axis.getW(0),4);
console.log('Canyon motion: 30/60/144 Hz, interrupted swings, directional recoil and ten finishers OK');
