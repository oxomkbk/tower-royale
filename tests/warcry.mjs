import assert from 'node:assert/strict';
import {weapons} from '../src/audio/stage.js';
import {impact} from '../src/audio/impact.js';
import {warcry} from '../src/audio/warcry.js';
import {Performers,performWild,voiceKey} from '../src/audio/actors.js';
import {wind,cancelWind,contact} from '../src/audio/combat.js';
import {matchEvent} from '../src/audio/canyon.js';
import {weapon} from '../src/wild/footwork.js';
import {ultimates} from '../src/wild/ultimates.js';

function scene(){
  const mix={
    voices:new Set(),x:{currentTime:0},buffers:{warcry:true},events:[],
    play(name,level,options){
      const row=warcry[name]||impact[name]||[0,.27];
      const start=this.x.currentTime+(options.delay||options.peakAt*.4||0);
      const f={name,start,end:start+row[1],level,...options};
      this.voices.add(f);this.events.push(f);
      return f;
    },
    release(f){this.voices.delete(f)},
    clearForLine(end){assert.ok(this.x.currentTime<end)}
  };
  const cast=new Performers(mix);
  cast.enabled=true;
  return {cast,mix,x:mix.x,play:mix.play.bind(mix),accent(){},ok(){return true},raise(){},running:true};
}
const enemy={hero:'yueying',hp:220,maxHp:330};
for(const h in weapons){
  assert.equal(Object.keys(warcry).filter(v=>v.startsWith('vo-'+h+'-')).length,ultimates[h]?38:22);
  const m={id:1,hero:{id:h},kind:'hero',x:1,z:0,hp:300,maxHp:330};
  const a=scene(),g={sim:{byId:new Map([[1,m]]),time:0},me:m,speed:1,camDist:()=>1,see:()=>false};
  matchEvent(a,{e:'cast',id:1,slot:3},g);
  assert.equal(a.mix.events.length,0,'hidden actors stay silent');
  g.see=()=>true;
  for(const [slot,part] of ['skill','link','third','ult'].entries()){
    a.x.currentTime+=5;
    matchEvent(a,{e:'cast',id:1,slot},g);
    assert.equal(a.cast.current.f.name,voiceKey(h,part));
  }
  a.x.currentTime+=3;
  a.cast.wound(m,true,true,.18);
  assert.equal(a.cast.current.f.name,voiceKey(h,'hurt'));
  assert.ok(Math.abs(a.cast.current.f.start-a.x.currentTime-.046)<1e-6);
  if(!ultimates[h])continue;
  m.hero=h;
  a.cast.reset();
  function emit(type,more={}){performWild(a.cast,{type,u:m,...more},m,0,1)}
  emit('swing',{combo:1,windup:weapon(h).windup[0]});
  const breath=a.cast.current.f;
  assert.equal(breath.name,voiceKey(h,'press'));
  wind(a,m,weapons[h],1,.18,.65,0,4);
  assert.ok(a.mix.voices.has(breath),'do not cancel the new effort when arming its own sweep');
  cancelWind(a,m);assert.ok(!a.mix.voices.has(breath),'an interrupted wind-up has no late shout');
  a.x.currentTime+=3;emit('hit',{u:enemy,target:m,blocked:true,heavy:true});
  assert.equal(a.cast.current,null);
  emit('hit',{u:enemy,target:m,armored:true,heavy:true});
  assert.equal(a.cast.current,null);
  emit('hit',{u:enemy,target:m,broke:true,heavy:true});
  assert.equal(a.cast.current.f.name,voiceKey(h,'flinch'));
  a.x.currentTime+=2;emit('swing',{riposte:true});
  assert.equal(a.cast.current.f.name,voiceKey(h,'turn'));
  a.x.currentTime+=2;emit('perfect');
  assert.equal(a.cast.current.take,'turn','do not crowd two spoken lines');
  a.x.currentTime+=.45;emit('perfect');
  assert.equal(a.cast.current.f.name,voiceKey(h,'slip'));
  const dodge=a.cast.current.f;
  a.x.currentTime+=.2; // almost through the dodge
  emit('ult');assert.equal(a.cast.current.f.name,voiceKey(h,'cry'));
  assert.ok(a.cast.current.f.start>=dodge.end,'a quick follow-up must not cut off speech');
  assert.equal(a.cast.current.outgoing,dodge,'animate the last syllable before the release');
  Object.assign(dodge,{jaw:'9'.repeat(50),skip:0,rate:1});
  assert.equal(a.cast.aperture(m),1);
  a.x.currentTime+=4;emit('ult');assert.equal(a.cast.current.f.name,voiceKey(h,'ult'));
  a.x.currentTime+=4;emit('ult');assert.equal(a.cast.current.take,'cry');
  assert.ok(a.cast.current.f.start-a.x.currentTime<ultimates[h].hits.at(-1)[0]);
  a.x.currentTime+=4;emit('hit',{u:enemy,target:m,heavy:true,broke:true});
  assert.equal(a.cast.current.take,'hurt','alternate reaction to consecutive heavy hits');
  a.x.currentTime+=1;emit('ult');assert.equal(a.cast.current.take,'rally');
  a.x.currentTime+=4;m.hp=43;emit('hit',{u:enemy,target:m,heavy:true});
  assert.equal(a.cast.current.take,'shaken');
  a.x.currentTime+=4;m.hp=300;emit('swing',{combo:1,windup:weapon(h).windup[0]});
  assert.equal(a.cast.current.take,'effort');
  a.x.currentTime+=.1;emit('hit',{u:enemy,target:m,heavy:true});
  assert.equal(a.cast.current.take,'flinch','hurt interrupts an exertion');
  for(const key of ['catch','turn','slip','drive','shaken','rally','cry','won','press','press2','strain','wince','flinch'])
    assert.ok(warcry[voiceKey(h,key)]?.[1]>.08,key);
}
const a=scene();
for(const hero of Object.keys(ultimates)){
  const {cast,x,mix}=scene(),m={hero,hp:238,maxHp:420,stamina:28,riposteTime:.86};
  const act=(type,extra={})=>performWild(cast,{u:m,type,...extra},m,.12,2);
  act('parry');assert.equal(cast.current.take,'inhale');
  x.currentTime=.165;act('swing',{riposte:true,windup:.11});
  assert.equal(cast.current.take,'turn');
  assert.equal(mix.voices.size,1);
  x.currentTime=3;act('guard');act('dash');act('swing',{combo:2});
  x.currentTime+=.54;cast.rest(m);
  assert.equal(cast.current.take,'pant');
  assert.equal(cast.breath,null);
  x.currentTime+=4;act('hit',{u:enemy,target:m,heavy:true});
  assert.equal(cast.current.take,'gasp');
  x.currentTime+=3;act('guard');act('guard');act('guard');
  m.dead=true;x.currentTime+=.6;cast.rest(m);
  assert.equal(cast.breath,null);
  assert.equal(cast.current.take,'gasp');
  cast.reset();x.currentTime+=2;m.dead=false;
  const first=cast.say(m,'skill',true);
  x.currentTime=first.end+.025;
  const reply=cast.say(m,'ult',true);
  assert.ok(reply.start-first.end>=.129);
  assert.equal(cast.current.take,'cry');
  cast.reset();x.currentTime+=3;
  const twin={...m,stamina:75};
  const hurt=cast.say(twin,'hurt',true);
  x.currentTime+=1.2;
  const answer=cast.say({...twin},'hurt',false);
  assert.ok(answer&&answer.name!==hurt.name,'two identical heroes must not echo the same pain take');
}
for(const [key,[,length,,jaw]] of Object.entries(warcry)){
  assert.match(jaw,/^[0-9]+$/,key);
  assert.ok(Math.abs(jaw.length-40*length)<1.001,key);
}
const mouth=scene(),actor={hero:'lingxiao'};
const spoken=mouth.cast.say(actor,'ult',true);
Object.assign(spoken,{jaw:'0940',rate:1,skip:0});
mouth.x.currentTime=.008;
assert.ok(mouth.cast.aperture(actor)>.99);
assert.equal(mouth.cast.aperture(enemy),-1);
mouth.x.currentTime=.1;
assert.equal(mouth.cast.aperture(actor),0);
mouth.cast.stop(actor);
assert.equal(mouth.cast.aperture(actor),-1);
for(const [kind,props] of [['body',{}],['plate',{armored:true}],['thump',{heavy:true}],['slam',{combo:4,heavy:true}]]){
  a.x.currentTime+=1;
  for(let i=0;i<20;i++)contact(a,'zhenyue',props,1,.1,4);
  const physical=a.mix.events.filter(e=>impact[e.name]&&e.start>=a.x.currentTime);
  assert.equal(physical.length,1);assert.equal(physical[0].name,kind);
  assert.ok(physical[0].delay<.015);
}
assert.ok(!a.cast.strike({blocked:true},1,0,4));
assert.ok(!a.cast.strike({stone:true},1,0,4));
assert.ok(!a.cast.strike({heavy:true},1,0,2));
const group=scene();
for(let i=0;i<20;i++)group.cast.say({hero:'zhuguang'},'ult',false);
assert.equal(group.mix.voices.size,1);
const mine=group.cast.say({hero:'lingxiao'},'ult',true);
assert.equal(group.mix.voices.size,1);assert.ok(group.mix.voices.has(mine));
group.cast.announcing=true;group.x.currentTime+=5;
assert.ok(!group.cast.say(enemy,'ult',true));
group.cast.enabled=false;assert.ok(!group.cast.say(enemy,'pain',true));
console.log('Voices OK • 10 casts, reaction delay, 6 attack clocks, interruption, armour, cleaves, one speaker and announcer priority');
