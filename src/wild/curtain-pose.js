import * as T from 'three';
import {HeroModel} from '../render/hero.js';
import {clips} from '../render/anim.js';
import {cues} from './curtain-call.js';

import {CurtainFace} from './curtain-face.js';
import {performances,sample} from './curtain-score.js';

const rad=Math.PI/180;
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const smooth=(a,b,t)=>T.MathUtils.smootherstep(t,a,b);
const X=v(1),Z=v(0,0,1),Y=v(0,1),grip=new T.Quaternion(-.5,-.5,-.5,.5);
const base=v(),elbow=v(),end=v(),direction=v(),side=v(),toward=v(),from=v(),target=v(),pole=v();
const rot=new T.Quaternion(),world=new T.Quaternion(),parent=new T.Quaternion(),wrist=new T.Quaternion();
function orient(b,q){
  b.parent.getWorldQuaternion(parent);
  b.quaternion.copy(parent.invert().multiply(q));
  b.updateMatrixWorld(true);
}
function turn(b,q){
  b.getWorldQuaternion(world);world.premultiply(q);
  orient(b,world);
}
function steer(b,c,goal){
  c.getWorldPosition(from).sub(b.getWorldPosition(base)).normalize();
  turn(b,rot.setFromUnitVectors(from,goal.normalize()));
}
// Analytic two-bone reach. Lock the feet before changing the chest and wrists.
// The target, pole and weapon axes are authored in the model's unscaled frame.
function reach(a,b,c,p,axis){
  a.getWorldPosition(base);b.getWorldPosition(elbow);c.getWorldPosition(end);
  const l=base.distanceTo(elbow),r=end.distanceTo(elbow);
  direction.subVectors(p,base);
  const d=T.MathUtils.clamp(direction.length(),Math.abs(l-r)+.002,l+r-.001);
  direction.normalize();
  side.copy(axis).addScaledVector(direction,-direction.dot(axis)).normalize();
  const h=(l*l+d*d-r*r)/(2*d);
  toward.copy(direction).multiplyScalar(h).addScaledVector(side,Math.sqrt(Math.max(0,l*l-h*h)));
  steer(a,b,toward);
  steer(b,c,toward.copy(p).sub(b.getWorldPosition(elbow)));
}

// Wrist coordinates, then blade axis. The charge, cut, follow-through and rest
// keys describe the actual held weapon, so the tracer can follow the metal.
const gestures={
  jianchen:[
    [-.26,1.01,.34, .87,.23,.46],[-.33,1.45,.28, .3,.91,-.09],
    [-.64,1.24,.31,-.89,.24,.27],[-.55,1.02,.16,-.88,-.42,.1],
    [-.41,1.01,.15,-.4,-.68,.81]],
  lingxiao:[
    [-.32,1.14,.24,-.73,.47,.45],[-.43,1.24,.19,-.48,.67,-.36],
    [-.31,1.28,.52,-.09,.46,.94],[-.51,1.04,.27,-.51,.86,.13],
    [-.41,.9,.17,-.41,.93,-.27]],
  zhenyue:[
    [-.48,.94,.2,-.94,-.19,.33],[-.31,1.44,.28,-.3,.77,-.45],
    [-.4,1.04,.45,-.46,-.52,.67],[-.47,.89,.2,-.5,-.68,.42],
    [-.47,.88,.17,-.61,-.62,.31]],
  yueying:[
    [-.16,1.1,.3,.79,.31,.54],[-.1,1.34,.33,.85,.32,.26],
    [-.68,1.32,.13,-.9,.17,.34],[-.54,.99,.1,-.85,-.31,-.21],
    [-.39,.92,.1,-.75,-.58,-.26]],
  zhuguang:[
    [-.07,1.13,.41,.1,.4,1],[-.11,1.38,.12,0,.34,1],
    [-.36,1.39,.03,0,.27,1],[-.51,1.23,-.03,0,.3,1],
    [-.34,.88,.07,0,-.24,1]],
  leisun:[
    [-.31,.96,.25,-.48,-.46,.85],[-.36,1.26,.32,-.48,.14,.85],
    [-.24,1.38,.46,-.18,.02,1],[-.27,1.47,.24,-.48,.48,.76],
    [-.37,.92,.22,-.53,-.65,.79]]
};
const aim=v(),hand=v(),left=v(),light=v(),leftBlade=v();
const facing=new T.Quaternion(),shoe=new T.Quaternion();

// Convert an anatomical curl in the avatar bind frame to each phalanx's
// own local axis. Only free fingers are keyed; weapon grips stay on the rig.
function freeHand(m,id){
  const archer=id==='zhuguang',joints=[];
  if(id==='yueying'||id==='zhenyue')return joints;
  const names=['index','middle','ring','pinky'],av=m.a.av;
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    const bone=m.b[names[i]+'_0'+(j+1)+(archer?'_r':'_l')];
    if(!bone)continue;
    const rest=new T.Quaternion().setFromRotationMatrix(av.rest[bone.name]);
    const axis=v(0,0,archer?1:-1).applyQuaternion(rest.clone().invert());
    const local=new T.Quaternion().setFromRotationMatrix(av.rest[bone.parent.name]).invert().multiply(rest);
    joints.push({bone,local,axis,finger:i,angle:[1.07,1.43,.93][j]});
  }
  return joints;
}

function articulate(joints,id,won,t,beat){
  for(const {bone,local,axis,finger:i,angle} of joints){
    const s=t-.027*i;
    let curl=.26+i*.075;
    if(id==='jianchen'){
      const salute=won?smooth(1.88,2.43,s)-smooth(3.02,3.88,s):0;
      curl+=(i<2?-.22:.38)*salute;
      if(!won)curl+=.28*(smooth(.96,1.48,s)-smooth(2.2,2.87,s));
    }else if(id==='lingxiao'){
      const beckon=smooth(1.98,2.39,s)-smooth(2.51,2.86,s);
      curl=won?.72-.64*beckon:.35+.43*smooth(2,2.74,s);
    }else if(id==='zhuguang'){
      const release=won?smooth(beat-.04,beat+.12,s)-.62*smooth(1.61,2.43,s):
        smooth(.76,1.27,s)-smooth(2.04,2.77,s);
      curl=(i<2?.58:.68)-.53*release;
    }else if(id==='leisun'){
      const cradle=won?smooth(1.7,2.21,s)-smooth(2.75,3.24,s):
        smooth(.32,.83,s)-smooth(.88,1.34,s);
      curl-=.23*cradle;
    }
    bone.quaternion.copy(local).multiply(rot.setFromAxisAngle(axis,curl*angle));
  }
}
export class CurtainPose{
  constructor(g,scene,won,id=g.sim.me.hero){
    this.won=won;
    const me=g.sim.me;
    this.id=id;
    const m=this.m=new HeroModel(id,me.hero===id?me.skin||0:0,{shadow:false});
    this.actors=g.actors;
    const root=new T.Group();
    root.add(m.group);scene.add(root);
    m.look={};m.gaze=1;m.gazeT=1;
    const u={id:me.id,hero:id,x:0,y:0,z:0,speed:0};
    const a=this.actor={m,u,dir:0,root,kit:g.actors.kit.attach(m,root),closeWeapon:true,
      motion:{force:{rear:{p:0}},weight:0},power:0,block:0,draw:id==='zhuguang'?1:0,pitch:0,reload:0};
    g.actors.regalia.equip(a);
    this.mixer=new T.AnimationMixer(m.body);
    this.idle=this.mixer.clipAction(clips().Ceremonial_Idle).play();
    this.idle.paused=true;
    const script=this.script=performances[id][won?0:1];
    const beat=this.beat=cues[id].breakAt;
    const times=[0,beat-.22,beat+.11,beat+.58,3.61];
    this.path=script.right||gestures[id].map(([x,y,z,...axis],i)=>[times[i],x*100,y*100,z*100,...axis]);
    this.face=new CurtainFace(m,won);
    this.fingers=freeHand(m,id);
    this.bodyKey=[];this.offKey=[];this.handKey=[];this.lensKey=[];
    this.tip=v();this.hilt=v();
  }
  lens(t){return sample(this.script.lens,t,this.lensKey)}
  point(p){return this.m.body.localToWorld(p)}
  feet(s,t,load){
    const m=this.m,b=m.b,k=s===1?'l':'r',foot=b['foot_'+k];
    const [leg,lift,plant,step,width]=this.script.step;
    const progress=smooth(lift,plant,t);
    const arc=leg===s?Math.sin(progress*Math.PI):0;
    const stride=(s>0?.138:-.197)-s*(leg===s?step*(.65-progress):0);
    const heel=s<0?Math.max(0,load-.14):0;
    this.point(target.set(s*(width+.04*arc),.1+.086*arc+.18*heel,stride));
    pole.set(s*.43,-.07,1).applyQuaternion(facing);
    foot.getWorldQuaternion(shoe);
    shoe.premultiply(rot.setFromAxisAngle(X,1.88*heel+.29*arc));
    reach(b['thigh_'+k],b['calf_'+k],foot,target,pole);
    orient(foot,shoe);
  }
  arm(s,where,axis){
    const b=this.m.b,k=s===1?'l':'r';
    this.point(target.copy(where));
    pole.set(s*.92,-.65,-.42).applyQuaternion(facing);
    reach(b['upperarm_'+k],b['lowerarm_'+k],b['hand_'+k],target,pole);
    if(axis){
      axis.normalize();
      wrist.setFromUnitVectors(Y,axis).premultiply(facing).multiply(grip);
      orient(b['hand_'+k],wrist);
    }
  }
  frame(t,dt,jaw,spin=0,elapsed,call,orbit){
    const {id,m,actor:a,beat,won}=this;
    const b=m.b,hit=t-beat,script=this.script;
    this.idle.time=(t*.69)%this.idle.getClip().duration;this.mixer.update(0);
    articulate(this.fingers,id,won,t,beat);
    const [sink,weight,bend,twist,roll,nod,glance,tilt,warmth,effort]=sample(script.body,t,this.bodyKey);
    // Drive the inhale and the accent from the same take as the lips.
    // The shoulders release first, the hand and cloth follow a little later.
    const stress=call.clock[3][0],phrase=elapsed-stress;
    const wind=smooth(-.73,-.28,phrase)-smooth(-.28,.14,phrase);
    const accent=smooth(-.19,.06,phrase)-smooth(.07,.48,phrase);
    const after=smooth(-.07,.15,phrase)-smooth(.18,.59,phrase);
    const energy=id==='lingxiao'||id==='zhenyue'?1:id==='yueying'?.34:.61;
    const laugh=won&&id==='zhenyue'?Math.sin(19*elapsed)*(smooth(2.08,2.43,elapsed)-smooth(2.89,3.27,elapsed)):0;
    const breath=Math.sin(t*(won?2.83:3.87)+script.step[4]*10)-wind*energy+.86*laugh;
    const sway=Math.sin(t*1.83+script.step[5]);
    // Lock the root through the stride. A small wave travels up the spine
    // after the hips have already changed direction.
    const yaw=spin+rad*script.step[5];
    a.dir=yaw;m.group.rotation.y=yaw;facing.copy(m.group.quaternion);
    const load=.01*sink+.005*breath+.014*accent*energy;
    m.body.updateWorldMatrix(true,true);
    this.point(target.set(.01*weight+.007*sway,.93-load,-.072-.06*load+.005*breath));
    b.pelvis.position.copy(b.pelvis.parent.worldToLocal(target));b.pelvis.updateMatrixWorld(true);
    this.feet(1,t,load);this.feet(-1,t,load);
    const charge=smooth(.01,beat-.22,t)-smooth(beat-.24,beat+.17,t);
    const swipe=smooth(-.27,.14,hit)-smooth(.18,1.06,hit);
    const release=smooth(.12,1.12,hit);
    const lean=rad*bend+breath*(won?.017:.029)+.052*energy*(accent-.48*wind)+.026*laugh;
    let delay=0;
    for(const name of ['spine_01','spine_02','spine_03']){
      const bone=b[name];
      turn(bone,rot.setFromAxisAngle(Y,(rad*twist+.016*sway+.071*energy*(after-wind))/3));
      turn(bone,rot.setFromAxisAngle(X,(lean+.02*Math.sin(t*3.3-delay))/3));
      turn(bone,rot.setFromAxisAngle(Z,(roll*rad+.012*sway)/3));
      delay+=.45;
    }
    const [x,y,z,ax,ay,az]=sample(this.path,t,this.handKey);
    hand.set(.01*x,.01*y+.008*breath,.01*z+.006*sway);
    if(id!=='zhuguang')aim.set(ax,ay,az);
    const [ox,oy,oz]=sample(script.off,t,this.offKey);
    left.set(ox*.01,oy*.01+.009*breath,oz*.01-.006*sway);
    if(id==='zhenyue'){
      left.x+=.05*after;left.y+=.04*wind-.054*after;
      hand.y+=.044*wind+.018*laugh;
    }else if(id==='lingxiao'){
      left.z+=.056*accent;left.y-=.051*after;
    }else if(id==='jianchen'){
      hand.z+=.024*wind;left.x-=.022*after;
    }else if(id==='leisun'){
      left.y+=.032*wind-.035*after;left.x+=.039*after;
    }else if(id==='yueying'){
      left.x+=.05*wind;hand.x-=.05*wind;aim.y+=.12*after;
    }
    if(id==='zhuguang'){
      // Reach back on "我还有一箭", but only bring the string across
      // after the close-up has opened out. Keep both eyes in the clear.
      const lift=won?(1-release)*smooth(0,.55,t):smooth(2.87,3.52,t);
      a.pitch=.32*lift-.28;
      a.reload=won?(hit<0?0:Math.min(.32,.184+hit)):.32*(1-lift);
    }
    this.arm(-1,hand,id==='zhuguang'?null:aim);
    if(id==='yueying'){
      leftBlade.set(-aim.x,aim.y,aim.z);
      // The blades separate at the crossing rather than passing through the throat.
      const cross=won?smooth(.08,.56,t)-smooth(.6,.83,t):0;
      leftBlade.z+=cross*.55;
    }
    this.arm(1,left,id==='yueying'?leftBlade:null);
    if(id==='jianchen'&&won){
      const salute=smooth(1.86,2.49,t)-smooth(3.03,3.86,t);
      if(salute>0){
        // Straighten the two leading fingers diagonally beside the breastplate.
        b.middle_01_l.getWorldPosition(from).sub(b.hand_l.getWorldPosition(base)).normalize();
        target.set(-.72,.69,.08).normalize().applyQuaternion(facing);
        rot.setFromUnitVectors(from,target);
        turn(b.hand_l,wrist.identity().slerp(rot,.78*salute));
      }
    }
    a.power=won?.22+.66*Math.max(charge,swipe):.09*effort;
    m.look.y=glance*rad+.026*sway;
    m.look.p=nod*rad+breath*.017+this.face.brow*.024+(accent-.58*wind-.5*after)*.068*energy;
    m.look.r=tilt*rad+.018*Math.cos(2.1*t)+.036*after*this.face.side;
    m.u.pow.value=won?.06+.25*swipe:.01;
    m.motion(dt);
    this.face.play(t,dt,script,warmth,effort,jaw,elapsed,call,orbit-yaw-m.look.y);
    this.actors.kit.update(a,dt);this.actors.regalia.frame(a,dt,1);
    const kit=a.kit,metal=id==='zhuguang'?kit.bow:kit.blade;
    kit.shadow.visible=false;
    if(id==='lingxiao'){
      // Let the grip slide down the shaft until its ferrule reaches the terrace.
      light.copy(Y).applyQuaternion(metal.quaternion);
      const plant=won?release:smooth(.41,.85,t);
      if(light.y>.6)metal.position.addScaledVector(light,plant*(.862-metal.position.y/light.y));
    }
    const length=({lingxiao:1.84,zhenyue:1.08,yueying:.71,zhuguang:.83,leisun:.75,jianchen:1.14})[id];
    this.hilt.copy(metal.position);
    this.tip.set(0,length,0).applyQuaternion(metal.quaternion).add(metal.position);
  }
  dispose(){
    this.actors.regalia.remove(this.actor);
    this.actor.kit.shield.material.dispose();
    this.mixer.stopAllAction();this.mixer.uncacheRoot(this.m.body);
    this.face.dispose();this.m.dispose();this.actor.root.removeFromParent();
  }
}
