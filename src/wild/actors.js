/** The survival view keeps the regular avatars at their actual skeleton scale.
 * Combat timing comes from the arena; none of these effects deal damage. */
import * as T from 'three';
import { HeroModel } from '../render/hero.js';
import { Animator } from '../render/anim.js';
import { P } from '../render/vfx.js';
import { Armoury } from './actor-arms.js';
import { BladeWake } from './blade-wake.js';
import { technique } from './actor-arts.js';
import { Kinetics } from './kinetics.js';
import { Regalia } from './regalia.js';
import {contact,slipstream,prepareContact,edgeTint} from './contact.js';

const aqua='#42e6ff', pearl='#fff5d8', gold='#ffc45f', fire='#ff6247';
const tau=2*Math.PI, clamp=T.MathUtils.clamp;
const mix=(a,b,dt,k=16)=>a+(b-a)*(1-Math.exp(-dt*k));
const ghostBlue=new T.Color(.08,.51,.78), ghostFrost=new T.Color(.58,.91,1);
const ghostRose=new T.Color(.85,.12,.55), ghostLilac=new T.Color(.9,.61,1.28);
const tmp=new T.Vector3();
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const overlay=w=>w/(1.001-w);
const stop=(a,dt)=>Math.max(0,a-dt);

function layer(an,name,pause) {
  const a=an.act(name,true);
  a.play().setEffectiveWeight(0);
  if(pause!==undefined){a.paused=true;a.time=pause}
  return a;
}

export class Actors {
  constructor(stage,sim) {
    this.stage=stage;
    this.fx=stage.vfx;
    this.sim=sim;
    this.kit=new Armoury(this.fx);
    this.regalia=new Regalia(stage);
    this.map=new Map();
    this.arrows=new Map();
    this.frustum=new T.Frustum();
    this.view=new T.Matrix4();
    this.sphere=new T.Sphere(new T.Vector3(),3.5);
    for(const u of sim.units)this.add(u);
  }
  add(u){
    const m=new HeroModel(u.hero,u.skin||0,{shadow:this.stage.units.charShadow!==false});
    const an=new Animator(m);
    const root=new T.Group();
    root.add(m.group);
    this.stage.scene.add(root);
    m.group.position.set(u.x,u.y,u.z);
    m.group.rotation.y=u.yaw;
    m.look={p:0};
    const a={u,m,an,root,kit:this.kit.attach(m,root),dir:u.yaw,pitch:0,
      draw:0,block:0,jump:0,bladeTime:0,reload:0,power:0,flash:0,hold:0,
      elapsed:0,ghost:0,shadow:0,artBow:0,swing:0,landing:0,
      bowPose:layer(an,'Bow_Hold'),nockPose:layer(an,'Bow_Shoot',0),
      blockPose:layer(an,'Sword_Block^',.27),
      jumpPose:layer(an,'Jump_Loop'),hookPose:layer(an,'NinjaJump_Idle_Loop'),
      readyPose:layer(an,'Sword_Idle^')
    };
    a.motion=new Kinetics(a);
    this.regalia.equip(a);
    if(edgeTint[u.hero])a.wake=new BladeWake(root,u!==this.sim.me);
    root.visible=false;
    this.map.set(u.id,a);
    return a;
  }
  prepareEcho(){
    prepareContact(this.fx);
    const m=this.map.get(this.sim.me.id).m;
    this.fx.ghosts.add(m,ghostBlue,ghostFrost,.01,.001);
  }
  remove(a) {
    this.regalia.remove(a);
    a.kit.shield.material.dispose();
    a.wake?.dispose();
    a.an.dispose();a.m.dispose();a.root.removeFromParent();
    this.map.delete(a.u.id);
  }
  frame(dt) {
    const cam=this.stage.cam;
    if(cam)this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const {me,units}=this.sim;
    for(const u of units){
      if(u.dead&&u.deadTime>2.15) {
        if(this.map.has(u.id))this.remove(this.map.get(u.id));
        continue;
      }
      const a=this.map.get(u.id)||this.add(u);
      const d=range(u,me);
      this.sphere.center.set(u.x,u.y+1,u.z);
      const visible=d<49&&(d<12||!cam||this.frustum.intersectsSphere(this.sphere));
      if(!visible) {
        a.root.visible=false;
        a.m.cloth.cold=true;
        // Never resume an earlier swing when the camera turns back.
        a.motion.reset();a.motion.interrupt(true);
        if(a.an.over.length||a.an.solo)a.an.update(dt,0);
        a.hold=a.flash=a.bladeTime=a.spin=a.reload=a.power=a.shadow=a.artBow=0;
        continue;
      }
      a.elapsed+=dt;
      if(d>20&&a.root.visible&&a.elapsed<(d>32?.057:.03))continue;
      a.root.visible=true;
      this.pose(a,a.elapsed,d);
      a.elapsed=0;
    }
    this.flights();
    this.fx.update(dt);
  }

  pose(a,dt,d){
    const {u,an,m}=a;
    const {x,y,z,dead}=u;
    a.dir=a.motion.turn(dt);
    a.pitch=mix(a.pitch,u.pitch||0,dt,25);
    a.artBow=stop(a.artBow,dt);a.shadow=stop(a.shadow,dt);
    a.draw=mix(a.draw,(u.aim||a.artBow)&&!u.hook&&!dead&&!u.stun&&!u.dash&&!u.diving&&!a.bladeTime?1:0,dt,25);
    a.block=mix(a.block,u.guard&&!dead?1:0,dt,23);
    a.jump=mix(a.jump,u.air&&!dead?1:0,dt);
    a.bladeTime=stop(a.bladeTime,dt);a.reload=stop(a.reload,dt);
    a.power=stop(a.power,dt);a.flash=stop(a.flash,dt);
    a.landing=stop(a.landing,dt);
    m.group.position.set(x,y,z);
    m.group.rotation.set(0,a.dir,0);
    m.dead=dead;
    if(dead&&!an.base)an.death();
    m.u.dis.value=dead?clamp((u.deadTime-1.18)*1.09,0,1.05):0;
    m.u.flash.value.w=a.flash*(this.fx.flash?2.25:.58);
    m.u.pow.value=a.power*.58+(u.stun ? .055 : 0)+(u.energy>=100?.10:0);
    m.mood=dead?0:clamp(a.bladeTime*2+a.block*.7+a.draw*.75,0,1);
    m.shout=Math.min(1,a.bladeTime*2);
    m.look.p=-a.draw*a.pitch;
    m.gazeT=u.dash||a.bladeTime>.02||u.stun ? .09 : .81;
    const poseTime=Math.max(0,dt-a.hold);
    a.hold=stop(a.hold,dt);
    // The bow, block and ready stance are upper-body layers. Locomotion keeps
    // driving the hips when the player strafes, and a blade hit can interrupt.
    const speed=a.motion.prepare(dt,poseTime);
    const drawWeight=overlay(a.draw*.96);
    const nock=Math.min(1,(.32-a.reload)*13,a.reload*13);
    a.nockPose.time=.02+(.32-a.reload)*1.33;
    a.nockPose.setEffectiveWeight(drawWeight*nock);
    a.bowPose.setEffectiveWeight(drawWeight*(1-nock));
    a.blockPose.setEffectiveWeight(overlay(a.block*.94));
    const freeArms=(1-Math.max(a.draw,a.block,a.motion.weight))*(u.stun?.2:1);
    a.jumpPose.setEffectiveWeight(!u.hook&&!u.diving?overlay(a.jump*.90*freeArms):0);
    a.hookPose.setEffectiveWeight(u.hook?overlay(a.jump*.92):0);
    an.update(poseTime,speed);
    a.motion.pose(d);
    if(a.spin>0) {
      a.spin=stop(a.spin,dt);
      const k=1-a.spin/.53;
      m.body.rotation.y=-tau*(k*k*(3-2*k));
      if(!a.spin)m.body.rotation.y=0;
    }
    m.motion(dt);
    this.kit.update(a,dt);
    this.regalia.frame(a,dt,d);
    if(a.wake){
      if(d<13)a.wake.update(a,dt);
      else {a.wake.n=0;a.wake.mesh.visible=false}
    }
    if(d>23||dead)return;
    if(u.dash||a.shadow){
      if(a.ghost<=0) {
        if(a.shadow)this.fx.ghosts.add(m,ghostRose,ghostLilac,.255,.64);
        else this.fx.ghosts.add(m,ghostBlue,ghostFrost,.19,.48);
        a.ghost=a.shadow?.044:.071;
      }
      a.ghost-=dt;
    }else a.ghost=0;
    if(a.motion.sole) {
      const foot=m.bonePos('ball_'+a.motion.sole.side,tmp);
      this.fx.burst(foot.x,y+.06,foot.z,{n:3,c:m.P.glow,c2:pearl,s:.075,sp:.66,r:.18,vy:.19,life:.31,type:P.spark});
      if(y<0)this.fx.onSplash?.(foot.x,foot.z,.84);
    }
  }

  flights(){
    // Share the lifetime of each arrow with its collision object so a blocked
    // shot never flies out the other side of a hero or through a wall.
    const arrows=this.sim.arrows||[];
    for(const shot of arrows){
      let m=this.arrows.get(shot);
      if(!m){
        m=new T.Mesh(this.fx.G.arrow,this.kit.filament);
        m.quaternion.setFromUnitVectors(tmp.set(0,0,1),new T.Vector3(shot.dx,shot.dy,shot.dz));
        m.scale.set(.77,.77,1.2);
        this.stage.scene.add(m);
        this.arrows.set(shot,m);
        m.position.copy(shot);
        this.fx.ribbon(()=>m.parent?m.position:null,.108,shot.u===this.sim.me?aqua:fire,pearl);
      }
      m.position.copy(shot);
    }
    for(const [shot,m] of this.arrows)if(!arrows.includes(shot)){
      this.arrows.delete(shot);m.removeFromParent();
      if(range(shot,this.sim.me)<24)this.fx.burst(shot.x,shot.y,shot.z,{n:5,s:.18,life:.21,c:gold,type:P.spark,sp:3});
    }
  }


  event(e) {
    const {type,u,target:v}=e;
    const fx=this.fx, me=this.sim.me;
    if(!u||range(u,me)>49&&(!v||range(v,me)>34))return;
    // A dragon has its own rig and action clock. Only a hit on a humanoid
    // needs to pass through when the attacker is the boss.
    if((u.boss||u.beast)&&type!=='hit')return;
    const a=u.boss||u.beast?null:this.map.get(u.id)||this.add(u);
    const b=v&&!v.boss&&!v.beast?this.map.get(v.id):null;
    if(a&&['arts','plunge','ult','dash','death','hook','shot'].includes(type)){
      a.motion.interrupt();this.endSwing(a);
    }
    const {x,y,z,yaw}=u;
    const c=u===me?aqua:fire;
    const px=x+.75*Math.sin(yaw),pz=z+.75*Math.cos(yaw);
    switch(type) {
      case 'arts':
      case 'ult':
      case 'plunge':
      case 'crash':
      case 'perfect':
        technique(fx,a,e,u===me,this.kit);
        break;
      case 'swing': {
        this.endSwing(a);
        a.motion.swing(e);
        const combo=e.combo,heavy=combo>=3||e.counter;
        a.swing++;
        a.power=combo===4||e.counter?.94:heavy?.62:.33;
        const tint=u===me?edgeTint[u.hero]:fire;
        const height=[0,1.08,1.02,1.26,.97][combo];
        const follow=()=>({x:u.x,y:u.y+height,z:u.z});
        const duration=heavy?.29:.23,tilt=e.counter?.46:[0,-.22,-.32,-.87,1.42][combo];
        // A thin outer air cut accompanies the trail measured from the grip.
        // Keep the handle so a cancelled windup can't leave a delayed slash.
        a.arc=fx.slash(x,y+height,z,yaw,heavy?3.18:2.86,tint,heavy?gold:pearl,
          {follow,delay:Math.max(0,a.motion.hit-duration*.36),tilt,flip:combo===2||e.counter,
           dur:duration,a:u===me?.54:.39});
        break;
      }
      case 'hit': {
        if(a&&e.combo)a.motion.touch();
        if(b){
          b.flash=e.heavy?.18:.105;
          b.m.u.flash.value.set(1,.56,.31,0);
          if(v.stun){b.motion.interrupt();this.endSwing(b)}
          b.motion.recoil(u,v.guard?2:e.heavy?12:7);
          if(v.stun||!v.guard&&!b.bladeTime&&!v.aim)b.an.play('hit',e.heavy?.31:.21);
        }
        if(!e.arrow&&!v.guard){
          const t=e.counter?.054:[.028,.026,.031,.042,.054][e.combo||0];
          if(b)b.hold=Math.max(b.hold,t*1.2);
          if(a)a.hold=Math.max(a.hold,t);
        }
        if(e.combo&&(u===me||v===me)){
          contact(fx,e,u===me);break;
        }
        if(v.beast||!b&&!v.boss)break;
        const surface=v.boss?Math.min(1,1.29/Math.max(.01,range(v,u))):0;
        const hx=v.x+(u.x-v.x)*surface,hz=v.z+(u.z-v.z)*surface,py=v.y+(v.boss?1.8:1.19);
        fx.burst(hx,py,hz,{c:gold,c2:pearl,type:P.spark,n:e.heavy?23:10,s:.27,sp:e.heavy?8:5,g:-10,life:.32});
        fx.one(hx,py,hz,{c:pearl,s:e.heavy?1.25:.76,life:.14});
        if(e.heavy){
          fx.flourish(0,hx,py,hz,1.32,.29,c,u===me?0:1,.57);
          fx.light(hx,py,hz,gold,9,.18);
        }
        break;
      }
      case 'parry':
      case 'guard': {
        const parry=type==='parry';
        a?.motion.brace(parry);
        if(parry&&b&&v.stun){b.motion.interrupt();this.endSwing(b);b.motion.recoil(u,12);b.an.play('knock',.45)}
        fx.burst(px,y+1.2,pz,{n:parry?27:9,c:gold,c2:pearl,type:P.spark,s:.26,sp:parry?7:3,life:.38,g:-6});
        fx.one(px,y+1.26,pz,{type:P.star,c:pearl,s:parry?1.31:.64,life:.18});
        if(parry){
          fx.disc('rune',x,z,2.2,{y:y+.063,c:gold,c2:pearl,dur:.58,a:.8});
          fx.ring(x,z,3.25,gold,pearl,{y:y+.09,dur:.39});
          fx.light(px,y+1.35,pz,gold,13,.28);
          a.power=.72;
        }
        break;
      }
      case 'shot':
        a.reload=.32;
        a.draw=1;
        fx.one(px,y+1.41,pz,{c,s:.56,type:P.star,life:.14});
        break;
      case 'dash':
        a.motion.evade();a.power=.45;
        slipstream(fx,u,u===me);
        break;
      case 'hook':
        if(e.to)fx.disc('rune',e.to.x,e.to.z,1.48,{c:aqua,c2:gold,y:e.to.y+.045,dur:.82});
        a.power=.68;
        break;
      case 'jump':
      case 'land':
        if(type==='land')a.landing=.18;
        fx.burst(x,y+.12,z,{type:P.feather,n:8,s:.13,c,c2:pearl,sp:2,vy:.56,life:.52,g:-4,r:.26});
        fx.ring(x,z,1.19,c,pearl,{y:y+.087,dur:.32,a:.35});
        break;
      case 'heal':
      case 'loot': {
        const heal=type==='heal';
        fx.helix(x,y,z,.62,1.49,heal?'#4affc6':gold,pearl,{dur:.6});
        fx.burst(x,y+.22,z,{n:13,c:heal?'#3affad':gold,c2:pearl,type:P.star,s:.17,sp:.83,vy:2,life:.65,r:.44});
        break;
      }
      case 'death':
        a.an.death();a.spin=0;a.m.body.rotation.y=0;
        fx.burst(x,y+.8,z,{c,c2:pearl,n:21,type:P.feather,s:.24,sp:2.5,life:1.1,vy:1.3});
        break;
    }
  }
  endSwing(a){
    if(a.arc){this.fx.free(a.arc);a.arc=null}
  }
  dispose() {
    for(const a of this.map.values())this.remove(a);
    for(const m of this.arrows.values())m.removeFromParent();
    this.arrows.clear();
    this.fx.clear();
    this.kit.dispose();
    this.regalia.dispose();
    // Transient GPU sprites and point lights are time-based, outside clear().
    this.fx.update(2);
  }
}

