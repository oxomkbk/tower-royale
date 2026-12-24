/** Real action clocks and both shipped skeletons, no renderer or GPU. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'vite';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {LOOKS} from '../src/data/looks.js';
import {weapon} from '../src/wild/footwork.js';
import {ultimates} from '../src/wild/ultimates.js';
import {Kinetics} from '../src/wild/kinetics.js';
import {strikeTrack,HandTransfer,Stagger} from '../src/wild/strike-motion.js';

const keys=[[0,-1],[.12,-1.2],[.32,-.7],[.5,.2],[.61,1],[.8,.85],[1,.08]];
const hit=.13,duration=.41,tail=duration-hit;
function x(seconds){
  const phase=seconds<=hit?.5*seconds/hit:.5+.5*(seconds-hit)/tail,out=[];
  strikeTrack(keys,phase,out,hit,duration);
  return out[1];
}
for(const [phase,value] of keys){
  const t=phase<=.5?2*phase*hit:hit+(2*phase-1)*tail;
  assert.ok(Math.abs(x(t)-value)<1e-6);
  if(phase===0||phase===1)continue;
  const h=.000001;
  assert.ok(Math.abs((x(t+h)-x(t))/h-(x(t)-x(t-h))/h)<.003,'slope at '+phase);
}
const bridge=new HandTransfer();
const axis=new T.Vector3(0,1,0);
for(let tick=0;tick<2;tick++){
  const q=new T.Quaternion().setFromAxisAngle(axis,.08*tick);
  // The same physical rotation can be delivered with opposite signs.
  if(tick)q.set(-q.x,-q.y,-q.z,-q.w);
  bridge.r.record({p:new T.Vector3(.02*tick,0,0),q},tick,.01);
}
bridge.start(1,.066);
bridge.advance(.00001);
const point=new T.Vector3(),direction=new T.Quaternion();
bridge.r.bridge(point,direction,bridge.weight,bridge.drift);
assert.ok(Math.abs((point.x-.02)/.00001-2)<.003);
assert.ok(Math.abs(direction.angleTo(new T.Quaternion())-.08008)<.000001);
bridge.advance(.067);assert.equal(bridge.weight,0);
for(const hz of [30,60,120,144]){
  const r=new Stagger();
  r.add(Math.PI/2,-.74,12,1);
  r.advance(.035,0,false);
  assert.ok(r.x>.9&&r.lift<-.6&&r.fold===0);
  r.advance(.009,Math.PI/2,false);
  assert.ok(r.z>.9&&Math.abs(r.x)<1e-6,'world-space impulse');
  for(let i=0;i<24;i++)r.add(0,1,13,-1);
  assert.equal(r.hits.length,3);
  for(let i=0;i<hz;i++){
    r.advance(1/hz,0,i<hz/5);
    for(const n of ['x','z','roll','fold','slack','air','step','lift'])
      assert.ok(Math.abs(r[n])<=1);
  }
  assert.equal(r.active,false);
}

const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
async function load(){
  const {A}=await vite.ssrLoadModule('/src/render/assets.js');
  const {Animator}=await vite.ssrLoadModule('/src/render/anim.js');
  const {avatar}=await vite.ssrLoadModule('/src/render/body.js');
  const {Actors}=await vite.ssrLoadModule('/src/wild/actors.js');
  globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:1,height:1});
  const loader=new GLTFLoader();
  for(const name of ['Male_Base','Female_Base','UAL1','UAL2','av_f','av_m']){
    const f=await readFile(new URL('../public/assets/chr/'+name+'.glb',import.meta.url));
    A.glb[name]=await loader.parseAsync(f.buffer.slice(f.byteOffset,f.byteOffset+f.length),'');
  }
  return {Animator,avatar,Actors};
}
const {Animator,avatar,Actors}=await load().finally(()=>vite.close());
function rig(hero){
  const L=LOOKS[hero],body=new T.Group(),group=new T.Group(),b={};
  body.add(avatar(L.sex).root.clone(true));
  body.scale.set((L.wide||1)*L.scale,L.scale,(L.wide||1)*L.scale);
  body.traverse(o=>b[o.name]=o);group.add(body);
  const m={body,b,L,group,look:{},u:{flash:{value:new T.Vector4()},pow:{},dis:{}},
    motion(){group.updateMatrixWorld(true)}};
  const an=new Animator(m);an.idle.time=.01;
  const u={hero,id:2,x:0,z:0,y:0,yaw:0,vx:0,vz:0,locked:true,stepIn:.65};
  const pose=(name,at)=>{
    const track=an.act(name,true).play().setEffectiveWeight(0);
    if(at!=null){track.time=at;track.paused=true}
    return track;
  };
  const a={m,u,an,dir:0,draw:0,block:0,pitch:0,jump:0,landing:0,
    bladeTime:0,reload:0,power:0,flash:0,hold:0,shadow:0,artBow:0,root:{visible:true},
    readyPose:pose('Sword_Idle^'),bowPose:pose('Bow_Hold'),nockPose:pose('Bow_Shoot',0),
    blockPose:pose('Sword_Block^',.27),jumpPose:pose('Jump_Loop'),hookPose:pose('NinjaJump_Idle_Loop')};
  a.motion=new Kinetics(a);
  // Keep this pair outside the player's range so expensive FX aren't needed.
  const view=Object.assign(Object.create(Actors.prototype),{
    fx:{flash:true,one(){},burst(){}},packed:true,sim:{me:{x:10,z:0}},
    kit:{update(){}},regalia:{frame(){}},map:new Map([[2,a]])});
  return {a,b,view};
}
let samples=0;
for(const hero of ['jianchen','lingxiao','yueying','zhenyue','leisun','zhuguang']){
  for(const hz of [30,60,144]){
    const {a,b,view}=rig(hero),{u,an,motion:k}=a;
    const dt=1/hz,feet={};
    const frame=()=>{
      view.pose(a,dt,0);
      for(const n of ['hand_l','hand_r','foot_l','foot_r','Head'])
        assert.ok(b[n].matrixWorld.elements.every(Number.isFinite),hero+' '+n);
      for(const n of ['foot_l','foot_r']){
        const p=new T.Vector3().setFromMatrixPosition(b[n].matrixWorld);
        if(feet[n])assert.ok(p.distanceTo(feet[n])<7.1*dt,hero+' abrupt ankle transition at '+hz);
        feet[n]=p;
      }
      samples++;
    };
    const advance=t=>{for(let i=0;i<Math.round(hz*t);i++)frame()};
    advance(.42);
    const {windup,duration}=weapon(hero);
    for(let i=0;i<4;i++){
      k.swing({combo:i+1,duration:duration[i],windup:windup[i]});
      for(let n=1;n<Math.ceil(hz*windup[i]);n++)frame();
      k.touch({});a.hold=[.026,.031,.042,.054][i];
      frame();
      assert.equal(k.progress,.5,'missed contact at '+hz+' Hz');
      assert.equal(k.hands.weight,0);
      const hand=hero==='yueying'&&i===1?b.hand_l:b.hand_r;
      const aim=new T.Vector3(0,0,1).transformDirection(hand.matrixWorld);
      assert.ok(aim.z>.77,hero+' '+hz+' Hz strike '+(i+1)+' z='+aim.z);
      advance(duration[i]-windup[i]-dt);
    }
    u.stun=.31;
    const foe={id:3,x:0,y:0,z:2,yaw:Math.PI,beast:true};
    const blow={u:foe,target:u,type:'hit',heavy:true,combo:3,y:1.16};
    view.event(blow);
    frame();advance(.084);
    assert.ok(k.stagger.slack>.62&&k.stagger.fold>.1);
    assert.ok(k.feet.every(f=>f.tick===k.tick),'stunned foot solver inactive');
    assert.ok(a.m.shout>.2);
    view.event(blow);assert.equal(an.over.length,0,'restarted a full-body clip');
    u.air=true;u.vy=7.4;advance(.12);
    assert.ok(k.stagger.air>.79);
    u.air=false;u.stun=0;advance(.76);
    assert.equal(k.stagger.active,false);
    u.aim=true;advance(.27);
    view.event({type:'shot',u});
    frame();assert.ok(a.nockPose.time>.45&&a.motion.force.rear.p>.08);
    advance(.12);assert.ok(a.nockPose.time<.26,'did not reach for nock');
    advance(.24);assert.equal(a.reload,0);
    u.aim=false;advance(.2);
    k.cast('ult');
    const beats=ultimates[hero].hits;
    let clock=0;
    for(let i=0;i<beats.length;i++){
      const t=beats[i][0];
      while(clock+dt<t){frame();clock+=dt}
      view.event({type:'pulse',u,wave:i,hits:1,last:i===beats.length-1});
      frame();clock+=dt;
      if(hero==='zhuguang')continue;
      assert.equal(k.age,t,hero+' desynced pulse');
      assert.ok(k.weight>.9,hero+' already releasing at pulse '+i);
      if(i===0)assert.equal(k.progress,.5);
      if(hero==='zhenyue')assert.ok(k.track[2]<.71,'hammer has not landed');
    }
    k.swing({combo:1,windup:windup[0],duration:duration[0]});
    view.event({type:'pulse',u,wave:0,hits:1,last:true});
    assert.equal(k.age,0,'lingering wave stole the new attack');
    view.event(blow);frame();k.sleep();
    assert.equal(k.stagger.active,false);
    assert.equal(k.hands.weight,0);
    an.dispose();
  }
}
console.log('Strikes OK •',samples,'poses at 30/60/144 Hz, six weapon chains, contact, stagger, launch and reload');
