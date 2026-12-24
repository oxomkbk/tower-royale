import assert from 'node:assert/strict';
import {Arena,dist,styles} from '../src/wild/arena.js';
import {links,traceStep,linkReady,armLink} from '../src/wild/links.js';
import {arts} from '../src/wild/arts.js';
import {weapon} from '../src/wild/footwork.js';
import {TOWERS} from '../src/sim/map.js';

function trial(hero='jianchen',range=4){
  const events=[];
  const a=new Arena({seed:27,hero,free:true,emit:e=>events.push(e)});
  const m=a.me;
  Object.assign(m,{x:0,z:0,yaw:0});
  const v=a.spawn('lingxiao',0,range);
  a.bot.think=()=>({});
  const tick=(n,input={})=>{while(n-->0)a.step(input)};
  const log=kind=>events.filter(e=>e.type===kind&&e.u===m);
  return {a,m,v,tick,log};
}
assert.equal(Object.keys(styles).length,6);
for(const hero in styles){
  const {a,m,v,tick,log}=trial(hero,['zhuguang','leisun'].includes(hero)?7:4);
  const kit=weapon(hero);
  assert.ok(links[hero]&&arts[hero]&&kit.windup.every((t,i)=>t<kit.duration[i]));
  tick(32,{arts:true,target:v});
  assert.equal(log('flow').length,0,'hold must not consume a second input');
  tick(1);
  assert.ok(linkReady(m),hero);
  assert.equal(log('artImpact').length,1);
  const old={x:m.x,z:m.z},hp=v.hp,cd=m.artsCD;
  tick(1,{arts:true,target:v,dx:1});
  assert.ok(m.flow&&m.stamina===88);
  tick(8);
  assert.ok(dist(m,old)>.1&&m.y>.04&&m.flow,'continuous travel');
  tick(33);
  assert.ok(m.y===0&&!m.flow&&!m.linkTime&&m.artsCD<cd&&m.artsCD>0);
  assert.equal(log('flowHit').length,1);
  assert.equal(log('flow').length,1);
  assert.ok(v.hp<hp,hero+' follow-through connects');
  assert.ok(m.x>0||hero==='yueying');
  if(hero==='yueying')assert.ok(dist(m,{x:0,z:0})<.01);
  if(hero==='zhuguang')assert.equal(hp-v.hp,36,'fan cannot shotgun one target');
  if(hero==='zhenyue')assert.equal(m.armor,30);
  if(hero==='jianchen')assert.equal(m.notes,1);
  if(hero==='lingxiao')assert.ok(log('hit').at(-1).heavy);
  if(hero==='leisun')assert.equal(log('flowHit')[0].points.length,1);
  // Long after skill expiry the old target must not survive as a free warp.
  armLink(m,old,v);
  tick(140);
  assert.ok(!m.linkTime&&!m.linkTarget&&!m.linkOrigin);
  assert.ok(a.time>3);
}
{
  const {a,m,v,tick,log}=trial();
  tick(1,{arts:true,target:v});v.x=9;
  tick(33);
  assert.equal(log('artImpact')[0].hits,0);
  assert.ok(!linkReady(m));
  armLink(m,{x:0,z:0},v);m.stamina=8;
  tick(1,{arts:true});tick(1);assert.equal(log('flow').length,0);
  m.stamina=45;tick(1,{arts:true,target:v});tick(6);
  a.hurt(v,m,40,true);
  tick(45);
  assert.equal(log('flowHit').length,0,'interrupted step has no late impact');
  assert.ok(!m.air&&!m.flow&&m.y===0);
}
{
  const {a,m,v,tick,log}=trial('leisun',6);
  for(let i=1;i<=4;i++)a.spawn('yueying',1.7*i,6);
  armLink(m,{x:0,z:0},v);
  tick(1,{arts:true,target:v});tick(25);
  assert.equal(log('flowHit')[0].points.length,3);
  assert.equal(new Set(log('hit').map(e=>e.target)).size,3);
}
{
  const {a,m}=trial();
  const {x,z}=TOWERS[0];
  Object.assign(m,{x,z:z-5});
  const path=traceStep(a,m,0,8,0,0,.32,.33,1);
  assert.ok(path.to.z<z,'do not cross a tower');
  const p={x:0,z:0,y:5.2,r:3.2};
  a.peaks=[p];Object.assign(m,{x:0,z:0,y:p.y});
  const deck=traceStep(a,m,0,8,0,0,.32,.33,1);
  assert.ok(deck.to.z>2&&deck.to.z<p.r&&deck.to.y===p.y);
}
console.log('Links OK • 6 kits, manual recast, expiry, recovery, interruption, collision, fan and chain');
