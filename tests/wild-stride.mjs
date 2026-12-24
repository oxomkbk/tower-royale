/** Exercise actual game timings against the shipped, scaled skeletons.
 * The synthetic scene omits textures and the WebGL renderer. */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createServer} from 'vite';
import {LOOKS} from '../src/data/looks.js';
import {Kinetics} from '../src/wild/kinetics.js';
import {weapon} from '../src/wild/footwork.js';
import {replies} from '../src/wild/exchange.js';
import {links} from '../src/wild/links.js';

const vite=await createServer({configFile:false,appType:'custom',
  server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}});
const rig=async()=>{
  const {A}=await vite.ssrLoadModule('/src/render/assets.js');
  const {Animator}=await vite.ssrLoadModule('/src/render/anim.js');
  const {avatar}=await vite.ssrLoadModule('/src/render/body.js');
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  const loader=new GLTFLoader();
  for(const name of ['Male_Base','Female_Base','UAL1','UAL2','av_f','av_m']){
    const data=await readFile(new URL('../public/assets/chr/'+name+'.glb',import.meta.url));
    A.glb[name]=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  }
  return {Animator,avatar};
};
const {Animator,avatar}=await rig().finally(()=>vite.close());
const dt=1/120;
for(const hero of Object.keys(links)){
  const L=LOOKS[hero],body=new T.Group(),b={};
  body.add(avatar(L.sex).root.clone(true));
  body.scale.set((L.wide||1)*L.scale,L.scale,(L.wide||1)*L.scale);
  body.traverse(o=>b[o.name]=o);
  const m={body,b,L},an=new Animator(m);
  an.idle.time=.01;
  const u={hero,x:0,z:0,y:0,yaw:0,vx:0,vz:0,locked:true};
  const a={m,u,an,dir:0,draw:0,block:0,pitch:0,jump:0,landing:0,
    readyPose:an.act('Sword_Idle^',true).play()};
  const motion=new Kinetics(a),{duration,windup}=weapon(hero);
  const hold=an.act('Bow_Hold',true).play();
  const block=an.act('Sword_Block^',true).play();
  block.paused=true;block.time=.27;
  const step=(pause=false)=>{
    u.x+=u.vx*dt;u.z+=u.vz*dt;
    a.landing=Math.max(0,a.landing-dt);
    a.dir=motion.turn(dt);
    const t=pause?0:dt,speed=motion.prepare(dt,t);
    hold.setEffectiveWeight(.96*a.draw/(1.001-.96*a.draw));
    block.setEffectiveWeight(.94*a.block/(1.001-.94*a.block));
    an.update(t,speed);
    motion.pose(0);
    body.updateMatrixWorld(true);
  };
  for(const [x,z] of [[4.65,0],[-4.65,0],[0,-3]]){
    u.vx=x;u.vz=z;
    for(let i=0;i<50;i++)step();
    let samples=0,maxSlip=0,previous=null;
    for(let combo=1;combo<=4;combo++){
      const d=duration[combo-1],w=windup[combo-1];
      motion.swing({combo,windup:w,duration:d});
      for(let i=0;i<Math.ceil(d/dt);i++){
        step();
        const phase=motion.phase;
        if(phase>.046&&phase<motion.stance-.026){
          const sole=new T.Vector3().setFromMatrixPosition(b.foot_l.matrixWorld);
          sole.x+=u.x;sole.z+=u.z;
          if(previous){
            maxSlip=Math.max(maxSlip,previous.distanceTo(sole));samples++;
          }
          previous=sole;
        }else previous=null;
        if(i===Math.round(w/dt)-1){
          const hand=hero==='yueying'&&combo===2?b.hand_l:b.hand_r;
          const blade=new T.Vector3(0,0,1).transformDirection(hand.matrixWorld);
          assert.ok(blade.z>.79,hero+' strike direction '+combo+' '+blade.z);
        }
      }
    }
    assert.ok(samples>6,hero+' too few support frames');
    assert.ok(maxSlip<.004,hero+' sliding '+x+','+z+' '+maxSlip);
  }
  // Orbit the opponent while chaining. Measure the stance in world space
  // with the rotation applied, not in the avatar's rotating coordinates.
  const up=new T.Vector3(0,1,0);
  let plant=null,marks=0;
  for(let i=0;i<255;i++){
    u.yaw=u.slashYaw=i*dt*2.8;
    u.vx=4.3*Math.cos(u.yaw);u.vz=-4.3*Math.sin(u.yaw);
    if(i%64===0){
      const n=i/64;
      motion.swing({combo:n+1,duration:duration[n],windup:windup[n]});
    }
    step();
    if(i>60&&motion.phase>.046&&motion.phase<motion.stance-.026){
      const foot=new T.Vector3().setFromMatrixPosition(b.foot_l.matrixWorld).applyAxisAngle(up,a.dir);
      foot.x+=u.x;foot.z+=u.z;
      if(plant){marks++;assert.ok(foot.distanceTo(plant)<.004,hero+' turning slip')}
      plant=foot;
    }else plant=null;
  }
  assert.ok(marks>6,hero+' too few turning samples');
  motion.interrupt(true);
  for(const side of [-1,1]){
    const flow=u.flow={...links[hero],side,time:0};
    u.vx=side*11;u.vz=3;
    for(;flow.time<=flow.duration;flow.time+=dt){
      step();
      assert.equal(motion.sole,null,'footstep in midair');
      for(const n of ['foot_l','foot_r','hand_l','hand_r','Head'])
        assert.ok(b[n].matrixWorld.elements.every(Number.isFinite),hero+' invalid '+n);
    }
    flow.done=true;u.flow=null;u.vx=u.vz=0;
    step();assert.ok(a.landing>0);
    assert.equal(motion.progress,.5,hero+' cast not aligned with landing');
  }
  // Swing timings come from the actual game. Include reversals between
  // the guard, a reply, a dodge and an intercept, with a paused contact.
  const reply=replies[hero],guard=motion.guard.foot;
  u.vx=3.25;u.vz=-.4;
  let handJump=0,footJump=0,headJump=0,low=1,peak=0;
  const prev={},point=name=>new T.Vector3().setFromMatrixPosition(b[name].matrixWorld);
  const checkStep=(pause=false)=>{
    a.draw+=((motion.ranged&&motion.skill?1:0)-a.draw)*(1-Math.exp(-dt*25));step(pause);
    for(const name of ['hand_r','hand_l','foot_r','foot_l','Head']){
      const p=point(name);
      assert.ok(Number.isFinite(p.length()),hero+' '+name);
      const d=prev[name]?p.distanceTo(prev[name]):0;
      if(name.startsWith('hand'))handJump=Math.max(handJump,d);
      else if(name.startsWith('foot'))footJump=Math.max(footJump,d);
      else headJump=Math.max(headJump,d);
      prev[name]=p;
    }
  };
  const blade=()=>new T.Vector3(0,0,1).transformDirection(b.hand_r.matrixWorld);
  u.guard=true;
  for(let i=0;i<40;i++){a.block+=(1-a.block)*.173;checkStep()}
  motion.brace(true);
  for(let i=0;i<7;i++)checkStep();
  u.guard=false;
  for(const e of [
    {riposte:true,duration:reply.recover,windup:reply.wind},
    {counter:true,duration:.405,windup:.175},
    {pursuit:true,duration:duration[0]*.82,windup:windup[0]*.81}
  ]){
    u.stepIn=e.riposte?reply.step:e.counter?2.85:2.12;
    u.slashYaw=u.yaw+=e.counter?1.1:-.36;
    u.vx*=-1;
    motion.swing({combo:1,...e});
    if(e.riposte)assert.equal(motion.driveFoot,guard);
    for(let i=0;i<Math.floor(e.windup/dt);i++){
      a.block*=.81;checkStep();peak=Math.max(peak,motion.bound);
    }
    motion.touch();
    for(let i=0;i<5;i++)checkStep(true);
    assert.equal(motion.progress,.5,hero+' contact drift during hit stop');
    low=Math.min(low,blade().z);
    for(let i=0;i<Math.floor((e.duration-e.windup)/dt);i++)checkStep();
  }
  assert.ok(peak>.99);
  for(const kind of ['arts','ult']){
    motion.interrupt();motion.cast(kind);
    const total=motion.duration;
    for(let i=0;i<Math.ceil(total/dt)+1;i++)checkStep();
    assert.equal(motion.weight,0,hero+' skill release');
  }
  assert.ok(low>.86,hero+' weapon missed opening '+low);
  assert.ok(handJump<.19,hero+' wrist jump '+handJump);
  assert.ok(footJump<.112,hero+' ankle jump '+footJump);
  assert.ok(headJump<.112,hero+' head jump '+headJump);
  an.dispose();
}
console.log('Stride OK • six scaled rigs, circling, guard, punish, airborne links and hit stop');
