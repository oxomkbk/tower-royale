/** CPU replay of the scaled male and female rigs, including toe placement.
 * Drive the dash from the simulation curve, never from an animation clip. */
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Kinetics} from '../src/wild/kinetics.js';
import {dodgeSpeed,dodgeTime} from '../src/wild/footwork.js';
import {replies} from '../src/wild/exchange.js';
import {LOOKS} from '../src/data/looks.js';

const hook=registerHooks({load(url,ctx,next){
  if(url.endsWith('/src/render/assets.js'))
    return {format:'module',source:'export const A={glb:{}}',shortCircuit:true};
  return next(url,ctx);
}});
const {A}=await import('../src/render/assets.js');
const {Animator}=await import('../src/render/anim.js');
const {avatar}=await import('../src/render/body.js');
hook.deregister();
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
for(const key of ['Male_Base','Female_Base','UAL1','UAL2','av_m','av_f']){
  const data=await readFile(new URL('../public/assets/chr/'+key+'.glb',import.meta.url));
  A.glb[key]=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
}

function rig(hero){
  const L=LOOKS[hero],body=new T.Group(),b={};
  body.add(avatar(L.sex).root.clone(true));
  body.scale.set((L.wide||1)*L.scale,L.scale,(L.wide||1)*L.scale);
  body.traverse(o=>b[o.name]=o);
  const m={L,body,b},an=new Animator(m);
  an.idle.time=.01;
  const u={hero,x:0,z:0,y:0,yaw:0,locked:true,vx:0,vz:0,stepIn:0,dash:0};
  const a={m,an,u,dir:0,draw:0,block:0,jump:0,landing:0,pitch:0,
    readyPose:an.act('Sword_Idle^',true).play()};
  const block=an.act('Sword_Block^',true).play();
  block.paused=true;block.time=.27;
  return {a,m,u,an,block,k:new Kinetics(a)};
}

let frames=0,maxSlide=0,maxHead=0,maxAnkle=0,peakSpeed=0;
for(const hero of Object.keys(replies))for(const hz of [30,60,144]){
  const {a,m,u,an,block,k}=rig(hero);
  const dt=1/hz,label=hero+' '+hz+' Hz';
  const point=name=>new T.Vector3().setFromMatrixPosition(m.b[name].matrixWorld);
  const sole=side=>Math.min(point('foot_'+side).y-k.feet[side==='l'?0:1].height*m.L.scale,
    point('ball_'+side).y-k.feet[side==='l'?0:1].toe*m.L.scale);
  const prev={};
  function step(){
    u.x+=u.vx*dt;u.z+=u.vz*dt;
    a.dir=k.turn(dt);
    a.block+=((u.guard?1:0)-a.block)*(1-Math.exp(-dt*23));
    block.setEffectiveWeight(.94*a.block/(1.001-.94*a.block));
    an.update(dt,k.prepare(dt,dt));k.pose(0);
    m.body.updateMatrixWorld(true);
    for(const name of ['foot_l','foot_r','hand_l','hand_r','Head']){
      const p=point(name);
      assert.ok(Number.isFinite(p.length()),label+' '+name);
      const speed=prev[name]?p.distanceTo(prev[name])/dt:0;
      if(name==='Head')maxHead=Math.max(maxHead,speed);
      if(name.startsWith('foot'))maxAnkle=Math.max(maxAnkle,speed);
      if(name.startsWith('hand'))peakSpeed=Math.max(peakSpeed,speed);
      prev[name]=p;
    }
    frames++;
  }
  const wait=t=>{for(let i=0;i<Math.round(t*hz);i++)step()};
  wait(.23);
  // No phase reset or crossing of the shins when braking sideways.
  for(const sign of [1,-1]){
    u.vx=sign*6;wait(.46);
    assert.equal(k.check.weight,0,label+' check on steady stride');
    u.vx=sign===1?-6:0;
    let peak=0;
    for(let i=0;i<Math.ceil(.2*hz);i++){
      step();
      assert.ok(point('foot_l').x>point('foot_r').x,label+' crossed feet');
      if(k.check.load>peak){
        peak=k.check.load;
        assert.equal(k.check.side,sign,label+' wrong catch foot');
      }
    }
    assert.ok(peak>.8,label+' missing brake');
  }
  wait(.4);
  for(const wall of [false,true]){
    const sign=wall?-1:1,front=sign===1?'l':'r',back=sign===1?'r':'l';
    u.dashX=sign;u.dashZ=0;u.dash=dodgeTime;
    k.evade();
    let count=0,contact=0,lift=0,mark=null,held=0;
    for(let i=0;i<Math.ceil(.5*hz);i++){
      if(u.dash){
        const speed=dodgeSpeed(u,dt);
        if(!wall||i*dt<.055)u.x+=sign*speed*dt;
        u.dash=Math.max(0,u.dash-dt);
      }
      step();
      lift=Math.max(lift,sole(front));
      if(k.sole){
        count++;contact=(i+1)*dt;
        assert.equal(k.sole.side,front,label+' wrong landing effect');
        assert.ok(sole(front)<.033,label+' hovering landing '+sole(front));
        assert.ok(sole(back)>.052,label+' both boots touch at once');
      }
      if(k.dash.settle>.99&&k.evasion===1){
        const foot=point('foot_'+front);
        if(mark)maxSlide=Math.max(maxSlide,mark.distanceTo(foot));
        else mark=foot;
        held++;
      }
    }
    assert.ok(lift>.15,label+' missing leading knee');
    assert.equal(count,1,label+' duplicate or missing touchdown');
    assert.ok(wall?contact<dodgeTime:Math.abs(contact-dodgeTime)<=dt,label+' wrong landing time');
    assert.ok(held>=Math.floor(.032*hz),label+' no supported frames');
    assert.equal(k.evasion,0,label+' dash drift');
  }
  // Interrupt the landing with a real counter before the back leg
  // settles. The inner foot is still the lead at the contact frame.
  u.dashX=-.6;u.dashZ=.8;u.dash=dodgeTime;k.evade();
  while(u.dash>0){
    const distance=dodgeSpeed(u,dt)*dt;
    u.x+=u.dashX*distance;u.z+=u.dashZ*distance;
    u.dash=Math.max(0,u.dash-dt);step();
  }
  k.swing({combo:1,counter:true,windup:.175,duration:.405});
  assert.equal(k.driveFoot,-1,label+' wrong counter footing');
  for(let i=1;i<Math.ceil(.175*hz);i++)step();
  k.touch({});step();
  assert.equal(k.progress,.5,label+' mistimed counter');
  assert.ok(new T.Vector3(0,0,1).transformDirection(m.b.hand_r.matrixWorld).z>.8,label+' counter aim');
  wait(.58);
  u.guard=true;wait(.4);
  const base=point('pelvis'),tool=m.L.weapon==='hammer'?'hand_l':'hand_r';
  const hand=point(tool);
  const foe={x:u.x+1.56,z:u.z+2,combo:3};
  k.brace(false,foe);
  let sink=0,give=0,hipTime=0,handTime=0;
  for(let i=0;i<Math.ceil(.33*hz);i++){
    step();
    const knees=base.y-point('pelvis').y,recoil=hand.z-point(tool).z;
    if(knees>sink){sink=knees;hipTime=i}
    if(recoil>give){give=recoil;handTime=i}
  }
  assert.ok(sink>.05&&give>.05,label+' missing block '+sink+' '+give);
  assert.ok(hipTime>=handTime,label+' legs recoil before guard');
  k.brace(true,foe);
  let motion=0;
  for(let i=0;i<Math.ceil(.092*k.defense.style.time*hz);i++){
    step();motion=Math.max(motion,point(tool).distanceTo(hand));
  }
  assert.ok(k.defense.sweep>.55,label+' missed redirection');
  assert.ok(motion>.075,label+' static parry '+motion);
  const reply=replies[hero];
  u.guard=false;
  k.swing({combo:1,riposte:true,duration:reply.recover,windup:reply.wind});
  for(let i=1;i<Math.ceil(reply.wind*hz);i++)step();
  k.touch({});step();
  const aim=new T.Vector3(0,0,1).transformDirection(m.b.hand_r.matrixWorld);
  assert.equal(k.progress,.5,label+' mistimed reply');
  assert.ok(aim.z>.8,label+' reply aim '+aim.z);
  k.interrupt();k.deflected(foe);k.recoil(foe,12);u.stun=.4;
  wait(.091*k.defense.style.time);
  assert.ok(k.defense.beaten<-.8,label+' blade held after deflection');
  k.sleep();
  assert.equal(k.defense.active,false);
  assert.equal(k.check.load+k.dash.amount,0);
  // Culling clears the previous pose. The returning fighter may have
  // crossed the map in the interval between these two visible frames.
  for(const key of Object.keys(prev))delete prev[key];
  // A parry on the very first frame of guard can coincide with several
  // blocked arrows. Keep the reaction bounded and clear it on release.
  u.stun=0;wait(.33);u.guard=true;
  for(let i=0;i<5;i++)k.brace(false,foe,true);
  k.brace(true,{x:u.x-2,z:u.z+2,combo:4});
  wait(.097*k.defense.style.time);
  assert.ok(k.defense.sweep<-.63,label+' wrong side in a crowd');
  for(const name of ['load','press','side','redirect','sweep'])
    assert.ok(Math.abs(k.defense[name])<=1,label+' unbounded '+name);
  u.guard=false;wait(.65);
  assert.equal(k.defense.active,false);
  assert.ok(k.press<.005,label+' stuck guard');
  an.dispose();
}
assert.ok(maxSlide<.003,'outside ankle slid during support '+maxSlide);
assert.ok(maxHead<13,'head snapped '+maxHead);
assert.ok(maxAnkle<15,'ankle snapped '+maxAnkle);
assert.ok(peakSpeed<22,'wrist snapped '+peakSpeed);
console.log('Defense OK • '+frames+' scaled poses at 30/60/144 Hz, brake, wall, dodge counter, guard, parry and reply');
