/** Third-person motion layer. All joint targets are in unscaled rig metres,
 * +Z forward, +X to the actor's left. Gameplay owns the root and contact time. */
import * as T from 'three';
import {forms,stanceProfiles,guards,guardedCuts,evadeCuts,pursuitCuts} from './forms.js';
import {artPoses,linkPoses} from './skill-poses.js';
import {WeightTransfer} from './weight-transfer.js';
import {CheckStep,DodgeStep,Deflection} from './defense-motion.js';
import {signature,strikeTrack,HandTransfer,Stagger} from './strike-motion.js';

const pi=Math.PI, tau=2*pi, {clamp}=T.MathUtils;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const damp=(a,b,k,t)=>a+(b-a)*(1-Math.exp(-k*t));
const V=()=>new T.Vector3(), Q=()=>new T.Quaternion();
const P=V(),D=V(),A=V(),B=V(),C=V(),pole=V(),target=V();
const rot=Q(),inv=Q(),dest=Q(),order=new T.Euler(0,0,0,'YXZ');
const normal=V(),offset=V(),matrix=new T.Matrix4(),up=new T.Vector3(0,1,0);
const legQ=Q(),plantQ=Q(),toeVector=V(),stepGoal=V();
const gripQ=Q(),shaft=V(),handle=V(),supportHand=V();

/** Keys: time, wrist target XYZ, blade azimuth & elevation, torso twist,
 * drop of centre of mass, forward lean. Normalised time .5 is the hit.
 * Give the backswing and recovery their own time, independent of attack speed. */
const cuts=[
  null,
  [ // Draw from the outside right, across the ribs to the opposite shoulder.
    [0,  -.32,.94,.08, -.65,.42,-.17,.02, .04],
    [.21,-.5,1.07,.01,-1.93,.58,-.73,.08, .1],
    [.34,-.49,1.13,.27,-1.47,.29,-.43,.07, .09],
    [.50,-.11,1.13,.55,0,.02,.49,.08, .2],
    [.66, .25,1.02,.35,1.57,-.19,.96,.12,.23],
    [.81, .29,1.08,.22,1.91,-.08,.93,.1,.15],
    [1,   .18,1.19,.25,1.35,.36,.66,.06, .04]
  ],
  [ // Backhand, rolling the shoulder into a high finish.
    [0,   .18,1.19,.25,1.35,.36,.66,.06,.04],
    [.22, .3,1.08,.25,1.94,-.21,1,.11,.18],
    [.36, .2,1,.41,1.11,-.33,.78,.14,.25],
    [.50,-.13,1.04,.53,0,.09,.28,.1,.21],
    [.65,-.54,1.18,.30,-1.33,.39,-.54,.06,.12],
    [.81,-.55,1.32,.08,-1.92,.62,-.76,.03,.05],
    [1,  -.41,1.34,.1,-1.45,.87,-.54,.02,-.04]
  ],
  [ // Diagonal overhead cut. Leave the point low for the rising blow.
    [0,  -.41,1.34,.1,-1.45,.87,-.54,.02,-.04],
    [.21,-.29,1.58,-.06,-1.8,1.54,-.66,.04,-.15],
    [.36,-.21,1.54,.25,-.58,1.07,-.18,.04,.0],
    [.50,-.07,1.12,.59,.07,-.03,.44,.13,.24],
    [.61, .06,.74,.41,.59,-.56,.73,.21,.33],
    [.80, .03,.74,.35,.88,-.47,.53,.17,.32],
    [1,  -.18,.81,.31,.45,-.44,.05,.1,.21]
  ],
  [ // Push through the rear leg and lead with the elbow into a rising cut.
    [0,  -.18,.81,.31,.45,-.44,.05,.10,.21],
    [.22,-.32,.63,.15,-.78,-.39,-.52,.23,.4],
    [.36,-.31,.68,.32,-.4,-.66,-.31,.2,.27],
    [.50,-.14,1.12,.55,0,.03,.38,.04,.14],
    [.65,-.1,1.61,.33,.34,1.03,.72,-.02,-.15],
    [.77,-.1,1.63,.14,.7,1.51,.52,-.02,-.19],
    [1,  -.36,1.08,.24,-.82,.6,-.24,.02,.09]
  ]
];
// A compact riposte sweeps from hip to opposite shoulder. At .5 the blade
// points into the target, so a successful dodge doesn't play a generic slash.
const returnCut=[
  [0,   -.41,.86,-.1,-2.26,-.28,-.54,.145,.25],
  [.18, -.46,.81,.06,-1.67,-.42,-.81,.19,.31],
  [.32, -.4,.88,.32,-1.19,-.25,-.52,.16,.32],
  [.50, -.08,1.11,.59,0,.21,.52,.095,.28],
  [.65,  .24,1.41,.36,1.32,.53,1.06,.025,.05],
  [.81,  .26,1.37,.23,1.81,.46,.94,.02,-.03],
  [1,    .18,1.19,.25,1.35,.36,.66,.06,.04]
];
// Catch high against the guard, tuck the wrist, then extend through the
// opening. The long haft must clear the body before rising under the chin.
const riposteCut=[
  [0,  -.22,1.13,.32, .22,.96,-.06,.09,.02],
  [.24,-.38,1.09,.17,-1.15,.38,-.52,.16,.08],
  [.5, -.11,1.18,.59, 0,.02,.42,.11,.23],
  [.68, .14,1.21,.42, 1.36,.24,.95,.078,.18],
  [.87, .21,1.14,.2, 1.74,.51,.84,.055,.1],
  [1,   .18,1.19,.25,1.35,.36,.66,.06,.04]
];
const liftSpear=[
  [0,  -.33,1.04,.24,1.38,.33,-.39,.103,.126],
  // Draw the butt back under the armpit with the point on the same
  // side. A negative azimuth here sweeps the shaft through the free
  // hand and tears the supporting palm away just before the riposte.
  [.20,-.38,.912,.109,.936,.11,-.51,.159,.144],
  [.35,-.34,.926,.27,.42,.126,-.29,.184,.217],
  [.5, -.19,1.06,.54,.138,.08,.35,.13,.26],
  [.7, -.21,1.41,.33,.28,.87,.51,.015,-.03],
  [1,  -.32,1.07,.24,.05,.48,.16,.05,.06]
];
// A small forward-kinematics cache. Updating world matrices recursively for
// every IK joint also touches all the fingers and the dynamic cloth bones.
class Joint {
  constructor(bone,parent){
    this.bone=bone;
    this.parent=parent;
    this.source=Q();this.p=V();this.q=Q();
    this.bind=Q().setFromUnitVectors(offset.copy(bone.position).normalize(),up);
  }
  read(){
    const {p,q,parent,bone}=this;
    p.copy(bone.position);q.copy(bone.quaternion);
    if(parent){p.applyQuaternion(parent.q).add(parent.p);q.premultiply(parent.q)}
  }
  set(q,k=1){
    this.q.slerp(q,k);
    this.bone.quaternion.copy(this.q);
    if(this.parent)this.bone.quaternion.premultiply(inv.copy(this.parent.q).invert());
  }
  turn(yaw,pitch,roll){
    this.read();
    rot.setFromEuler(order.set(pitch,yaw,roll));
    this.set(dest.multiplyQuaternions(rot,this.q));
  }
  settle(limit,tick){
    if(!this.last)this.last=Q();
    if(this.tick===tick-1&&this.last.angleTo(this.q)>limit){
      this.set(this.last.rotateTowards(this.q,limit));
    }
    this.tick=tick;this.last.copy(this.q);
  }
}
// Solve to the reachable sphere, retaining a slight bend at full extension.
// The knee/elbow pole determines the positive branch of the law of cosines.
function solve(top,mid,end,goal,preferred,k,arm=false){
  const v=D.subVectors(goal,top.p);
  const l1=mid.bone.position.length(),l2=end.bone.position.length();
  const length=clamp(v.length(),Math.abs(l1-l2)+.005,l1+l2-.002);
  v.normalize();
  const parallel=(length*length+l1*l1-l2*l2)/(2*length);
  const transverse=Math.sqrt(Math.max(0,l1*l1-parallel*parallel));
  const side=P.copy(preferred).addScaledVector(v,-preferred.dot(v)).normalize();
  C.copy(v).multiplyScalar(parallel).addScaledVector(side,transverse);
  if(arm){
    // Both rigs flex about +X. Build the humerus and forearm from a common
    // hinge normal so a backhand never twists an elbow through a half turn.
    A.copy(C).normalize();
    B.copy(v).multiplyScalar(length).sub(C).normalize();
    normal.crossVectors(A,B).normalize();
    matrix.makeBasis(normal,A,offset.crossVectors(normal,A));
    top.set(dest.setFromRotationMatrix(matrix).multiply(mid.bind),k);
    mid.read();
    matrix.makeBasis(normal,B,offset.crossVectors(normal,B));
    mid.set(dest.setFromRotationMatrix(matrix).multiply(end.bind),k);
    end.read();
    return;
  }
  A.subVectors(mid.p,top.p).normalize();
  B.copy(C).normalize();
  rot.setFromUnitVectors(A,B);
  top.set(dest.multiplyQuaternions(rot,top.q),k);
  mid.read();end.read();
  A.subVectors(end.p,mid.p).normalize();
  B.copy(v).multiplyScalar(length).sub(C).normalize();
  rot.setFromUnitVectors(A,B);
  mid.set(dest.multiplyQuaternions(rot,mid.q),k);
  end.read();
}

export class Kinetics {
  constructor(a){
    this.actor=a;
    this.style=stanceProfiles[a.m.L.weapon]||stanceProfiles.jian;
    this.guard=guards[a.m.L.weapon]||guards.jian;
    this.force=new WeightTransfer(a.m.L.weapon);
    this.check=new CheckStep();
    this.dash=new DodgeStep();
    this.defense=new Deflection(a.m.L.weapon);
    this.hands=new HandTransfer();
    this.stagger=new Stagger();
    this.contactFrame=false;this.resume=0;
    this.goalX=0;this.goalZ=0;
    this.skill=null;this.skillFlow=null;this.ranged=false;this.pursuit=false;
    this.other=new Float32Array(6);
    this.driveFoot=1;this.bound=0;this.sweep=0;
    this.hitAge=1;this.hitDepth=0;this.hitX=0;this.hitZ=0;
    this.back=0;this.change=0;this.slide=0;this.lag=0;
    this.driveSide=0;this.underLoad=0;this.follow=0;this.stop=0;
    this.dodgeFoot=1;
    const b=a.m.b;
    this.joints={};
    for(const name of ['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head',
      'clavicle_r','upperarm_r','lowerarm_r','hand_r','clavicle_l','upperarm_l','lowerarm_l','hand_l',
      'thigh_r','calf_r','foot_r','ball_r','thigh_l','calf_l','foot_l','ball_l']){
      this.joints[name]=new Joint(b[name],this.joints[b[name].parent.name]);
    }
    this.chain=Object.values(this.joints);
    this.hip=V();
    this.lastHip=V();this.fromHip=V();
    this.feet=[{side:'l',anchor:V(),plant:false},{side:'r',anchor:V(),plant:false}];
    // Use each avatar's own ankle orientation and sole height. The two rigs
    // are retargeted to different leg and heel lengths.
    for(const j of this.chain)j.read();
    for(const foot of this.feet){
      const ankle=this.joints['foot_'+foot.side],toe=this.joints['ball_'+foot.side];
      foot.rest=ankle.q.clone();foot.height=ankle.p.y;foot.toe=toe.p.y;
      foot.from=V();foot.fromQ=Q();foot.lock='';foot.yaw=0;
      foot.previous=V();foot.orientation=Q();foot.tick=-1;
    }
    this.phase=0;this.stride=0;this.speed=0;
    this.lateral=0;this.forward=1;this.gait=0;this.stepLength=0;
    this.run=0;this.brake=0;this.turnSpeed=0;this.turnSign=0;
    this.tick=0;
    this.poles={r:V(),l:V()};
    this.wrists={r:V(),l:V()};
    this.evasion=0;this.evadeAge=1;this.cross=0;this.along=1;
    this.progress=0;this.counter=false;this.freeArm=1;
    this.pivot=0;this.pivotStep=0;this.coil=0;this.glance=0;
    this.travel=0;this.flow=0;this.flowArc=0;this.flowSide=0;this.flowAlong=0;
    this.flowLift=0;this.flowStep=null;
    this.press=0;this.impact=0;this.resist=0;
    this.breath=0;
    this.grasp=[];
    this.support=0;
    // The animation set only has a sword grip for the right hand. Mirror
    // that hand in local joint space for the second knife or polearm.
    for(const t of a.readyPose.getClip().tracks){
      if(!/^(index|middle|ring|thumb|pinky)_0[123]_r\.quaternion$/.test(t.name))continue;
      const name=t.name.split('.')[0];
      const right=Q().fromArray(t.values).normalize();
      const left=Q().set(right.x,-right.y,-right.z,right.w);
      this.grasp.push({r:b[name],l:b[name.slice(0,-1)+'l'],right,left,r0:Q(),l0:Q()});
    }
    this.dir=a.dir;this.bank=0;this.lean=0;this.ready=0;this.lastSpeed=0;
    this.chest=0;this.side=0;this.chestV=0;this.sideV=0;
    this.cut=0;this.weight=0;this.age=0;this.track=new Float32Array(9);
    this.prev=new Float32Array(9);
    this.offhand=0;this.sole=null;this.release=0;
    for(const action of [a.an.walk,a.an.run,a.an.sprint])action.paused=true;
  }
  turn(dt){
    const a=this.actor,u=a.u;
    if(dt<=0)return a.dir;
    const winding=this.cut&&this.age<=this.hit;
    const target=winding?(u.slashYaw??u.yaw):u.yaw;
    let diff=wrap(target-a.dir);
    if(Math.abs(diff)>3.02&&this.turnSign)diff=this.turnSign*Math.abs(diff);
    if(Math.abs(diff)>.24)this.turnSign=Math.sign(diff);
    else if(Math.abs(diff)<.08)this.turnSign=0;
    // A committed strike has a deadline. Free locomotion instead eases into
    // and out of a pivot, keeping the head and shoulders ahead of the hips.
    if(winding){
      this.turnSpeed=0;
      // Integrate a smooth turn between the start of the wind-up and
      // contact. Recompute the remaining arc when the opponent sidesteps.
      const old=ease(this.age/this.hit),next=ease((this.age+dt)/this.hit);
      const k=next===1?1:(next-old)/Math.max(.00001,1-old);
      const left=Math.max(0,this.hit-this.age-dt);
      const minimum=Math.max(0,Math.abs(diff)-left*31);
      return a.dir+Math.sign(diff)*Math.min(dt*31,Math.max(minimum,Math.abs(diff)*k));
    }
    const rate=u.aim?20:u.locked?15:12.5;
    const w=u.aim?37:23;
    this.turnSpeed=damp(this.turnSpeed,clamp(diff*w*.65,-rate,rate),w*1.5,dt);
    const angle=this.turnSpeed*dt;
    if(angle*diff<0)return a.dir;
    if(Math.abs(angle)>Math.abs(diff)){this.turnSpeed=0;return a.dir+diff}
    return a.dir+angle;
  }
  evade(){
    this.hands.start(this.tick,.061);
    this.evadeAge=0;
    const a=this.actor,u=a.u;
    this.dash.start(u);
    const side=(u.dashX||0)*Math.cos(a.dir)-(u.dashZ||0)*Math.sin(a.dir);
    this.dodgeFoot=Math.abs(side)>.19?Math.sign(side):this.phase<.5?-1:1;
    this.actor.hold=0;
    this.actor.bladeTime=0;
    this.storeFeet();
  }
  storeFeet(moving=false){
    this.fromHip.copy(this.lastHip);
    for(const foot of this.feet){
      const ankle=this.joints['foot_'+foot.side];
      foot.from.copy(ankle.p);foot.fromQ.copy(ankle.q);
      if(!moving){foot.plant=false;foot.lock=''}
    }
  }
  swing(e){
    const {combo}=e;
    this.force.start(e);
    const weapon=this.actor.m.L.weapon;
    // A moving cut transfers the existing support, even into a new combo.
    // Re-anchoring both ankles here made the planted boot skate each hit.
    this.storeFeet(this.travel>=.5);
    this.skill=this.skillFlow=null;this.ranged=false;
    this.counter=!!e.counter;
    this.reply=e.riposte?(guardedCuts[weapon]||(weapon==='spear'?liftSpear:riposteCut)):null;
    this.pursuit=!!e.pursuit;
    this.keys=this.reply||(this.counter?evadeCuts[weapon]||returnCut:this.pursuit?pursuitCuts[weapon]:
      forms[weapon]?.[combo])||cuts[combo];
    this.prev.set(this.track);this.enter=this.weight;
    this.cut=combo;this.age=0;this.release=0;
    this.driveSide=combo===2||combo===4?-1:1;
    // Keep the guard's lead foot for a reply. Coming out of a dodge or
    // cutting off a strafe, the inside leg is still bearing the weight.
    this.driveFoot=this.reply?this.guard.foot:this.counter?this.dodgeFoot:
      Math.abs(this.lateral)*this.travel>.51?Math.sign(this.lateral):
      this.pursuit?-this.guard.foot:this.driveSide;
    this.stepIn=Math.min(1,(this.actor.u.stepIn||0)*1.32);
    this.reach=this.actor.u.stepIn||0;
    this.previousHand=this.offhand*this.enter;
    this.duration=e.duration||[0,.36,.4,.5,.7][combo];
    this.hit=e.windup||[0,.13,.15,.2,.27][combo];
    this.hands.start(this.tick,Math.min(.079,this.hit*.48));
    this.contactFrame=false;this.resume=0;
    this.actor.bladeTime=this.duration;
    this.actor.hold=0;
    this.contact=false;
  }
  // The simulation event selects the motion. A linked action and a vault
  // use the exact displacement clock, including short dashes stopped by walls.
  cast(kind,f=null){
    const a=this.actor,weapon=a.m.L.weapon;
    const motion=(kind==='flow'?linkPoses:kind==='ult'?signature:artPoses)[weapon];
    if(!motion)return;
    this.storeFeet(this.travel>=.5);
    this.prev.set(this.track);this.enter=this.weight;
    this.previousHand=this.offhand*this.enter;
    this.skill=motion;this.skillFlow=f;
    this.ranged=weapon==='bow'||kind==='flow'&&weapon==='crossbow';
    this.drawFrom=this.lastDraw??a.draw;
    this.cut=this.age=this.release=0;
    this.hit=f?.duration??motion.hit;
    this.hands.start(this.tick,Math.min(.086,this.hit*.47));
    this.contactFrame=false;this.resume=0;
    this.duration=this.hit+motion.tail;
    this.keys=motion.keys;
    this.stepIn=this.reach=0;this.contact=this.counter=this.pursuit=false;this.reply=null;
    this.driveSide=f?.side||1;
    this.driveFoot=f?.side||this.guard.foot;
  }
  pulse(e){
    // Late waves must never take control back from a guard, dash or new cut.
    const time=this.skill?.beats?.[e.wave];
    if(time==null||this.actor.u.dead||this.actor.u.stun)return;
    this.age=time;this.contactFrame=true;
    this.force.grip.push((this.force.profile.omega+16)*(e.last?.89:.52)*(e.hits?1:.57));
    this.contact=true;
  }
  interrupt(snap=false){
    this.cut=0;this.skill=this.skillFlow=null;
    this.contactFrame=false;this.resume=0;
    if(!snap)this.hands.start(this.tick,.078);
    if(snap){this.weight=this.release=this.offhand=0;return}
    this.exitWeight=this.weight;this.release=.088;
  }
  /** Position the grip at contact before the hit-pause begins, even when a
   * long render frame caused the simulation to advance multiple ticks. */
  touch(e){
    if(!this.cut||this.contact||this.age>this.hit+.065)return;
    this.age=this.hit;this.contact=true;
    this.contactFrame=true;
    this.force.touch(e);
  }
  recoil(from,force,site){
    const a=this.actor, m=a.u;
    const angle=(site?.dir??Math.atan2(m.x-from.x,m.z-from.z))-a.dir;
    // Capture the incoming force in world space. Turning after the hit
    // must not drag the direction of recoil around with the pelvis.
    const direction=angle+a.dir;
    this.hitAge=0;
    const power=force*(m.guard?.37:1);
    this.hitDepth=Math.min(1,power/11);
    this.goalX=Math.sin(direction);this.goalZ=Math.cos(direction);
    // The boot already furthest along the impulse takes the recovery
    // step. On a side strike this is the outside leg.
    const l=this.joints.foot_l.p,r=this.joints.foot_r.p;
    const projection=(l.x-r.x)*Math.sin(angle)+(l.z-r.z)*Math.cos(angle);
    this.stagger.add(direction,site?.lift||0,power,projection>0?1:-1);
    this.force.receive(site,angle,power);
    this.chestV=clamp(this.chestV+Math.cos(angle)*power,-14,14);
    this.sideV=clamp(this.sideV-Math.sin(angle)*power,-14,14);
  }
  // The shield is struck before the guard is lowered. Absorb through the
  // elbows and legs first, then return the blade to the ready position.
  brace(parry,from,arrow=false){
    const a=this.actor;
    const angle=from?Math.atan2(from.x-a.u.x,from.z-a.u.z)-a.dir:0;
    const cross=Math.sin(angle);
    const side=Math.abs(cross)<.126?this.guard.foot:Math.sign(cross);
    const scale=arrow?.67:from?.combo>=3?1:.86;
    this.defense.add(side*(.68+.32*Math.abs(cross)),parry?1:0,scale);
    this.force.catch.push((parry?8:5.5)*(.65*cross+.35*side)*scale);
    this.resist=parry?33:22;
    this.chestV=clamp(this.chestV-(parry?4.5:2.5)*scale,-7.5,7.5);
  }
  // The attacker's edge is thrown clear of the guard. Retain the former
  // lead hand while the cut fades into the normal stagger response.
  deflected(from){
    const {u,dir}=this.actor;
    const cross=(from.x-u.x)*Math.cos(dir)-(from.z-u.z)*Math.sin(dir);
    const side=Math.abs(cross)>.22?-Math.sign(cross):-this.driveSide||-1;
    this.defense.add(side,-1,1);
    this.force.turn.push(side*6.8);
  }
  // Do not carry recoil, hand velocity or foot anchors through culling.
  sleep(){
    this.reset();this.interrupt(true);
    this.hands.clear();this.stagger.clear();this.force.reset();
    this.check.clear();this.dash.clear();this.defense.clear();
    this.chest=this.side=this.chestV=this.sideV=this.impact=this.resist=0;
    this.hitAge=this.evadeAge=1;
    this.underLoad=this.evasion=this.press=0;
    // The next solve must not rate-limit against stale off-camera wrists.
    this.tick++;
    for(const foot of this.feet){foot.plant=false;foot.lock=''}
  }
  // Post-mixer modifications must be undone before evaluating constant tracks.
  reset(){
    if(!this.saved)return;
    for(const j of this.chain)j.bone.quaternion.copy(j.source);
    this.joints.pelvis.bone.position.copy(this.hip);
    if(this.curled){
      for(const g of this.grasp){g.r.quaternion.copy(g.r0);g.l.quaternion.copy(g.l0)}
      this.curled=false;
    }
    this.saved=false;
  }
  /** One shared normalised phase. Retimed contact offsets measured on the
   * avatar rig keep the same foot down through walk, jog and sprint blends. */
  prepare(dt,actionTime){
    const a=this.actor,{u,an}=a;
    this.dt=dt;this.tick++;
    this.force.step(dt);
    this.defense.advance(dt);
    this.stagger.advance(dt,a.dir,u.air&&u.stun&&!u.hook&&!u.diving);
    this.reset();this.sole=null;
    // A linked action drives its own short arc. In particular a vault is
    // still steer-locked on the ground in game logic. Don't emit running
    // contacts at 15 m/s while the feet are actually tucked in mid-air.
    const grounded=!u.air&&!u.stun&&!u.dash&&!u.dead&&!u.hook&&!u.flow;
    // Use commanded ground velocity limited by measured speed. A sword lunge
    // and the tail of a dash shouldn't cause a pair of phantom running steps.
    const vx=u.runX??u.vx??0,vz=u.runZ??u.vz??0;
    const actual=Math.hypot(vx,vz);
    const speed=grounded?Math.min(10,actual,Math.hypot(u.vx||0,u.vz||0)+.35):0;
    this.check.advance(this,dt,grounded,vx,vz,speed);
    this.speed=damp(this.speed,speed,grounded?27:32,dt);
    const moving=this.speed>.27&&grounded;
    const twist=wrap(a.dir-this.dir)/Math.max(dt,.004);this.dir=a.dir;
    this.sweep=damp(this.sweep,clamp(twist*.086,-1,1),20,dt);
    const looking=wrap(u.yaw-a.dir);
    this.glance=damp(this.glance,clamp(.52*looking+.024*twist,-.48,.48),18,dt);
    if(a.m.look)a.m.look.y=this.glance*(1-a.draw);
    this.coil=damp(this.coil,clamp(.22*looking+.014*twist,-.23,.23),24,dt);
    // Rotate the supporting foot last on a standing turn. Keep the angular
    // clock running through the stop until the raised foot is down again.
    const pivot=grounded&&(u.guard||!this.cut&&!this.skill)&&this.speed<1.38?ease((Math.abs(twist)-.45)/3):0;
    this.pivot=damp(this.pivot,pivot,pivot>this.pivot?28:14,dt);
    if(this.pivot>.01)this.pivotStep=(this.pivotStep+dt*(1.8+clamp(Math.abs(twist)*.15,0,1.97)))%1;
    this.breath=(this.breath+dt*(u.combat?3.93:2.56))%tau;
    const fall=Math.exp(-22*dt),spring=this.resist+22*this.impact;
    this.impact=(this.impact+spring*dt)*fall;
    this.resist=(this.resist-22*spring*dt)*fall;
    // Carry the blocking shoulder into a counter until the wrist has
    // started forward. Otherwise lowering the shield and releasing the
    // pelvis coincide, lifting the head twice in the first frame.
    const brace=Math.max(this.impact,a.block,this.defense.redirect,this.defense.press);
    this.press=Math.max(Math.min(brace,this.press+dt*22),
      this.press*Math.exp(-dt*(this.reply&&this.cut?6:22)));
    const skill=u.flow;
    if(this.skill&&(u.stun||u.dead||this.skillFlow&&skill!==this.skillFlow&&!this.skillFlow.done||
        this.skill.beats&&!u.casting&&(u.guard||u.aim)))
      this.interrupt();
    if(skill){
      if(skill!==this.flowStep&&!skill.opening&&!u.stun&&!u.dead)this.cast('flow',skill);
      const t=clamp(skill.time/skill.duration,0,1);
      this.flowStep=skill;
      this.flowArc=t;
      this.flowSide=skill.side;
      this.flowLift=clamp(skill.lift||0,0,1);
      this.flowAlong=actual>.1?(vx*Math.sin(a.dir)+vz*Math.cos(a.dir))/actual:0;
      this.flow=ease(t/.24)*(1-ease((t-.69)/.31));
    }else if(u.shadowStep&&u.dash&&this.skill){
      this.flowArc=clamp(1-u.dash/.22,0,1);
      this.flowSide=-1;this.flowAlong=1;this.flowLift=0;
      this.flow=ease(this.flowArc/.23)*(1-ease((this.flowArc-.73)/.27));
    }else{
      if(this.flowStep?.done)a.landing=Math.max(a.landing||0,.105+.06*this.flowLift);
      this.flowStep=null;
      this.flow*=Math.exp(-29*dt);
    }
    if(actual>.16&&moving){
      const c=Math.cos(a.dir),s=Math.sin(a.dir);
      const cross=(vx*c-vz*s)/actual,along=(vx*s+vz*c)/actual;
      // Starting a side step, drive off the inside foot first. The outer
      // boot opens the stance instead of crossing in front of the shin.
      if(this.gait<.035){
        this.lateral=cross;this.forward=along;
        if(Math.abs(cross)>.58)this.phase=cross>0?.5:0;
      }
      // A rapid reversal needs a braking step before pushing off again.
      const opposing=clamp(-(cross*this.lateral+along*this.forward),0,1);
      this.change=damp(this.change,Math.max(this.change,this.gait*opposing),37,dt);
      this.lateral=damp(this.lateral,cross,24+opposing*12,dt);
      this.forward=damp(this.forward,along,24+opposing*12,dt);
    }
    this.change*=Math.exp(-9*dt);
    this.back=ease((-this.forward-.035)/.82);
    this.slide=ease((Math.abs(this.lateral)-.09)/.86);
    this.lag=damp(this.lag,clamp(twist*.016,-.21,.21),10,dt);
    this.hitAge+=dt;
    // Legs absorb a blow later than the sternum, then settle to guard.
    if(this.hitAge<.55||this.underLoad>.0001){
      const sn=Math.sin(a.dir),cs=Math.cos(a.dir);
      this.hitX=damp(this.hitX,this.goalX*cs-this.goalZ*sn,42,dt);
      this.hitZ=damp(this.hitZ,this.goalZ*cs+this.goalX*sn,42,dt);
      const load=this.hitDepth*ease(this.hitAge/.062)*(1-ease((this.hitAge-.095)/.259));
      this.underLoad=damp(this.underLoad,load,33,dt);
    }else this.underLoad=0;
    const travel=ease(this.speed/2.5);
    const accel=(speed-this.lastSpeed)/Math.max(dt,.004);
    this.lastSpeed=speed;
    this.brake=damp(this.brake,grounded?clamp(-accel*.014,0,1):0,16,dt);
    this.gait=damp(this.gait,moving?1:0,grounded?15:24,dt);
    this.travel=this.gait*ease((this.speed-.39)/1.58);
    this.stride=damp(this.stride,this.lateral*.48*travel-clamp(twist*.029,-.29,.29),18,dt);
    this.bank=damp(this.bank,-clamp(twist*.019,-.19,.19)*travel-.10*this.lateral*travel,14,dt);
    this.lean=damp(this.lean,clamp(accel*.0028,-.17,.17)*this.forward,16,dt);
    this.run=ease((this.speed-2.2)/5.6);
    const sprint=clamp((this.speed-7.4)/2,0,1);
    // Vary contact duration with pace. Both backwards and lateral steps use
    // forward time, so reversing keeps the same foot on the ground.
    const short=(1-ease((this.speed-4.65)/3.4))*Math.max(this.slide,this.back);
    const cycle=clamp((.78+this.speed*.51)*this.style.pace*
      (1-.089*this.back-.052*this.slide-.105*short),1.18,4.8);
    const old=this.phase;
    if(moving)this.phase=(this.phase+dt*speed/cycle)%1;
    this.stepLength=cycle/a.m.body.scale.x;
    const stance=.45-.255*ease((this.speed-1.25)/4.8)-.035*sprint+.044*short;
    // A full forward stance at strafing speed would pull the planted boot
    // through the opposite calf. Shorten contact, not the horizontal sweep.
    this.stance=Math.min(stance,.516/(this.stepLength*Math.abs(this.lateral)+.001));
    an.walk.time=this.phase*an.walk.getClip().duration;
    an.run.time=((this.phase+.045)%1)*an.run.getClip().duration;
    an.sprint.time=((this.phase+.034)%1)*an.sprint.getClip().duration;
    if(speed>1.1&&Math.floor(old*2)!==Math.floor(this.phase*2)){
      this.sole=this.feet[this.phase<.5?0:1];
    }
    this.freeArm=damp(this.freeArm,u.stun||an.over.length?0:1,25,dt);
    this.dash.advance(u,dt);
    this.evadeAge=this.dash.time;
    this.evasion=this.dash.amount;
    if(this.evasion){
      const angle=this.dash.angle-a.dir;
      this.cross=Math.sin(angle);this.along=Math.cos(angle);
      if(!u.air&&!u.stun&&this.dash.touch)this.sole=this.feet[this.dodgeFoot===1?0:1];
      else if(this.evadeAge<this.dash.end+.068)this.sole=null;
    }
    if(this.cut||this.skill){
      // A hit pause freezes a swinging blade, not a spell's active road.
      const f=this.skillFlow;
      if(f&&f===skill)this.age=f.time;
      else if(f?.done&&this.age<this.hit)this.age=this.hit;
      else if(this.contactFrame){
        // A 26 ms hit pause fits inside a 30 Hz render frame. Always show
        // the actual contact once, then pay back the small overrun smoothly.
        this.contactFrame=false;
        this.resume=this.skill?0:actionTime;
      }else{
        const extra=Math.min(this.resume,actionTime*.33);
        this.age+=this.skill?dt:actionTime+extra;
        this.resume-=extra;
      }
      const {age,hit,duration}=this;
      const phase=clamp(age<hit?.5*age/hit:.5+.5*(age-hit)/(duration-hit),0,1);
      this.progress=phase;
      // Pause near the loaded pose and accelerate through the centre line.
      // The displacement vanishes at .5, preserving the contact frame.
      const timing=this.skill?(this.skill.beats?0:.011):this.style.timing*(this.cut>2?1.23:.96);
      // Let the loaded weapon hang briefly, accelerate over the last
      // third, then take a longer path through the outside of the arc.
      // The .5 knot stays at exactly the simulation's contact timestamp.
      const delay=this.skill?0:this.force.mode*.013*Math.sin(phase*tau)**2;
      const sampleAt=phase-timing*Math.sin(tau*phase)-delay;
      strikeTrack(this.keys,sampleAt,this.track,hit,duration);
      if(this.skill?.other)strikeTrack(this.skill.other,sampleAt,this.other,hit,duration);
      const since=Math.max(0,age-hit);
      this.follow=Math.sin(pi*clamp(since/(.157+.051*this.style.lag),0,1));
      this.stop=(this.cut||this.skill?.beats)&&this.contact?this.force.grip.p:0;
      const rise=ease(age/Math.min(.085,hit*.64));
      const offhand=a.m.L.weapon==='daggers'&&this.cut===2?1:0;
      this.offhand=this.previousHand+(offhand-this.previousHand)*ease(age/(hit*.72));
      if(this.enter>.05)for(let i=1;i<=8;i++)this.track[i]+=(this.prev[i]-this.track[i])*this.enter*(1-rise);
      const tail=this.skill?.tail;
      const fade=tail?ease((age-duration+Math.min(.142,tail*.67))/Math.min(.142,tail*.67)):
        ease((age-duration+.07)/.20);
      this.weight=(this.enter+(1-this.enter)*rise)*(1-fade);
      if(this.skill&&this.ranged){
        if(age<.107)a.draw=this.drawFrom+(1-this.drawFrom)*ease(age/.107);
        if(age>=hit&&!this.contact){
          this.contact=true;
          this.force.shot(a.m.L.weapon);
          if(!f)a.reload=.32;
        }
      }
      if(fade===1)this.interrupt(true);
    }else{
      this.follow=this.stop=0;
      if(this.release){
        this.release=Math.max(0,this.release-dt);
        this.weight=this.exitWeight*ease(this.release/.088);
      }
    }
    // A long gap closer can cover over two metres in 170 ms. Release
    // the rear toe and let the lead boot land just as travel finishes,
    // instead of trying to pin either foot through the entire distance.
    const p=this.progress;
    this.force.chain(p,this.weight,this.driveSide,this.skill);
    this.hands.advance(dt);
    if((this.cut||this.skill)&&this.age>=this.hit)this.hands.span=this.hands.weight=0;
    this.bound=this.cut?ease((this.reach-.21)/.75)*ease(p/.22)*(1-ease((p-.377)/.209)):0;
    if(this.bound>.12)this.sole=null;
    this.ready=damp(this.ready,!u.dead&&!u.air&&!u.aim&&!u.guard&&!u.stun&&!u.dash&&
      !an.over.length?1-ease((this.speed-.12)/2.7):0,18,dt);
    a.readyPose.setEffectiveWeight(1.25*this.ready);
    // Exactly integrate a critically damped angular impulse, independent of fps.
    const w=18, f=Math.exp(-w*dt);
    const n=this.chestV+w*this.chest,s=this.sideV+w*this.side;
    this.chest=(this.chest+n*dt)*f;this.chestV=(this.chestV-w*n*dt)*f;
    this.side=(this.side+s*dt)*f;this.sideV=(this.sideV-w*s*dt)*f;
    // Continue the blend into air and dodge instead of switching to the
    // walk clip on the first ungrounded frame with full locomotion weight.
    return this.speed;
  }
  pose(d){
    const a=this.actor,{u,an}=a,j=this.joints;
    this.lastDraw=a.draw;
    a.closeWeapon=d<(a.closeWeapon?19:17);
    if(u.dead)return;
    this.saved=true;
    for(const o of this.chain)o.source.copy(o.bone.quaternion);
    const p=j.pelvis.bone.position;
    this.hip.copy(p);
    const strength=this.weight,track=this.track,style=this.style;
    const move=an.mv*(1-a.jump);
    const compression=Math.sin(clamp(a.landing/.18,0,1)*pi);
    const step=this.gait*(1-a.jump)*(u.hook||u.stun||a.spin||u.diving?0:1);
    const rhythm=tau*(this.phase-this.stance*.5);
    const load=Math.sin(rhythm),reach=Math.cos(rhythm);
    const attack=this.progress;
    const transfer=Math.sin(attack*pi)*strength;
    const sinking=1-ease(Math.abs(attack-.27)/.34);
    // The hips continue to power a running slash. Keep the upper-body
    // strike clock independent of the locomotion clock and its hit stop.
    const movingCut=this.travel*strength;
    const stride=this.stride*(1-strength*.54+movingCut*.27);
    const drive=step*(1-strength*.84+movingCut*.58);
    const dodge=this.evasion*(1-strength);
    const push=this.dash.push;
    const landing=this.dash.load*(1-strength);
    const dodgeLoad=dodge*(.074+.109*push+style.drop)+(.108+style.load*.32)*landing;
    const guard=this.press*(1-strength)*(1-dodge);
    const impulse=this.force,drawKick=impulse.rear.p,catchArm=impulse.catch.p;
    const hurt=this.stagger;
    const giveWay=(1-strength*.86)*(1-dodge)*(1-guard*.75);
    const fold=hurt.fold*giveWay;
    const yieldUp=impulse.rise.p*(1-dodge);
    const recoil=this.underLoad*(1-dodge);
    const give=strength*this.stop;
    const momentum=strength*this.follow*style.coast;
    const turnIn=this.lag*(1-strength)*(1-dodge);
    const check=this.check,deflect=this.defense;
    const room=(1-dodge)*(1-strength*.72)*(1-this.flow)*(1-this.underLoad);
    const brake=Math.min(1,.44*this.brake+.21*this.change+check.load)*room;
    const overshoot=(check.load-.53*check.rebound)*room;
    const rear=guard*deflect.load,open=guard*deflect.sweep;
    const flow=this.flow*(1-dodge);
    const bankIn=flow*this.flowSide;
    const gather=drive*this.slide*(.8+.2*this.style.pace);
    const shift=this.lateral*gather;
    const rebound=Math.sin(2*rhythm);
    const stroke=transfer*(this.pursuit?.073:this.counter?.059:style.travel*.096);
    const cutLean=movingCut*(this.lateral*.14+this.sweep*.063);
    const crouch=strength*(track[7]+style.load*sinking)*(1-.32*flow)+compression*.125+brake*.084+dodgeLoad+
      guard*(.08+style.drop+.024*this.impact)+rear*(.068+.45*style.load)+.035*this.pivot+recoil*.103+give*.04-
      this.bound*(.072+.041*style.lift)+
      drive*(.047*this.back+.043*this.slide+style.drop)+gather*(.034*(1+rebound)+
        .027*movingCut*style.lag)+
      flow*(.074-.042*this.flowLift)+impulse.load*.024+impulse.coast*.022-yieldUp*.55+
      fold*.07;
    // In rig coordinates pelvis +Z is up, -Y is forward. Load alternating
    // hips over a planted leg, then transfer weight towards the strike.
    const height=.867-.047*this.run-(a.m.L.sex==='f'?.026:0);
    const bounce=((.011+.04*this.run)*Math.cos(2*rhythm)+.009*this.run*Math.sin(2*rhythm))*
      (1-.32*this.back-.29*this.slide)*style.lift;
    const support=step*(1-dodge)*(1-strength+movingCut*.81);
    p.z+=support*(height-bounce-p.z)*.88+.011*(1-step)*(1-a.jump)-crouch;
    p.x+=reach*drive*(.025+.019*this.slide)+this.cross*dodge*(push-.3)*.119+
      strength*this.driveFoot*.053*(2*ease((attack-.2)/.38)-1)+recoil*this.hitX*.061+
      this.driveFoot*.044*this.bound+cutLean*.17-guard*.044*this.guard.foot+
      this.pivot*.047*Math.cos(tau*this.pivotStep)+shift*(.037*rebound+.028)-
      this.lateral*brake*.016+bankIn*(.115-.17*this.flowArc)+
      check.x*.081*overshoot+.079*landing*this.dodgeFoot-
      .067*guard*deflect.side+.045*open+
      this.driveFoot*(.022*impulse.drive-.023*impulse.load)+.061*catchArm;
    p.y-=.025*transfer+stroke+.041*drive*this.forward+.084*this.along*dodge*(push-.24)-
      .081*rear+.061*deflect.redirect*guard+.089*check.z*overshoot+.064*landing*this.along+
      strength*(.023*this.follow-.038*sinking)-give*.034+recoil*this.hitZ*.068+
      flow*this.flowAlong*.067-drive*this.back*.049+
      impulse.profile.drive*(.81*impulse.drive-.63*impulse.load)-.047*drawKick;
    // Changing lead boots at the end of a combo can reverse the entire
    // side offset in one frame. Carry across only the pose displacement;
    // the underlying run/strafe clip must continue to advance normally.
    if((this.cut||this.skill)&&(this.enter>.01||this.reply||this.counter)){
      const transfer=1-ease(this.age/Math.min(this.hit*.67,.074));
      p.lerp(D.addVectors(this.hip,this.fromHip),transfer);
    }
    this.lastHip.subVectors(p,this.hip);
    const swing=strength*track[6]+cutLean*(ease((attack-.5)/.26)-sinking);
    const twist=drive*(.065+.04*this.run)*reach;
    const tilt=this.lean+this.chest+compression*.2+strength*track[8]+momentum*.071-give*.066+
      impulse.drive*.048-impulse.load*.043-.155*drawKick-.63*yieldUp+
      drive*(.094*this.forward*this.run+.025+.078*this.back+style.drop)+dodge*(.27+this.along*(.39*push-.14))+.21*landing+
      .126*guard+.022*this.ready*Math.sin(this.breath)+flow*(.086+.159*this.flowAlong)+
      .119*check.z*overshoot+.079*rear-.073*guard*deflect.redirect+
      this.back*drive*(.06-.05*rebound)+.247*fold-.087*hurt.lift*giveWay;
    const bank=this.bank+this.side-this.cross*dodge*(style.roll*push-.065)-load*.035*drive+
      .084*this.cross*landing+recoil*this.hitX*.085-
      bankIn*(.36-.38*this.flowArc)-.062*shift*rebound-cutLean*(.92*transfer-.3)+
      .115*guard*deflect.side-.087*open-.137*hurt.roll*giveWay-.156*overshoot*check.x;
    j.root.read();
    const hips=stride+swing*.3-twist+dodge*this.cross*.34-this.coil*.56+this.guard.turn*guard-turnIn*.52+
      recoil*this.hitX*.11+this.driveSide*(momentum*.12-give*.05)+impulse.twist+
      bankIn*(.42-.29*this.flowArc)+shift*.09*reach+
      .162*check.x*overshoot+.137*open-.093*guard*deflect.side;
    j.pelvis.turn(hips,0,.038*reach*drive+.058*shift*rebound+.106*bankIn);
    const unwind=swing-hips+twist*.53-this.cross*.37*dodge+this.coil*(1-strength)+
      this.guard.turn*guard+.29*open-.102*guard*deflect.side+
      this.driveSide*(momentum*.076-give*.13)+recoil*this.hitX*.25+
      .31*impulse.twist+impulse.turn.p+catchArm+.106*drawKick;
    j.spine_01.turn(unwind*.42,tilt*.57,bank*.48);
    j.spine_02.turn(unwind*.34,tilt*.30-a.pitch*a.draw*.86,bank*.31);
    j.spine_03.turn(unwind*.24,tilt*.13,bank*.21);
    // The head lags the first shoulder impulse, then overtakes the torso
    // as the knees accept the load. Keep the sight line on an active cut.
    j.neck_01.turn(-swing*.4+this.cross*dodge*.23-.32*impulse.turn.p-.139*open,
      -tilt*.23+.22*yieldUp-.147*hurt.z*giveWay+.079*fold,-bank*.21+.095*hurt.x*giveWay);
    j.Head.turn(-swing*.33-.26*catchArm-.128*hurt.x*giveWay-.107*open,
      -tilt*.18+.07*drawKick-.098*hurt.z*giveWay-.129*hurt.lift*giveWay,-bank*.18+.058*hurt.x*giveWay);
    if(strength>.001||dodge>.001||d<17&&(move>.001||this.ready>.001||guard>.001||a.draw>.001||hurt.active))
      this.arms(this.ranged?0:strength,move,dodge,push,guard);
    if(d<12&&!u.hook&&!u.glide){
      const left=a.m.L.weapon==='daggers'?1:a.m.L.weapon==='spear'?this.support:0;
      for(const g of this.grasp){
        g.r0.copy(g.r.quaternion);g.l0.copy(g.l.quaternion);
        g.r.quaternion.slerp(g.right,1-a.draw);
        g.l.quaternion.slerp(g.left,Math.max(a.draw,left));
      }
      this.curled=true;
    }
    // Tuck a knee into the last strike while the trailing leg extends behind.
    if(hurt.air>.001&&u.air){
      // On a rising strike the weight leaves the back boot first. Let
      // both legs extend on the way down, ready for the landing pose.
      const k=hurt.air*(.6+.4*ease(((u.vy||0)+3)/9))*(1-strength);
      const left=hurt.foot===1;
      j.thigh_l.turn(0,-(left?.79:.34)*k,0);
      j.calf_l.turn(0,(left?1.12:.65)*k,0);
      j.thigh_r.turn(0,-(left?.34:.79)*k,0);
      j.calf_r.turn(0,(left?.65:1.12)*k,0);
    }else if(this.cut===4&&u.air){
      const lift=ease((this.age-this.hit)/.125)*strength;
      j.thigh_l.turn(0,-.88*lift,0);
      j.calf_l.turn(0,1.26*lift,0);
      j.thigh_r.turn(0,.14*lift,0);
      j.calf_r.turn(0,.15*lift,0);
    }
    if(d<20&&!a.spin){
      const airborne=u.hook||u.diving||u.air&&dodge<=.04&&flow<=.015;
      for(const foot of this.feet)this.foot(foot,step,dodge,push,flow,airborne);
    }else for(const foot of this.feet){foot.plant=false;foot.lock=''}
  }
  foot(foot,step,dodge,push,flow,airborne){
    const a=this.actor,{u,m,dir}=a,j=this.joints,side=foot.side;
    const thigh=j['thigh_'+side],calf=j['calf_'+side],ankle=j['foot_'+side],toe=j['ball_'+side];
    thigh.read();calf.read();ankle.read();toe.read();
    const sign=side==='l'?1:-1;
    if(airborne){
      // Continue sampling the actual ankles in flight. Dropping the IK
      // history here made a tucked knee jump straight to the stance pose
      // on the first frame after an uppercut, grapple or plunge.
      foot.plant=false;foot.lock='';
      target.copy(ankle.p);plantQ.copy(ankle.q);
      this.placeFoot(foot,thigh,calf,ankle,toe,sign,0,dodge,flow);
      return;
    }
    const gait=(this.phase+(sign===1?0:.5))%1;
    const phase=clamp((gait-this.stance)/(1-this.stance),0,1);
    const lift=Math.sin(pi*phase);
    const swing=lift*lift;
    const half=Math.min(.41,this.stepLength*this.stance*.5);
    // Product of speed and contact duration gives a no-slip stance. A
    // curved return path then lifts the heel before bringing the knee up.
    // Match the stance's velocity at take-off and touchdown. The short
    // toe push and heel recovery remove the stop at both ends of the arc.
    const reach=phase*(1-phase);
    const toePush=(2*phase-1)*reach*(1-this.stance)*this.stepLength/(1+34*reach);
    const x=phase>0?half*(2*ease(phase)-1)+toePush:half*(1-2*gait/this.stance);
    const trail=this.run*Math.sin(tau*phase)*lift*(1-.59*this.back-.57*this.slide);
    const sideways=Math.abs(this.lateral);
    const lateral=this.lateral*x;
    const torso=this.weight;
    const contact=(1-ease((gait-this.stance+.026)/.064))*ease(gait/.042);
    const sole=Math.min(ankle.p.y-foot.height,toe.p.y-foot.toe);
    const strideWeight=step*(1-dodge);
    target.copy(ankle.p);
    target.y-=clamp(sole,-.3,.19)*(1-ease(sole/.066)*strideWeight);
    const width=this.style.width+.208*sideways+.046*this.back+.045*this.brake;
    const flex=.56*trail+.19*swing-this.back*(.21*swing+.18*Math.sin(tau*phase));
    let yaw=sign*(.09+.21*sideways+.09*this.back)+.36*this.lateral;
    let pitch=flex;
    const sx=m.body.scale.x,c=Math.cos(dir),s=Math.sin(dir);
    const leadSide=sign*this.lateral;
    const toeOut=this.slide*(.5+.5*leadSide);
    const trailing=this.slide-toeOut;
    stepGoal.set(sign*width+clamp(lateral,-.26,.26)+sign*(.031+.042*this.back)*swing,0,
      -.042+this.forward*(x-.33*trail)+sign*.099*sideways+this.slide*swing*sign*.088);
    let rise=(swing*(.105+.205*this.run)+Math.max(0,trail*.135))*
      (1-.32*this.back-.32*toeOut-.56*trailing)*this.style.lift;
    pitch+=swing*(.224*trailing-.148*toeOut);
    yaw+=sign*(.153*toeOut-.083*trailing)*swing;
    // Shift weight to the rear leg on guard. Mid-stride, shorten and widen
    // the step instead of dragging both feet back to a fixed pose.
    const brace=this.press*(1-dodge)*(1-torso);
    const pivot=this.pivot*(1-dodge)*(1-torso);
    let pivotHold=0,guardHold=0,checkHold=0;
    if(brace+pivot>.001){
      const q=(this.pivotStep+(sign===1?0:.5))%1;
      // Only one foot may leave the ground during a standing turn.
      const lift=Math.sin(clamp((q-.075)/.425,0,1)*pi)**2;
      pivotHold=pivot*(1-ease(lift*4))*(1-step);
      stepGoal.x+=((.16+.103*brace)*sign-stepGoal.x)*Math.max(pivot,brace)*(1-.78*step);
      const front=sign*this.guard.foot;
      stepGoal.z+=(-.064+this.guard.depth*front*brace-stepGoal.z)*Math.max(pivot,brace)*(1-.84*step);
      stepGoal.z+=.12*pivot*sign*this.coil*(2*q-1);
      yaw+=brace*sign*(front===1?.12:.53)+(.53*this.coil+this.lag*lift)*pivot;
      rise=rise*(1-.58*brace)+lift*pivot*.091;
      pitch+=.194*lift*pivot;
      // The rear boot accepts a blocked blow, while a parry pivots the
      // front heel out to free the weapon. Only adjust the airborne boot
      // when the fighter is already circling.
      const d=this.defense;
      const set=brace*(1-pivot)*(1-step*(1-swing));
      const rear=front===-1;
      const transfer=set*(rear?d.load:d.redirect);
      yaw+=transfer*(rear?sign*.154:d.sweep*.295);
      pitch+=set*(rear?.193*d.redirect:.149*d.load);
      rise+=set*(rear?.035*d.redirect:.022*d.load);
      guardHold=brace*ease((brace-.905)/.092)*(1-step)*(1-pivot);
    }
    // Reach an outside boot in the original direction of travel. Only
    // after it takes the load can the trailing leg recover underneath.
    const check=this.check;
    const brake=check.weight*(1-brace)*(1-torso)*(1-flow)*(1-dodge)*(1-pivot);
    const followStep=sign===check.side?check.gather*(1-brace)*(1-torso)*(1-dodge)*(1-flow)*
      (1-pivot)*(1-this.underLoad)*check.energy:0;
    if(brake>.001){
      const outside=sign===check.side;
      const gather=check.swing;
      const span=outside?.246-.151*check.push:-.21+.176*gather;
      const lateral=clamp(check.x*span,-.17,.17);
      const lift=outside?.024*(1-ease(check.age/.067)):.102*gather;
      stepGoal.x+=(sign*(.173+.038*Math.abs(check.x))+lateral-stepGoal.x)*brake;
      stepGoal.z+=(check.z*span+.081*sign*Math.abs(check.x)-stepGoal.z)*brake;
      rise+=(lift-rise)*brake;
      yaw+=(sign*(outside?.41:.23)+.16*check.x-yaw)*brake;
      pitch+=((outside?-.074:.18*gather)-pitch)*brake;
      checkHold=outside?check.hold*ease(brake*1.69):0;
    }
    // During a cut the leading foot takes a short step just before contact.
    // The other foot braces instead of tracing the walk cycle underneath.
    const attack=torso*(1-this.travel)*(1-flow);
    let cutHold=0;
    if(attack>.001){
      const t=this.progress;
      const lead=sign===this.driveFoot;
      const plant=ease((t-.06)/.39);
      const swingLift=Math.sin(pi*plant);
      const reach=this.reply?.395:this.counter?.44:this.style.travel+
        (this.cut>=3?.058:this.pursuit?.074:0);
      const release=ease((t-.57)/.35);
      const pushOff=this.stepIn*(1-ease((t-.4)/.13));
      cutHold=attack*(lead?ease((t-.38)/.092):1-ease((t-.09)/.19))*(1-release);
      stepGoal.x+=(sign*(.197+.065*plant)-stepGoal.x)*attack;
      stepGoal.z+=((lead?-.038+reach*plant-.061*release:-.25-.074*plant-.067*pushOff+.113*release)-stepGoal.z)*attack;
      yaw+=((lead?.075:.51)*sign-yaw)*attack;
      pitch+=((lead?-.095*swingLift:.14*plant+.22*pushOff)-pitch)*attack;
      rise+=((lead?.13*swingLift:.064*Math.sin(pi*release)+.047*pushOff*plant)-rise)*attack;
    }
    // While moving, redirect only the airborne foot. On the inside of
    // a turn the toe opens early. Backstepping cuts take a shorter step
    // and recover the trailing heel rather than crossing both shins.
    const cutting=torso*this.travel*(1-flow);
    const free=swing*cutting;
    if(free>.001){
      const lead=sign===this.driveFoot;
      const drive=Math.sin(pi*this.progress);
      const open=this.sweep*(.24+.17*this.style.roll);
      stepGoal.x+=free*(sign*(.042+.028*this.slide)+.052*open);
      stepGoal.z+=free*((lead?.34:-.24)*this.style.travel*drive-.062*this.back);
      yaw+=free*(open+sign*(lead?.06:.215));
      pitch+=free*(lead?-.14:.23)*drive;
      rise+=free*(lead?.061:.036)*this.style.lift*drive;
    }
    if(this.bound>.001){
      const lead=sign===this.driveFoot;
      const bound=this.bound,progress=ease((this.progress-.061)/.405);
      stepGoal.x+=bound*(sign*(.173+.074*this.slide)-stepGoal.x);
      stepGoal.z+=bound*((lead?-.079+.504*progress:-.38+.158*progress)-stepGoal.z);
      rise+=bound*((lead?.182*(1-progress):.133*progress)+.035-rise);
      pitch+=bound*((lead?-.214:.351)-pitch);
      cutHold*=1-bound;
    }
    if(dodge>.001){
      const lead=sign===this.dodgeFoot;
      const dash=this.dash;
      const separation=lead?.339-.499*push:-.391+.188*push+.328*dash.recover;
      const lunge=lead?dash.lead:dash.trail;
      const sideGoal=sign*(.19+.085*Math.abs(this.cross))+
        clamp(separation*this.cross,-.167,.167);
      const forwardGoal=separation*this.along+(lead?.089:-.091);
      stepGoal.x+=(sideGoal-stepGoal.x)*dodge;
      stepGoal.z+=(forwardGoal-stepGoal.z)*dodge;
      rise+=((lead?.17+.11*this.style.roll:.147+.061*this.style.lift)*lunge-rise)*dodge;
      yaw+=(sign*(lead?.24:.37)+this.cross*(lead?.49:.28)-yaw)*dodge;
      pitch+=((lead?-.212:.41)*lunge-pitch)*dodge;
    }
    // Skill follow-through uses the same direction as the displacement.
    // A vault tucks the trailing knee; on the ground it skims the surface.
    if(flow>.001){
      const t=this.flowArc;
      const lead=sign===this.flowSide;
      const span=Math.sin(pi*t);
      const reach=lead?-.08+.54*t:-.39+.49*t;
      const tuck=lead?.116+.074*this.flowLift:.053+.267*this.flowLift;
      stepGoal.x+=(sign*(.16+this.style.width*.37+(lead?.142:.051)*span)-stepGoal.x)*flow;
      stepGoal.z+=((lead?.157:-.123)+this.flowAlong*reach-stepGoal.z)*flow;
      rise+=(span*tuck*(.63+this.style.roll)-rise)*flow;
      pitch+=((lead?-.23:.52)*span-pitch)*flow;
      yaw+=(sign*(lead?.448:.14)-yaw)*flow;
    }
    const recoil=this.underLoad*(1-torso)*(1-dodge)*(1-flow);
    let recoverHold=0;
    if(recoil>.001){
      const catchStep=sign===this.stagger.foot;
      const transfer=ease((this.hitAge-.037)/.144);
      const take=catchStep?.27+.73*transfer:-.37;
      const plant=catchStep?transfer:1-transfer;
      recoverHold=recoil*plant*plant*(1-this.travel);
      stepGoal.x+=(sign*.237+.136*this.hitX*take-stepGoal.x)*recoil;
      stepGoal.z+=(.316*this.hitZ*take-stepGoal.z)*recoil;
      const lift=catchStep?this.stagger.step:0;
      rise+=(.133*lift-rise)*recoil;
      pitch+=((catchStep?-.195*lift:.12*transfer)-pitch)*recoil;
      yaw+=(sign*.23+.22*this.hitX-yaw)*recoil;
    }
    const weight=Math.max(strideWeight,attack,dodge,pivot,brace,recoil,flow,brake,checkHold);
    if(weight>.0005){
      // World-space constraints use distinct support windows. A foot changing
      // roles never inherits a mark from an earlier attack or a pivot.
      const gaitHold=strideWeight>.64&&attack<.16&&dodge<.1&&flow<.08&&this.bound<.08?contact:0;
      const dodgeHold=sign===this.dodgeFoot?dodge*this.dash.settle:0;
      let mode='',hold=0;
      if(cutHold>.02){mode='cut';hold=cutHold}
      else if(dodgeHold>.02){mode='dash';hold=dodgeHold}
      else if(recoverHold>.02){mode='yield';hold=recoverHold}
      else if(pivotHold>.02){mode='pivot';hold=pivotHold}
      else if(checkHold>.02&&!(foot.lock==='walk'&&gaitHold>.8&&checkHold<.9)){
        mode='stop';hold=checkHold;
      }
      else if(gaitHold>.01){mode='walk';hold=gaitHold}
      else if(guardHold>.02){mode='guard';hold=guardHold}
      if(mode){
        if(!foot.plant||foot.lock!==mode){
          // A stop can inherit a walk contact if that boot was already
          // carrying weight. Planting the newly computed goal causes a skid.
          if(!(mode==='stop'&&foot.lock==='walk'&&foot.plant))
            foot.anchor.set(u.x+sx*(stepGoal.x*c+stepGoal.z*s),0,u.z+sx*(stepGoal.z*c-stepGoal.x*s));
          foot.plant=true;foot.lock=mode;foot.yaw=yaw+dir;
        }
        const dx=(foot.anchor.x-u.x)/sx,dz=(foot.anchor.z-u.z)/sx;
        const bound=mode==='walk'?.19:mode==='pivot'?.18:.127;
        stepGoal.x+=clamp(dx*c-dz*s-stepGoal.x,-bound,bound)*hold;
        stepGoal.z+=clamp(dx*s+dz*c-stepGoal.z,-bound,bound)*hold;
        // Let the heel swivel once the hips reach the ankle's twist limit.
        const twist=wrap(foot.yaw-dir-yaw);
        const correction=clamp(twist,-.39,.39);
        foot.yaw-=twist-correction;
        yaw+=correction*hold*(mode==='guard'?1-this.defense.redirect:1);
        stepGoal.x=sign*Math.max(.053,sign*stepGoal.x);
      }else{foot.plant=false;foot.lock=''}
      legQ.setFromEuler(order.set(pitch,yaw,0)).multiply(foot.rest);
      toeVector.copy(toe.bone.position).applyQuaternion(legQ);
      stepGoal.y=Math.max(foot.height,foot.toe-toeVector.y)+rise;
      target.lerp(stepGoal,weight);
      plantQ.copy(ankle.q).slerp(legQ,weight);
    }else{foot.plant=false;plantQ.copy(ankle.q)}
    if(followStep>.001)target.y+=.081*followStep;
    if(this.evadeAge<.073||this.cut&&(this.enter>.05||this.reply||this.counter)){
      const t=this.evadeAge<.073?1-ease(this.evadeAge/.073):
        (this.reply||this.counter?1:this.enter)*(1-ease(this.progress/.39))*(1-this.travel);
      target.lerp(foot.from,t);
      plantQ.slerp(foot.fromQ,t);
    }
    this.placeFoot(foot,thigh,calf,ankle,toe,sign,weight,dodge,flow);
  }
  placeFoot(foot,thigh,calf,ankle,toe,sign,weight,dodge,flow){
    // Abrupt reversals can shorten a stance by several ticks. Give a
    // released ankle time to travel to the new arc instead of teleporting
    // it across the hips in a single frame. Leave planted motion intact.
    if(foot.tick===this.tick-1){
      D.subVectors(target,foot.previous);
      const limit=this.dt*(5.8+this.speed*1.06+4.7*dodge+3.1*flow);
      if(D.lengthSq()>limit*limit)target.copy(foot.previous).add(D.setLength(limit));
      const twist=(17+5*dodge)*this.dt;
      if(plantQ.angleTo(foot.orientation)>twist)plantQ.copy(foot.orientation.rotateTowards(plantQ,twist));
    }
    // The transition away from a keyed pose is a quaternion blend. Check
    // the actual interpolated sole, not only the authored end orientations.
    toeVector.copy(toe.bone.position).applyQuaternion(plantQ);
    target.y=Math.max(target.y,foot.height,foot.toe-toeVector.y);
    foot.previous.copy(target);foot.orientation.copy(plantQ);foot.tick=this.tick;
    if(target.distanceToSquared(ankle.p)<.000001){ankle.set(plantQ);return}
    pole.subVectors(calf.p,thigh.p).multiplyScalar(1-weight);
    const angle=sign*(.23+.087*this.slide)+this.stride*.78+this.cross*.36*dodge;
    pole.x+=(.19+.32*weight)*Math.sin(angle);pole.z+=(.19+.32*weight)*Math.cos(angle);
    solve(thigh,calf,ankle,target,pole,1);
    ankle.set(plantQ);
  }
  arms(k,move,dodge,push,guard){
    const a=this.actor,j=this.joints,track=this.track;
    const weapon=a.m.L.weapon;
    const twin=weapon==='daggers',spear=weapon==='spear',sabre=weapon==='bow';
    const maul=weapon==='hammer',bolt=weapon==='crossbow';
    const hurt=this.stagger;
    const relax=clamp(hurt.slack+.76*hurt.fold+.39*hurt.air,0,1);
    const carry=Math.max(0,1-k-dodge-guard)*(1-a.draw)*Math.max(this.freeArm,relax);
    const running=move*carry,rest=(1-move)*carry*Math.max(this.ready,relax);
    const weight=running+rest+k+dodge+guard;
    // Blend in Cartesian space before solving either elbow. Crossfading
    // several IK solutions made wrists take a long path around the torso.
    for(const side of ['r','l']){
      const right=side==='r',sign=right?-1:1;
      const clavicle=j['clavicle_'+side],top=j['upperarm_'+side],mid=j['lowerarm_'+side],hand=j['hand_'+side];
      // At full draw the mixer owns both arms. Transfer their last real
      // transforms back to IK or the nocking hand jumps on first release.
      if(weight<.001){
        clavicle.read();top.read();mid.read();hand.read();
        const limit=this.dt*22;
        top.settle(limit,this.tick);
        mid.set(mid.q);mid.settle(limit,this.tick);
        hand.set(hand.q);hand.settle(limit*1.23,this.tick);
        mid.read();hand.read();this.wrists[side].copy(hand.p);
        this.hands[side].record(hand,this.tick,this.dt);
        continue;
      }
      // Reach with the shoulder before extending the elbow. A shield
      // catches the blow on the opposite shoulder from a led blade.
      const drive=k*Math.sin(pi*this.progress)**2;
      const extension=drive*(right?1-this.offhand:this.offhand)+guard*(!right&&maul?1:.36);
      const retract=guard*this.impact*(maul?.6:1)+k*.58*this.stop;
      const catchArm=(1-k)*(1-guard)*(1-dodge);
      clavicle.turn(-sign*(.195*extension-.122*retract+.156*hurt.z*catchArm),0,
        sign*(.087*extension+.076*guard-.095*drive*this.back+.112*relax*catchArm)-.119*hurt.x*catchArm);
      top.read();mid.read();hand.read();
      const pump=sign*Math.cos(tau*(this.phase-this.stance*.5-.057));
      const sway=Math.abs(this.lateral);
      const follow=sign*this.cross;
      const sweep=(spear?.078:twin?.204:.245)*this.forward*pump;
      const lead=right?1-this.offhand:this.offhand;
      const ready=1-lead;
      // The free arm balances the weapon. Alternate the lead dagger without
      // passing through the sternum when an attack changes hands.
      let x=ready*sign*(.45+.08*Math.cos(track[6]))+lead*track[1];
      let y=ready*(1.01-track[7]*.6)+lead*track[2];
      let z=ready*(.02-.22*Math.sin(sign*track[6]))+lead*track[3];
      const other=!right&&this.skill?.other?this.other:null;
      if(other){
        x=other[1];y=other[2];z=other[3];
      }else if(!right&&twin){
        x=Math.max(-.18,x);
        z+=.68*lead*ready+lead*clamp(-track[1]-.1,0,.29)*.72;
        if(this.cut===4){
          x=-track[1]+.074;y=track[2]+.043;z=track[3]+.056;
        }else if(this.reply||this.counter||this.pursuit){
          // Catch the rival's edge high, keeping the open knife above
          // the line where the right blade cuts through on the return.
          x=.204+.234*this.progress;
          y=1.084+.314*drive;
          z=.375-.279*this.progress;
        }
      }
      if(!right&&maul){
        // Make room for the rising haft behind the shield. Push the
        // shield out on the wind-up, then tuck it against the ribs.
        const open=ease((this.progress-.22)/.39);
        x=.301+.13*open;y=1.144-.65*track[7];z=.343-.341*open;
      }
      if(!right&&bolt){
        x=.299+.103*Math.sin(pi*this.progress);y=1.074-.63*track[7];
        z=.208-.253*Math.sin(track[6]);
      }
      if(!right&&!twin&&!maul&&!spear&&!bolt){
        const forward=drive*(this.pursuit?1.18:.72);
        x+=this.lateral*.093*this.travel;
        y+=forward*(sabre?.219:.13);
        z-=forward*(sabre?.088:.191);
      }
      const defense=this.defense,profile=defense.style;
      const recoil=defense.press;
      const counter=defense.redirect;
      const breath=Math.sin(this.breath+.25*sign);
      const combat=a.u.locked||a.u.combat;
      const block=right?this.guard.right:this.guard.left;
      // Sword beats outward, knives split, the buckler punches through
      // the line, and the polearm rotates as one shaft between both palms.
      const tool=twin||bolt||spear||right!==maul;
      const outward=twin?sign*counter:tool?defense.sweep:-.48*defense.sweep;
      const braceX=block[0]+profile.edge*outward+sign*.033*recoil;
      const braceY=block[1]+profile.lift*counter*(tool?1:-.39)-
        .052*recoil+(twin?sign*.087*defense.sweep:0);
      const braceZ=block[2]-profile.depth*recoil+counter*profile.extension*(tool?1:-.68);
      const idleX=sign*(twin?.39:spear?.31:maul&&right?.394:bolt?.31:right?.341:.318);
      const idleY=(spear?1.02:twin?.86:maul?(right?.96:1.097):bolt?1.028:right?.905:.832)+.016*breath;
      const idleZ=(spear?.213:twin?.056:maul?(right?.08:.301):bolt?.206:right?.175:0)+.018*breath;
      // Backpedalling keeps the weapon between the fighter and the threat.
      // Outside hand leads a side step while the inside elbow stays tucked.
      const watch=this.back+.64*this.slide;
      const runX=top.p.x+sign*((maul?.211:.15)+.048*sway+.025*pump);
      let runY=top.p.y-.257-.093*pump*this.forward+.067*watch;
      let strideZ=(spear?.218-sweep:top.p.z+.043-sweep-.149*this.run+this.forward*.025)+
        watch*(spear?.025:.148)+sign*.061*this.lateral;
      // The heavy head trails the shoulder, the buckler stays forward.
      // The arbalest keeps the bayonet low until the bearer takes aim.
      if(maul){
        strideZ=right?-.005-.47*sweep+.128*watch:.274-.15*sweep;
        runY=right?.926-.051*pump:1.112+.035*pump;
      }else if(bolt&&right){
        strideZ=.249+.113*watch-.32*sweep;
        runY=1.028+.077*watch-.039*pump;
      }
      const recoilStep=this.underLoad*(1-k)*(1-dodge)*(1-guard);
      const bounce=this.stop;
      const {load,drive:surge,coast}=this.force;
      const pressure=(lead+(spear?.36*ready:0))*k;
      const shock=this.force.turn.p*(1-k)*(1-dodge);
      // The unarmed shoulder moves against the cut. The dominant forearm
      // then folds under contact and uncurls as the weapon carries past.
      x+=sign*(ready*(load*.065+coast*.06)+.052*bounce);
      y+=.035*load-.052*coast;
      z+=lead*(.032*surge-.041*load)-ready*.08*surge;
      const armLag=this.lag*(1-k)*(1-guard);
      target.set(
        rest*idleX+guard*(braceX+.19*this.force.catch.p)+running*runX+
          dodge*(sign*(.39+.11*push)+this.cross*.083)+k*x+sign*.043*recoilStep*weight,
        rest*idleY+guard*braceY+running*runY+
          dodge*(.9+.18*push+.12*follow)+k*(y-.029*bounce)+recoilStep*.081*weight,
        rest*idleZ+guard*braceZ+running*strideZ+
          dodge*(.02+.21*follow-.24*sign*this.along*push)+k*z-.078*bounce*pressure-
          sign*.24*shock*weight
      ).multiplyScalar(1/weight);
      // Let an off-balance arm keep moving after the opponent turns the
      // edge. Do not carry this offset into another committed contact.
      const beaten=defense.beaten*catchArm*(right||twin?1:-.32);
      target.x+=.212*beaten;
      target.y+=.164*Math.abs(beaten);
      target.z-=.093*Math.abs(beaten);
      const balance=this.check.load*carry;
      target.x-=.092*this.check.x*balance;
      target.z+=.116*sign*this.check.z*balance;
      // The bow is carried separately when drawn. Its backup weapon stays
      // angled down and away; the long sword streams aft at full speed.
      const tilt=twin?1.96:sabre?1.44:.87;
      const idleYaw=spear?.92:maul?-.96:bolt?.237:sign*(tilt-.24*(combat?1:0));
      const idlePitch=spear?.204:maul?.41:bolt?-.246:twin?-.34:combat?.24:-.27;
      const runYaw=spear?.87-.095*pump:maul?-1.22-.44*this.run+.39*watch:
        bolt?.146-.218*this.lateral:sign*(1.1+1.29*this.run+.34*(twin||sabre?1:0)+.21*sweep-
        watch*(.69+.51*this.run));
      const runPitch=spear?.32-.11*pump:maul?.37+.11*pump:
        bolt?-.316+.228*watch-.074*pump:-.19+.29*this.run-.14*pump+.25*watch;
      const cutYaw=other?other[4]:twin&&!right&&this.cut===4?-track[4]:
        ready*sign*1.4+lead*track[4];
      const cutPitch=other?other[5]:twin&&!right&&this.cut===4?track[5]:
        ready*(-.27)+lead*track[5];
      const braceYaw=(block[3]??0)+profile.turn*outward;
      const bracePitch=(block[4]??0)+profile.lift*counter*1.65-.117*recoil;
      const yaw=(rest*idleYaw+guard*braceYaw+running*runYaw+
        dodge*sign*(1.13+1.04*push)+k*cutYaw)/weight-armLag*.68+.72*beaten;
      const pitch=(rest*idlePitch+guard*bracePitch+running*runPitch+
        dodge*(.19+.21*push)+k*cutPitch)/weight+.59*Math.abs(beaten);
      const roll=.3*Math.sin(yaw)+k*sign*(this.follow*.16-bounce*.17-.21*load+.14*coast)+
        guard*(sign*(maul?.29:.13)-.37*outward)+drive*sign*(.192*this.lateral*this.travel+.109*this.sweep);
      gripQ.setFromEuler(order.set(-pitch,yaw,pi+roll));
      if(hurt.active){
        // Let the arms trail the torso, with the near elbow falling in
        // towards the ribs and the far hand opening for balance.
        const near=clamp(.5-.56*sign*this.hitX,0,1);
        target.x+=catchArm*(sign*(.115*hurt.slack-.138*near*hurt.fold)-.138*hurt.x);
        target.y+=catchArm*(.082*hurt.lift-.123*hurt.fold+near*.098*hurt.slack);
        target.z+=catchArm*(.102*hurt.fold-.176*hurt.z-.127*near*hurt.slack);
        gripQ.multiply(rot.setFromEuler(order.set(.31*hurt.slack*catchArm,.26*hurt.roll*catchArm,0)));
      }
      this.hands[side].bridge(target,gripQ,this.hands.weight,this.hands.drift);
      // Solve the dominant hand first, then slide the supporting palm
      // along its actual shaft. Let go as the tip sweeps past the shoulder.
      if(spear&&!right){
        const back=j.hand_r;
        shaft.set(0,0,1).applyQuaternion(back.q);
        const thrust=this.cut===1&&!this.counter||this.cut===4;
        const wanted=ease((shaft.x+.04)/(thrust?.15:.46))*(1-dodge);
        // Keep the offhand sliding on the shaft during the roll through
        // vertical. Sudden release used to fling the free wrist sideways.
        const hold=this.support+clamp(wanted-this.support,-17*this.dt,20*this.dt);
        this.support=hold;
        if(hold>0){
          handle.set(-.02,.06,0).applyQuaternion(back.q).add(back.p);
          gripQ.copy(back.q).multiply(rot.setFromAxisAngle(up,pi));
          supportHand.set(-.02,-.06,0).applyQuaternion(gripQ).add(handle);
          // Intersect the shaft with the arm's reach sphere. During a
          // thrust the palm slides in toward the butt as the point extends.
          const reach=mid.bone.position.length()+hand.bone.position.length()-.006;
          const along=D.subVectors(top.p,supportHand).dot(shaft);
          const span=Math.sqrt(Math.max(0,reach*reach-D.lengthSq()+along*along));
          supportHand.addScaledVector(shaft,clamp(along+span,.144,.47));
          target.lerp(supportHand,hold);
          gripQ.slerp(hand.q,1-hold);
        }else gripQ.copy(hand.q);
      }
      const clearance=target.distanceTo(top.p);
      if(clearance<.24){
        const avoid=.24-clearance;
        target.x+=sign*avoid*1.36;
        target.y-=avoid*.65;
      }
      // Limit Cartesian speed as well as elbow rotation, especially when
      // releasing the spear or changing which dagger leads on a dash.
      const wrist=this.wrists[side];
      if(hand.tick===this.tick-1&&!(spear&&!right&&this.support>.95)){
        const speed=(spear&&!right?9.1:10.5)+(right||twin?5.2:1.76)*k;
        D.subVectors(target,wrist);
        const reach=speed*this.dt;
        if(D.lengthSq()>reach*reach)target.copy(wrist).add(D.setLength(reach));
      }
      // Transport the elbow bend direction in the plane normal to the arm.
      // A fixed pole can line up with a retreating wrist, flipping the bend
      // branch by 180 degrees in a single frame during a retreat or dash.
      const prev=this.poles[side];
      A.subVectors(target,top.p).normalize();
      prev.addScaledVector(A,-prev.dot(A));
      pole.set(sign*.7,-.85*(k+dodge+guard+rest)/weight,-1.3);
      pole.addScaledVector(A,-pole.dot(A));
      if(prev.lengthSq()>.1){
        prev.normalize();
        const angle=Math.atan2(A.dot(B.crossVectors(prev,pole)),prev.dot(pole));
        const limit=(12+19*k+7*dodge)*this.dt;
        pole.copy(prev).applyAxisAngle(A,clamp(angle,-limit,limit));
      }
      prev.copy(pole).normalize();
      solve(top,mid,hand,target,pole,weight,true);
      if(right||twin||spear)hand.set(gripQ,weight);
      // Preserve absolute child orientations when limiting a parent's
      // swing. A rate guard catches one-frame discontinuities transitioning
      // from a sprint to a reverse dodge or switching the lead dagger.
      const limit=this.dt*(20+28*k+10*dodge);
      top.settle(limit,this.tick);
      mid.set(mid.q);mid.settle(limit,this.tick);
      hand.set(hand.q);hand.settle(limit*1.23,this.tick);
      mid.read();hand.read();wrist.copy(hand.p);
      this.hands[side].record(hand,this.tick,this.dt);
    }
  }
}
