import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {StageMix,variant,weapons} from '../src/audio/stage.js';
import {forge} from '../src/audio/forge.js';
import {garden} from '../src/audio/garden.js';
import {matchEvent} from '../src/audio/canyon.js';
import {skillCue,audition} from '../src/audio/combat.js';
import {foundry} from '../src/audio/foundry.js';
import {impact} from '../src/audio/impact.js';
import {warcry} from '../src/audio/warcry.js';
import {weapon} from '../src/wild/footwork.js';
import {ultimates} from '../src/wild/ultimates.js';
import {Arena,styles} from '../src/wild/arena.js';
import {createServer} from 'vite';

// Verify the actual last PCM granule, not just a nominal duration or bitrate.
function track(name,channels){
  const bytes=readFileSync(new URL('../public/sound/'+name+'.ogg',import.meta.url));
  const header=bytes.indexOf(Buffer.from('\x01vorbis'));
  assert.ok(header>0,name);assert.equal(bytes[header+11],channels);
  const rate=bytes.readUInt32LE(header+12);
  const tail=bytes.lastIndexOf('OggS');
  assert.ok(tail>header&&bytes[tail+5]&4,name+' requires an end page');
  return Number(bytes.readBigUInt64LE(tail+6))/rate;
}
for(const [atlas,slices] of Object.entries({garden,forge,foundry,impact,warcry})){
  let end=0;
  for(const [name,[start,length]] of Object.entries(slices)){
    assert.ok(start>=end&&length>.04,name);
    end=start+length;
    const last={};
    if(slices[name+'2']){
      let prev;
      for(let i=0;i<30;i++){
        const take=variant(name,last,(i%10)*.1);
        assert.ok(take!==prev&&slices[take]);prev=take;
      }
    }
  }
  assert.ok(end<=track(atlas,1)+.00001);
}
for(const name of ['field','drums','surge','climax'])assert.equal(track('score/'+name,2),64);
for(const name of ['score/lobby','score/win','score/lose','grove','river'])assert.ok(track(name,2)>5);
for(const hero in weapons)for(const ult of [false,true])assert.ok(foundry[skillCue(hero,ult)]);

const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
const {wildSound,listenArrows}=await vite.ssrLoadModule('/src/wild/foley.js').finally(()=>vite.close());
const log=[],recent=new Map();
const a={
  running:true,play(name,v,opts){
    assert.ok(forge[name]||garden[name]||foundry[name]||warcry[name]||impact[name],name);
    assert.ok(v>0&&Number.isFinite(v)&&Number.isFinite(opts.pan??0),name);
    log.push({name,...opts});
  },
  raise(){},accent(){},ok(k){if(recent.get(k))return false;recent.set(k,true);return true}
};
for(const hero of Object.keys(styles)){
  const s=new Arena({hero,free:true,seed:6}),m=s.me,v=s.spawn('jianchen',1,2);
  const g={app:{audio:a},st:{cam:{matrixWorld:{elements:[1,0,0]}}},sim:s};
  Object.assign(m,{x:0,z:0,y:0});
  const arrow={x:1.4,y:1.2,z:-.5,u:v,dx:0,dz:1};
  s.arrows.push(arrow);
  recent.clear();log.length=0;listenArrows(g);
  assert.equal(log.length,0,'an approaching arrow can still be blocked');
  arrow.z=.3;listenArrows(g);recent.clear();listenArrows(g);
  assert.equal(log.length,1);assert.ok(log[0].name==='flyby'&&log[0].pan>0);
  s.arrows.length=0;
  const fire=(type,data={})=>wildSound(g,{u:m,type,x:0,y:0,z:0,...data});
  for(const sign of [-1,1]){
    const blade={...v,x:sign*1.3};
    recent.clear();log.length=0;
    for(let j=0;j<8;j++)fire('guard',{target:blade,heavy:true});
    assert.deepEqual(log.map(f=>f.name),['plate',weapons[hero]+'-guard']);
    assert.ok(log[1].pan*sign>0&&log[1].sweep*sign<0);
    fire('parry',{target:blade});
    assert.ok(log.at(-1).sweep*sign>0);
    assert.equal(log.at(-1).tail,.37);
    assert.ok(!log.some(f=>['body','slam','thump'].includes(f.name)));
  }
  recent.clear();log.length=0;
  fire('swing',{windup:.13,combo:2});fire('cutAir');
  assert.equal(log.length,1);
  fire('hit',{target:v,combo:2,blocked:true});
  assert.equal(log.length,1);
  fire('hit',{target:v,combo:2,broke:true,heavy:true});
  assert.ok(log.find(x=>x.name==='shatter'));
  const n=log.length;
  for(let i=1;i<20;i++)fire('hit',{target:v,combo:2,heavy:true});
  assert.equal(log.length,n);
  const w=weapons[hero];
  fire('ult');assert.equal(log.at(-1).name,w+'-rise');
  fire('pulse',{last:true,hits:0});assert.equal(log.at(-1).name,w+'-air-d');
  fire('pulse',{last:false,hits:3});assert.equal(log.at(-1).name,w+'-wave');
  fire('pulse',{last:true,hits:1});assert.equal(log.at(-1).name,w+'-end');
  // Ring damage emits a hit for each victim before the shared pulse.
  // The owner must hear only one impact, including a large cleave.
  let count=log.length;
  for(let i=0;i<19;i++)fire('hit',{target:v,volley:true,heavy:true});
  assert.equal(log.length,count);
  fire('pulse',{last:true,hits:19});
  assert.equal(log.length,count+1);
  count=log.length;recent.clear();
  fire('hit',{u:v,target:m,volley:true,heavy:true});
  fire('pulse',{u:v,last:true,hits:2});
  assert.equal(log.length,count+1);
  assert.equal(log.at(-1).name,'sword-end');
  for(const [name,part] of [['guard','guard'],['parry','parry'],['dash','dash'],['perfect','evade']]){
    fire(name,{target:v});assert.equal(log.at(-1).name,w+'-'+part);
  }
  for(const i of [1,2,3,4]){
    recent.clear();
    fire('swing',{combo:i,windup:weapon(hero).windup[i-1]});
    assert.equal(log.at(-1).name,w+'-air-'+'abcd'[i-1]);
    assert.ok(log.at(-1).peakAt<weapon(hero).windup[i-1]);
    fire('hit',{combo:i,target:v});assert.equal(log.at(-1).name,w+'-cut-'+'abcd'[i-1]);
  }
  recent.clear();fire('hit',{combo:1,target:v,riposte:true});
  assert.equal(log.at(-1).name,w+'-reply');
  log.length=0;
  audition(a,'combo',hero,weapon(hero),ultimates[hero]);
  const motions=log.filter(x=>foundry[x.name]);
  assert.equal(motions.length,8);
  assert.equal(log.filter(x=>impact[x.name]).length,4);
  assert.equal(log.filter(x=>warcry[x.name]).length,2);
  for(let i=0;i<4;i++)assert.ok(Math.abs(motions[i*2+1].delay-motions[i*2].delay-weapon(hero).windup[i])<1e-6);
  log.length=0;audition(a,'ult',hero,weapon(hero),ultimates[hero]);
  assert.deepEqual(log.slice(1).filter(x=>foundry[x.name]).map(x=>x.delay),ultimates[hero].hits.map(h=>h[0]));
  assert.equal(log.at(-1).name,w+'-end');
  fire('shot');assert.equal(log.at(-1).name,'flyby');
  fire('parry',{target:v});fire('perfect',{target:v});
  fire('flow',{tuned:true,side:1});fire('flowHit',{tuned:true});
  for(const x of [-4,4]){
    recent.clear();fire('swing',{x,windup:.21,combo:1,u:v});
    assert.equal(Math.sign(log.at(-1).pan),Math.sign(x));
  }
  let h;
  s.send=e=>{if(e.type==='hit')h=e};
  v.armor=9;s.hurt(m,v,40);assert.ok(h.broke&&h.armored&&!h.blocked);
  Object.assign(v,{guard:true,guardTime:.4,yaw:Math.atan2(-v.x,-v.z)});
  s.hurt(m,v,40,true,false,3);assert.ok(h.blocked&&!h.broke);
}

// Hidden casters stay silent, even for an ultimate. Visible spells from
// all ten canyon heroes must map to real cues, including the four mages.
for(const hero in weapons){
  const u={hero:{id:hero},id:1,x:0,z:0};
  const game={camDist:()=>0,see:()=>false,sim:{byId:new Map([[1,u]])},me:u};
  log.length=0;recent.clear();
  const cast={e:'cast',id:1,slot:3};
  matchEvent(a,cast,game);assert.equal(log.length,0);
  game.see=()=>true;matchEvent(a,cast,game);
  assert.equal(log[0].name,skillCue(hero,true));
}

const testMix=Object.create(StageMix.prototype);
testMix.voices=new Set(Array.from({length:23},(_,i)=>({priority:i?4:1,end:2})));
testMix.stats={skipped:0,stolen:0};
testMix.release=v=>testMix.voices.delete(v);
assert.equal(testMix.reserve(1,0),false);
assert.ok(testMix.reserve(4,0));assert.equal(testMix.stats.stolen,1);
assert.ok([...testMix.voices].every(v=>v.priority===4));
testMix.x={currentTime:0};
testMix.world=testMix.far=testMix.score=testMix.local={gain:{cancelScheduledValues(){},setTargetAtTime(){}}};
testMix.voices.add({priority:1,end:2});
testMix.clear(true);
assert.equal(testMix.voices.size,22,'last close hit persists into result');
testMix.clear();
assert.equal(testMix.voices.size,0,'menu transition clears all non-UI tails');
console.log('Sound OK • five atlases, seven tracks, action timings, stereo lanes, shield, cleaves, crowd budget, ten hero kits');
