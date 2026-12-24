import assert from 'node:assert/strict';
import {Sim} from '../src/sim/sim.js';
import {matchEvent} from '../src/audio/canyon.js';
import {weapons} from '../src/audio/stage.js';
import {foundry} from '../src/audio/foundry.js';
import {garden} from '../src/audio/garden.js';
import {forge} from '../src/audio/forge.js';

function duel(hero){
  const sim=new Sim({teams:[[{hero,human:true}],[{hero:'zhuguang',human:true}]],
    noMinions:true,autoAttack:false,seed:314,startLevel:12});
  const [u,target]=sim.heroes;
  Object.assign(u,{x:-2,z:-2,skills:[1,1,1,1]});
  Object.assign(target,{x:0,z:0,hp:100000,maxHp:100000});
  sim.rehash();sim.vision.update(sim);
  sim.events=[];
  const log=[],last=new Map();
  const a={running:true,raise(){},accent(){},music(k){log.push({key:k});},
    ok(key,duration){
      if((last.get(key)??-1)>sim.time)return false;
      last.set(key,sim.time+duration);return true;
    },
    play(key,level,o){
      assert.ok(foundry[key]||garden[key]||forge[key],key);
      assert.ok(level>0&&Number.isFinite(level)&&Number.isFinite(o.pan??0));
      log.push({key,t:sim.time,...o});
    }};
  const vfx={projs:new Map(),areas:new Map()};
  const m={sim,st:{vfx,cam:{matrixWorld:{elements:[1,0,0]}}},cam:{f:{x:0,z:0}},
    me:u,team:0,speed:1,camDist:()=>2,see:()=>true,inSight:()=>true};
  function emit(e){
    if(e.e==='area')vfx.areas.set(e.id,{src:sim.byId.get(e.src)});
    if(e.e==='proj'){
      const p=sim.projs.find(p=>p.id===e.id);
      if(p)vfx.projs.set(e.id,{p});
    }
    matchEvent(a,e,m);
  }
  function step(n){
    for(let i=0;i<n;i++){
      sim.step();
      const events=sim.events;sim.events=[];
      events.forEach(emit);
    }
  }
  return {u,target,sim,log,m,a,emit,step};
}

for(const [hero,w] of Object.entries(weapons)){
  const {u,target,sim,log,step}=duel(hero);
  assert.ok(sim.tryCast(u,3,{id:target.id,x:0,z:0}),hero);
  step(195);
  assert.equal(log[0].key,w+'-rise');
  const ends=log.filter(o=>o.key===w+'-end');
  assert.equal(ends.length,1,hero+' must finish exactly once');
  const ult=u.hero.skills[3].name;
  const hits=target.recent.filter(r=>r.skill===ult);
  assert.ok(hits.some(r=>r.t===ends[0].t),hero+' must finish at actual contact');
  if(['yueying','xingli','jianchen','xuanming','leisun'].includes(hero)){
    assert.ok(log.some(o=>o.key===w+'-wave'),hero+' needs a buildup');
    assert.equal(ends[0].t,hits.at(-1).t,hero+' final impact');
  }
}

for(const [hero,w] of Object.entries(weapons)){
  const {u,target,sim,log,emit,m}=duel(hero);
  const atk={e:'atk',id:u.id,t:target.id,n:2,w:.3};
  const hit={e:'dmg',id:target.id,src:u.id,basic:true,v:190};
  m.see=q=>q!==u;
  emit(atk);emit(hit);emit({e:'cast',id:u.id,slot:3});
  m.see=q=>q!==target;
  emit(atk);emit(hit);
  assert.equal(log.length,0,'hidden source or target');
  m.see=()=>true;
  emit(atk);
  assert.equal(log[0].key,w+'-air-b');assert.ok(log[0].peakAt>.23);
  if(!u.hero.melee){
    const p={id:2718,src:u,target,vis:u.hero.proj};
    sim.projs.push(p);
    for(let i=0;i<8;i++)emit({e:'proj',id:p.id});
    assert.equal(log[1].key,w+'-release');assert.equal(log.length,2,'one release per volley');
  }else emit({e:'melee',id:u.id,t:target.id});
  const before=log.length;
  emit({e:'phit',id:2718,x:0,z:0});emit({...hit,v:0});
  assert.equal(log.length,before,'misses cannot create impacts');
  for(let i=0;i<20;i++)emit(hit);
  emit({e:'phit',id:2718,x:0,z:0,hit:true,t:target.id});
  assert.equal(log.length,before+1,'one contact per group');
  assert.equal(log.at(-1).key,w+'-cut-b');
  emit({e:'dash',id:u.id,t:.18});
  assert.equal(log.at(-1).key,w+'-dash');
}
{
  const {a,u,m,target,emit,log}=duel('jianchen');
  m.speed=2;
  a.mix={voices:new Set(),release(voice){this.voices.delete(voice);}};
  a.x={currentTime:0};
  a.play=(key,v,opts)=>{
    const take={key,...opts};
    log.push(take);a.mix.voices.add(take);return take;
  };
  emit({e:'atk',id:u.id,t:target.id,n:1,w:.36});
  assert.ok(log[0].peakAt<.18,'wind timing follows playback speed');
  emit({e:'cc',id:u.id,cc:'眩晕'});
  assert.ok(!a.mix.voices.has(log[0]),'interruption cancels the pending swing');
  emit({e:'end',winner:0});
  assert.equal(log.at(-1).key,'win');
}
console.log('Canyon audio: ten simulated ultimates, attack sync, visibility and crowd limits OK');
