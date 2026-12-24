import assert from 'node:assert/strict';
import {createServer} from 'vite';
import {Arena} from '../src/wild/arena.js';
import {unleash,resolveVolleys,ultimates} from '../src/wild/ultimates.js';
import {weapons} from '../src/audio/stage.js';
import {Performers} from '../src/audio/actors.js';
import {foundry} from '../src/audio/foundry.js';
import {warcry} from '../src/audio/warcry.js';
import {audition} from '../src/audio/combat.js';

const vite=await createServer({configFile:false,server:{middlewareMode:true,ws:false,watch:null},
  optimizeDeps:{noDiscovery:true}});
const {wildSound}=await vite.ssrLoadModule('/src/wild/foley.js').finally(()=>vite.close());

function fixture(hero,armour,miss){
  const sim=new Arena({hero,free:true,seed:29});
  const m=sim.me;
  Object.assign(m,{x:0,y:0,z:0,yaw:0});
  for(let i=0;i<19;i++){
    const u=sim.spawn('yueying',0,2);
    Object.assign(u,{x:(i-9)*.07,z:2,armor:armour,immune:miss?1:0});
  }
  const log=[],next={};
  const a={
    running:true,x:{currentTime:0},voices:new Set(),buffers:{},
    play(key,v,opts){
      assert.ok(v>0&&Number.isFinite(v));
      log.push({key,v,t:sim.time,...opts});
    },
    ok(key,time){
      if(next[key]>sim.time)return false;
      next[key]=sim.time+time;return true;
    },
    raise(){},accent(){}
  };
  a.mix=a;a.cast=new Performers(a);
  const g={app:{audio:a},sim,st:{cam:{matrixWorld:{elements:[1,0,0]}}}};
  sim.send=e=>wildSound(g,e);
  return {sim,m,log,a};
}

for(const hero of Object.keys(weapons)){
  const clips=[];
  audition({play(name,v,o){clips.push({name,...o})}},'voice',hero);
  const calls=ultimates[hero]?['turn','press','flinch','cry']:['skill','effort','hurt','ult'];
  assert.deepEqual(clips.map(c=>c.name),calls.map(c=>'vo-'+hero+'-'+c));
  let end=0;
  for(const clip of clips){
    assert.ok(clip.delay>=end,clip.name+' must wait for the previous take');
    const longest=Math.max(...['','2','3','4'].map(s=>warcry[clip.name+s]?.[1]||0));
    assert.ok(longest>0);
    end=clip.delay+longest/(1-clip.spread);
  }
}

for(const [hero,definition] of Object.entries(ultimates)){
  const w=weapons[hero];
  for(const condition of ['body','plate','mixed','miss']){
    const {sim,m,log,a}=fixture(hero,condition==='body'?0:1000,condition==='miss');
    if(condition==='mixed')sim.units[9].armor=0;
    const target=sim.units[1];
    unleash(sim,m,{target});
    const rise=log.find(f=>f.key===w+'-rise');
    assert.equal(rise.t,0);
    assert.ok(foundry[rise.key][2]>0);
    assert.ok(Math.abs(rise.peakAt-definition.hits[0][0]+.05)<1e-6);
    for(const [t] of definition.hits){
      a.x.currentTime=sim.time=t;
      resolveVolleys(sim);
    }
    const hits=log.filter(f=>f.key.endsWith('-end')||f.key.endsWith('-wave'));
    const close=log.filter(f=>f.key==='slam'||f.key==='plate');
    if(condition==='miss'){
      assert.equal(hits.length,0);
      assert.equal(close.length,0);
      continue;
    }
    assert.deepEqual(hits.map(f=>f.t),definition.hits.map(([t])=>t));
    assert.equal(hits.at(-1).key,w+'-end');
    assert.equal(close.length,1);
    assert.equal(close[0].key,condition==='plate'?'plate':'slam');
    assert.ok(close[0].delay<=.012);
    const length=log.length;
    for(const u of sim.units.slice(1))sim.emit('hit',u,{x:9,z:0,heavy:true,target});
    assert.equal(log.length,length,'distant contacts kept out of local attack');
    sim.emit('hit',target,{target:m,combo:4,heavy:true});
    assert.ok(log.some(f=>f.priority===3&&f.key==='dagger-cut-d'),'incoming threat stays audible');
    log.length=0;
    audition(a,'ult',hero,null,definition);
    const preview=log.filter(f=>f.key.endsWith('-end')||f.key.endsWith('-wave'));
    assert.deepEqual(preview.map(f=>[f.delay,f.v,f.rate,f.sweep]),hits.map(f=>[f.t,f.v,f.rate,f.sweep]));
  }
}
console.log('Finishers OK • 6 real R timelines, 19 opponents, armour, partial cover, dodge, previews and incoming threats');
