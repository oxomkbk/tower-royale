/** Deterministic roster, combat legibility and survivability with 19 rivals. */
import assert from 'node:assert/strict';
import * as T from 'three';
import {Arena,dist} from '../src/wild/arena.js';
import {isWalkable,lineClear} from '../src/sim/nav.js';
import {fieldSize} from '../src/wild/deployment.js';
import {AutoPilot} from '../src/wild/auto.js';
import {PERCHES} from '../src/wild/realm.js';
import {sortPlates,placeDamage,recordDamage} from '../src/wild/combat-read.js';
import {Standards} from '../src/wild/standards.js';

const arena=opts=>new Arena({seed:151,perches:PERCHES,...opts});
const s=arena();
assert.equal(fieldSize,20);
assert.equal(s.entrants,20);
assert.equal(s.alive,20);
assert.equal(s.targets.length,20);
assert.equal(new Set(s.units.slice(1).map(u=>u.callsign)).size,19);
for(const u of s.units){
  assert.ok(isWalkable(u.x,u.z));
  assert.ok(s.peaks.every(p=>dist(u,p)>p.r+.1),'no starts under raised decks');
  assert.ok(s.units.every(v=>v===u||dist(v,u)>=13),'no spawning on top of others');
  assert.ok(s.loot.some(l=>dist(l,u)<6.5&&Math.abs(l.y-u.y)<1.5&&s.clear(u,l)&&
    lineClear(l.x,l.z,u.x,u.z)),'reachable opening pickup for '+u.id);
}
const roster=s=>s.units.slice(1).map(v=>v.hero);
assert.deepEqual(roster(s),roster(arena()));
assert.notDeepEqual(roster(s),roster(arena({seed:155})));
for(let i=0;i<18;i+=6)assert.equal(new Set(roster(s).slice(i,i+6)).size,6);
assert.equal(arena({free:true}).alive,1);

for(const [difficulty,life] of [['novice',660],['normal',580],['hard',510]]){
  const a=arena({difficulty});
  assert.equal(a.me.hp,life);
  assert.equal(arena({hero:'lingxiao',difficulty}).me.maxHp,life+50);
  for(const u of a.units.slice(1)){
    assert.equal(u.hp,u.hero==='lingxiao'?380:330);
    u.hp=25;
    a.act(u,{heal:true},1/60);
    assert.equal(u.hp,25+Math.round(u.maxHp*.36));
  }
  a.bot.think=()=>({});
  a.tick=225*60;
  for(let n=0;n<480&&!a.over;n++)a.step();
  assert.ok(a.over&&a.over.rank>=1&&a.over.rank<=20,'last zone closes');
}
{
  const plates=s.units.slice(1).map((v,i)=>({x:55*i,y:50,d:5+i*.4,v,lock:i===16}));
  sortPlates(plates,400);
  assert.ok(plates[0].lock&&!plates[0].small);
  assert.ok(plates.filter(p=>!p.small).length<=3);
  for(const p of plates)p.x=200;
  sortPlates(plates,1080);
  assert.equal(plates.filter(p=>!p.small).length,1);
  const list=[];
  for(let i=0;i<3;i++)for(const target of s.units.slice(1))recordDamage(list,{target,damage:22,x:0,y:0,z:0},1);
  assert.equal(list.length,19);
  assert.ok(list.every(e=>e.damage===66));
  placeDamage(list,()=>[77,99],s.units[18],.05,810);
  assert.deepEqual(list.filter(e=>e.show).map(e=>e.target.id),[18]);
  placeDamage(list,()=>null,null,.7,810);
  assert.equal(list.length,0);
}
{
  const realm={world:{lanternSites:[[-19,17],[-40,10]]},clock:{value:1},
    petals:{wind:{value:1}},sim:s,root:new T.Group(),shoulder:new T.Vector3()};
  const flags=new Standards(realm,{flash:true});
  assert.equal(flags.mesh.geometry.instanceCount,2);
  const geo=flags.mesh.geometry;
  assert.ok(geo.index.array.every(k=>k<geo.attributes.position.count));
  for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite));
  flags.event({type:'ult',u:s.me,x:-20,z:20},'#58aaff');
  assert.ok(flags.song.getX(0)<0,'windup cannot start a wave');
  flags.event({type:'pulse',last:true,u:s.me,x:-20,z:20},'#58aaff');
  assert.ok(flags.song.getX(0)>1&&flags.song.getX(1)<0,'only reached lamps respond');
  geo.dispose();flags.mesh.material.dispose();
}
{
  const pilot=new AutoPilot(s);
  while(!s.over&&s.time<240)s.step(pilot.next());
  assert.ok(s.over&&s.over.rank>=1&&s.over.rank<=20);
  assert.equal(s.alive,s.units.filter(v=>!v.dead).length);
  assert.ok(s.units.every(u=>Number.isFinite(u.x+u.z+u.hp)&&u.hp<=u.maxHp));
}
console.log('Crowd OK • 20 starts, supplies, roster, durability, closure, lock, silk and automatic play');
