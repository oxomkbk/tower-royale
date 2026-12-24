/** The survival view keeps the regular avatars at their actual skeleton scale.
 * Combat timing comes from the arena; none of these effects deal damage. */
import * as T from 'three';
import { HeroModel } from '../render/hero.js';
import { Animator } from '../render/anim.js';
import { P } from '../render/vfx.js';
import { Armoury } from './actor-arms.js';
import { BladeWake, weaponSweep } from './blade-wake.js';
import { ChimeWing } from './chime-art.js';
import { technique } from './actor-arts.js';
import {drawLink} from './link-effects.js';
import { Kinetics } from './kinetics.js';
import { Regalia } from './regalia.js';
import {contact,slipstream,prepareContact,edgeTint,skillContact,weaponContact} from './contact.js';
import {strikeSite} from './weight-transfer.js';

const aqua='#42e6ff', pearl='#fff5d8', gold='#ffc45f', fire='#ff6247';
const tau=2*Math.PI, clamp=T.MathUtils.clamp;
const mix=(a,b,dt,k=16)=>a+(b-a)*(1-Math.exp(-dt*k));
const ghostBlue=new T.Color(.08,.51,.78), ghostFrost=new T.Color(.58,.91,1);
const ghostRose=new T.Color(.85,.12,.55), ghostLilac=new T.Color(.9,.61,1.28);
const ghostHue=Object.fromEntries(Object.entries(edgeTint).map(([id,c])=>[id,new T.Color(c)]));
const tmp=new T.Vector3();
const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const overlay=w=>w/(1.001-w);
const stop=(a,dt)=>Math.max(0,a-dt);
const smooth=T.MathUtils.smoothstep;

function layer(an,name,pause) {
  const a=an.act(name,true);
  a.play().setEffectiveWeight(0);
  if(pause!==undefined){a.paused=true;a.time=pause}
  return a;
}

export class Actors {
  constructor(stage,sim,field) {
    this.stage=stage;
    this.field=field;
    this.chime=new ChimeWing(stage);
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
      elapsed:0,phase:(u.id*.618033989)%1,ghost:0,shadow:0,artBow:0,swing:0,landing:0,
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
    this.chime.warm();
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
  inShot(p,r=3.5){
    if(!this.stage.cam)return true;
    this.sphere.center.set(p.x,p.y+1,p.z);
    this.sphere.radius=r;
    return this.frustum.intersectsSphere(this.sphere);
  }
  frame(dt,focus=null,prime=false) {
    const cam=this.stage.cam;
    if(cam)this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const {me,units}=this.sim;
    // Use hysteresis at the edge of a brawl. The player, their lock and
    // opponents within sword range keep the full costume and afterimages.
    let crowd=0;
    for(const u of units){
      if(!u.dead&&(u.x-me.x)**2+(u.z-me.z)**2<121&&Math.abs(u.y-me.y)<5)crowd++;
    }
    this.packed=crowd>=(this.packed?5:7);
    this.focus=focus;
    for(const u of units){
      if(u.dead&&u.deadTime>2.15) {
        if(this.map.has(u.id))this.remove(this.map.get(u.id));
        continue;
      }
      const a=this.map.get(u.id)||this.add(u);
      const d=range(u,me);
      const visible=prime||d<49&&(d<(this.packed?5:9)||this.inShot(u));
      if(!visible) {
        if(!a.root.visible&&!a.dirty)continue;
        a.dirty=false;
        a.root.visible=false;
        a.m.cloth.cold=true;
        // Never resume an earlier swing when the camera turns back.
        this.endSwing(a);a.elapsed=0;
        a.motion.sleep();
        if(a.an.over.length||a.an.solo)a.an.update(dt,0);
        a.hold=a.flash=a.bladeTime=a.spin=a.reload=a.power=a.shadow=a.artBow=0;
        continue;
      }
      a.elapsed+=dt;
      const engaged=u===me||u===focus||u===me.cutTarget||u.cutTarget===me||
        u===me.riposteTarget||u===me.followTarget;
      a.secondary=this.packed&&!engaged&&d>5.25;
      // Distribute secondary rigs across render frames. Previously the
      // whole group would wake on the same frame and contend with hits.
      // Root motion stays at display rate. Never defer a close opponent,
      // a weapon contact or the first visible frame of a new animation.
      const hz=engaged?0:d>32?19:d>23?32:d>16?54:a.secondary?(d>9?58:72):0;
      if(hz&&a.root.visible){
        a.phase+=dt*hz;
        if(a.phase<1&&a.elapsed<.055&&!a.hold&&!a.flash&&!u.dash){
          a.m.group.position.set(u.x,u.y,u.z);
          continue;
        }
        a.phase-=Math.floor(a.phase);
      }
      a.root.visible=true;
      a.dirty=false;
      this.pose(a,a.elapsed,d);
      a.elapsed=0;
    }
    this.chime.frame(this.map.get(me.id),dt,this.sim.time);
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
    m.look.p=-a.draw*a.pitch;
    m.gazeT=u.dash||a.bladeTime>.02||u.stun||a.motion.stagger.slack>.31 ? .09 : .81;
    const poseTime=Math.max(0,dt-a.hold);
    a.hold=stop(a.hold,dt);
    // The bow, block and ready stance are upper-body layers. Locomotion keeps
    // driving the hips when the player strafes, and a blade hit can interrupt.
    const speed=a.motion.prepare(dt,poseTime);
    // Close the mouth between efforts instead of leaving a shout active
    // for the entire recovery. Flinching has a separate, briefer gesture.
    const k=a.motion,r=k.stagger;
    let effort=k.cut||k.skill?Math.sin(Math.PI*k.progress)**4:0;
    if(k.skill?.beats)for(const t of k.skill.beats)
      effort=Math.max(effort,1-smooth(Math.abs(k.age-t),0,.117));
    const exert=effort*(k.skill||k.cut>=3||k.counter||k.reply?1:.59);
    const pain=Math.max(.89*r.slack,.48*r.fold);
    m.mood=dead?0:clamp(.77*effort+a.block*.7+a.draw*.61+pain+.27*k.weight,0,1);
    const voice=this.cast?.aperture(u)??-1;
    const mouth=voice<0?Math.max(exert,pain,k.impact*.62):Math.max(voice,pain*.55,exert*.31);
    m.shout=dead?0:mix(m.shout||0,mouth,dt,voice<0?31:52);
    if(!dead&&r.slack>.56&&m.blink>=0)m.blink=-.003;
    const drawWeight=overlay(a.draw*.96);
    // The source clip is draw -> hold -> follow-through. Begin at release,
    // carry the fingertips past the jaw, reach out for a fresh nock, then
    // draw again. The crossbow uses a shorter pull on its cocking lever.
    const age=.32-a.reload,rail=m.L.weapon==='crossbow';
    const nock=smooth(age,0,.033)*smooth(a.reload,0,.051);
    const reach=rail?.202:.118;
    a.nockPose.time=age<.06?.45+.055*smooth(age,0,.06):age<.147?
      .505+(reach-.505)*smooth(age,.06,.147):reach+(.439-reach)*smooth(age,.147,.32);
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
    this.regalia.frame(a,dt,a.secondary?Math.max(d,12):d);
    if(a.wake){
      if(d<13){
        a.wake.flash=this.fx.flash;
        a.wake.update(a,dt);
      }else{
        a.wake.n=0;a.wake.mesh.visible=false;
        if(a.wake.charge)a.wake.charge.mesh.visible=false;
      }
    }
    if(d>23||dead||a.secondary)return;
    if((u.dash||a.shadow)&&d<14){
      if(a.ghost<=0) {
        if(a.shadow)this.fx.ghosts.add(m,ghostRose,ghostLilac,.255,.64);
        else this.fx.ghosts.add(m,u===this.sim.me?ghostHue[u.hero]||ghostBlue:ghostBlue,
          ghostFrost,.19,this.fx.flash===false?.26:.48);
        a.ghost=a.shadow?.044:.071;
      }
      a.ghost-=dt;
    }else a.ghost=0;
    if(a.motion.sole&&d<14) {
      const foot=m.bonePos('ball_'+a.motion.sole.side,tmp);
      this.fx.burst(foot.x,y+.06,foot.z,{n:3,c:m.P.glow,c2:pearl,s:.075,sp:.66,r:.18,vy:.19,life:.31,type:P.spark});
      this.field.sole(u,foot.x,y,foot.z,d);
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
        if(shot.u===this.sim.me||range(shot,this.sim.me)<25||this.inShot(shot,6))
          this.fx.ribbon(()=>m.parent?m.position:null,.108,shot.u===this.sim.me?edgeTint[shot.u.hero]||aqua:fire,pearl);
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
    if(!u)return;
    // Preserve threats to the player, even behind the camera. Only omit
    // presentation work, never projectiles, skill timing or AI decisions.
    const d=range(u,me);
    if(d>11&&(!v||range(v,me)>11)&&(!e.to||range(e.to,me)>11)&&
       (d>49||!this.inShot(u,6)&&(!v||!this.inShot(v))))return;
    // A dragon has its own rig and action clock. Only a hit on a humanoid
    // needs to pass through when the attacker is the boss.
    if((u.boss||u.beast)&&type!=='hit')return;
    const a=u.boss||u.beast?null:this.map.get(u.id)||this.add(u);
    const b=v&&!v.boss&&!v.beast?this.map.get(v.id):null;
    if(a&&!a.root.visible)a.dirty=true;
    if(b&&!b.root.visible)b.dirty=true;
    const limit=this.packed?5.25:14;
    const remote=u!==this.focus&&u!==me&&v!==me&&u.cutTarget!==me&&
      (d>(this.packed?6:20)&&(!v||range(v,me)>limit)&&(!e.to||range(e.to,me)>limit)||
       this.packed&&d>4.8&&v!==this.focus&&v&&range(v,me)>4.8);
    if(a&&['flow','arts','plunge','ult','dash','death','hook','shot'].includes(type)){
      a.motion.interrupt();this.endSwing(a);
    }
    const {x,y,z,yaw}=u;
    const c=u===me?aqua:fire;
    const px=x+.75*Math.sin(yaw),pz=z+.75*Math.cos(yaw);
    switch(type) {
      case 'chime':this.chime.fire(this.sim,e);break;
      case 'pulse':a.motion.pulse(e);break;
      case 'flow':
      case 'flowHit':
        drawLink(fx,a,e,u===me,remote);
        break;
      case 'arts':
      case 'ult':
      case 'plunge':
      case 'crash':
      case 'artImpact':
      case 'perfect':
        technique(fx,a,e,u===me,this.kit,remote);
        break;
      case 'swing': {
        this.endSwing(a);
        a.motion.swing(e);
        const combo=e.combo,heavy=combo>=3||e.counter||e.riposte;
        a.swing++;
        a.power=combo===4||e.counter||e.riposte?.94:heavy?.62:.33;
        if(!remote)a.arc=weaponSweep(fx,a,e,u===me);
        else if(heavy)fx.slash(x,y+1,z,yaw,2.4,c,pearl,{dur:.21,tilt:.23});
        break;
      }
      case 'hit': {
        // Guard already played its own impact. Do not overlay a successful
        // strike or freeze a second time for the chip damage it permits.
        const blocked=e.blocked;
        if(a&&e.combo)a.motion.touch(e);
        if(blocked)break;
        const site=strikeSite(e);
        if(b){
          // Glancing hits on armour travel into the shoulder rather than
          // throwing the entire body. Preserve the stronger flash in a burst.
          const glancing=e.armored&&!e.broke;
          b.flash=Math.max(b.flash,glancing?.069:e.heavy?.158:.091);
          b.m.u.flash.value.set(glancing?.47:1,glancing?.76:.56,glancing?1:.31,0);
          if(v.stun){b.motion.interrupt();this.endSwing(b);b.bladeTime=0}
          b.motion.recoil(u,glancing?4:e.broke?15:e.heavy?12:7,site);
        }
        if(!e.arrow||e.projectile&&e.heavy){
          const t=e.broke?.069:e.riposte?.064:e.counter?.054:e.pursuit?.044:[.028,.026,.031,.042,.054][e.combo||0];
          if(b)b.hold=Math.max(b.hold,t*1.2);
          if(a&&!e.arrow)a.hold=Math.max(a.hold,t);
        }
        if(u===me)weaponContact(fx,e,site);
        if(e.combo&&(u===me||v===me)){
          if(u===me&&(e.heavy||e.riposte||e.counter))skillContact(fx,e,site);
          contact(fx,e,u===me,site);break;
        }
        if(u===me&&v){skillContact(fx,e,site);break}
        if(v.beast||!b&&!v.boss)break;
        const {x:hx,y:py,z:hz}=site;
        if(remote){
          fx.one(hx,py,hz,{c:gold,s:e.heavy?1.05:.54,life:.14});
          break;
        }
        const dense=this.packed&&v!==me&&u!==this.focus;
        fx.burst(hx,py,hz,{c:gold,c2:pearl,type:P.spark,n:dense?5:e.heavy?19:10,s:.27,sp:e.heavy?8:5,g:-10,life:.32});
        fx.one(hx,py,hz,{c:pearl,s:(e.heavy?1.25:.76)*(dense||fx.flash===false?.49:1),life:.14});
        if(e.heavy&&!dense){
          fx.flourish(0,hx,py,hz,1.32,.29,c,u===me?0:1,.57);
          if(fx.flash!==false)fx.light(hx,py,hz,gold,9,.18);
        }
        break;
      }
      case 'parry':
      case 'guard': {
        const parry=type==='parry';
        a?.motion.brace(parry,v,e.arrow);
        if(a&&!parry&&u.guardBreak){
          a.motion.interrupt();this.endSwing(a);a.bladeTime=0;
          a.motion.recoil(v,13);
        }
        if(parry&&b&&v.stun&&!e.arrow){
          b.motion.touch({blocked:true});
          b.motion.interrupt();this.endSwing(b);b.bladeTime=0;
          b.motion.deflected(u);
          b.motion.recoil(u,12);
        }
        // The close-up clash is positioned at the weapons by calligraphy.
        if(u===me||v===me){if(parry&&a)a.power=.72;break}
        if(remote||this.packed||fx.crowd<.72){
          fx.one(px,y+1.26,pz,{type:P.star,c:gold,s:parry?.85:.36,life:.14});
          break;
        }
        const hue=u===me?edgeTint[u.hero]||gold:gold;
        fx.burst(px,y+1.2,pz,{n:parry?19:7,c:hue,c2:pearl,type:P.spark,s:.26,sp:parry?7:3,life:.38,g:-6});
        fx.one(px,y+1.26,pz,{type:P.star,c:pearl,s:(parry?1.31:.64)*(fx.flash===false?.42:1),life:.18});
        if(parry){
          fx.disc('rune',x,z,2.2,{y:y+.063,c:hue,c2:pearl,dur:.58,a:.8});
          fx.ring(x,z,3.25,gold,hue,{y:y+.09,dur:.39});
          if(fx.flash!==false)fx.light(px,y+1.35,pz,hue,13,.28);
          a.power=.72;
        }
        break;
      }
      case 'shot':
        a.reload=.32;
        a.motion.force.shot(a.m.L.weapon);
        a.draw=1;
        fx.one(px,y+1.41,pz,{c:u===me?edgeTint[u.hero]||c:c,s:.56,type:P.star,life:.14});
        break;
      case 'dash':
        a.motion.evade();a.power=.45;
        if(!remote)slipstream(fx,u,u===me);
        break;
      case 'hook':
        if(e.to)fx.disc('rune',e.to.x,e.to.z,1.48,{c:aqua,c2:gold,y:e.to.y+.045,dur:.82});
        a.power=.68;
        break;
      case 'jump':
      case 'land':
        if(type==='land')a.landing=.18;
        if(remote)break;
        fx.burst(x,y+.12,z,{type:P.feather,n:8,s:.13,c,c2:pearl,sp:2,vy:.56,life:.52,g:-4,r:.26});
        fx.ring(x,z,1.19,c,pearl,{y:y+.087,dur:.32,a:.35});
        break;
      case 'heal':
      case 'loot': {
        if(remote)break;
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
    this.chime.dispose();
    this.regalia.dispose();
    // Transient GPU sprites and point lights are time-based, outside clear().
    this.fx.update(2);
  }
}

