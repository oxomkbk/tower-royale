/** Third-person motion layer. All joint targets are in unscaled rig metres,
 * +Z forward, +X to the actor's left. Gameplay owns the root and contact time. */
import * as T from 'three';
import {forms} from './forms.js';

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
function sample(keys,t,out) {
  let i=1;
  while(i<keys.length-1&&t>keys[i][0])i++;
  const a=keys[Math.max(0,i-2)], b=keys[i-1], c=keys[i], d=keys[Math.min(keys.length-1,i+1)];
  const u=clamp((t-b[0])/(c[0]-b[0]),0,1), v=u*u, w=u*v;
  for(let j=1;j<b.length;j++)out[j]=(1-2.5*v+1.5*w)*b[j]+(.5*u+2*v-1.5*w)*c[j]+(v-.5*(u+w))*a[j]+.5*(w-v)*d[j];
}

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
    const b=a.m.b;
    this.joints={};
    for(const name of ['root','pelvis','spine_01','spine_02','spine_03','neck_01','Head',
      'clavicle_r','upperarm_r','lowerarm_r','hand_r','clavicle_l','upperarm_l','lowerarm_l','hand_l',
      'thigh_r','calf_r','foot_r','ball_r','thigh_l','calf_l','foot_l','ball_l']){
      this.joints[name]=new Joint(b[name],this.joints[b[name].parent.name]);
    }
    this.chain=Object.values(this.joints);
    this.hip=V();
    this.feet=[{side:'l',anchor:V(),plant:false},{side:'r',anchor:V(),plant:false}];
    // Use each avatar's own ankle orientation and sole height. The two rigs
    // are retargeted to different leg and heel lengths.
    for(const j of this.chain)j.read();
    for(const foot of this.feet){
      const ankle=this.joints['foot_'+foot.side],toe=this.joints['ball_'+foot.side];
      foot.rest=ankle.q.clone();foot.height=ankle.p.y;foot.toe=toe.p.y;
      foot.from=V();foot.fromQ=Q();
    }
    this.phase=0;this.stride=0;this.speed=0;
    this.lateral=0;this.forward=1;this.gait=0;this.stepLength=0;
    this.run=0;this.brake=0;this.turnSpeed=0;this.turnSign=0;
    this.tick=0;
    this.poles={r:V(),l:V()};
    this.evasion=0;this.evadeAge=1;this.cross=0;this.along=1;
    this.progress=0;this.counter=false;this.freeArm=1;
    this.pivot=0;this.pivotStep=0;this.coil=0;this.glance=0;
    this.press=0;this.impact=0;this.resist=0;this.parry=0;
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
      const k=Math.max(1-Math.exp(-dt*32),dt/Math.max(dt,this.hit-this.age));
      return a.dir+clamp(diff*k,-dt*31,dt*31);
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
    this.evadeAge=0;
    this.actor.hold=0;
    this.actor.bladeTime=0;
    this.storeFeet();
  }
  storeFeet(){
    for(const foot of this.feet){
      const ankle=this.joints['foot_'+foot.side];
      foot.from.copy(ankle.p);foot.fromQ.copy(ankle.q);
      foot.plant=false;
    }
  }
  swing(e){
    const {combo}=e;
    this.storeFeet();
    this.counter=!!e.counter;
    this.prev.set(this.track);this.enter=this.weight;
    this.cut=combo;this.age=0;this.release=0;
    this.previousHand=this.offhand*this.enter;
    this.duration=e.duration||[0,.36,.4,.5,.7][combo];
    this.hit=e.windup||[0,.13,.15,.2,.27][combo];
    this.actor.bladeTime=this.duration;
    this.actor.hold=0;
    this.contact=false;
  }
  interrupt(snap=false){
    this.cut=0;
    if(snap){this.weight=this.release=this.offhand=0;return}
    this.exitWeight=this.weight;this.release=.088;
  }
  /** Position the grip at contact before the hit-pause begins, even when a
   * long render frame caused the simulation to advance multiple ticks. */
  touch(){
    if(!this.cut||this.contact||this.age>this.hit+.065)return;
    this.age=this.hit;this.contact=true;
  }
  recoil(from,force){
    const a=this.actor, m=a.u, angle=Math.atan2(m.x-from.x,m.z-from.z)-a.dir;
    this.chestV=clamp(this.chestV+Math.cos(angle)*force,-14,14);
    this.sideV=clamp(this.sideV-Math.sin(angle)*force,-14,14);
  }
  // The shield is struck before the guard is lowered. Absorb through the
  // elbows and legs first, then return the blade to the ready position.
  brace(parry){
    this.parry=parry?1:0;
    this.resist=parry?33:22;
    this.chestV-=parry?4.5:2.5;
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
    this.reset();this.sole=null;
    const grounded=!u.air&&!u.stun&&!u.dash&&!u.dead&&!u.hook;
    // Use commanded ground velocity limited by measured speed. A sword lunge
    // and the tail of a dash shouldn't cause a pair of phantom running steps.
    const vx=u.runX??u.vx??0,vz=u.runZ??u.vz??0;
    const actual=Math.hypot(vx,vz);
    const speed=grounded?Math.min(10,actual,Math.hypot(u.vx||0,u.vz||0)+.35):0;
    this.speed=damp(this.speed,speed,grounded?27:32,dt);
    const moving=this.speed>.27&&grounded;
    const twist=wrap(a.dir-this.dir)/Math.max(dt,.004);this.dir=a.dir;
    const looking=wrap(u.yaw-a.dir);
    this.glance=damp(this.glance,clamp(.52*looking+.024*twist,-.48,.48),18,dt);
    if(a.m.look)a.m.look.y=this.glance*(1-a.draw);
    this.coil=damp(this.coil,clamp(.22*looking+.014*twist,-.23,.23),24,dt);
    // Rotate the supporting foot last on a standing turn. Keep the angular
    // clock running through the stop until the raised foot is down again.
    const pivot=grounded&&(u.guard||!this.cut)&&this.speed<1.38?ease((Math.abs(twist)-.45)/3):0;
    this.pivot=damp(this.pivot,pivot,pivot>this.pivot?28:14,dt);
    if(this.pivot>.01)this.pivotStep=(this.pivotStep+dt*(1.8+clamp(Math.abs(twist)*.15,0,1.97)))%1;
    this.breath=(this.breath+dt*(u.combat?3.93:2.56))%tau;
    const fall=Math.exp(-22*dt),spring=this.resist+22*this.impact;
    this.impact=(this.impact+spring*dt)*fall;
    this.resist=(this.resist-22*spring*dt)*fall;
    this.press=Math.max(this.impact,a.block);
    if(actual>.16&&moving){
      const c=Math.cos(a.dir),s=Math.sin(a.dir);
      this.lateral=damp(this.lateral,(vx*c-vz*s)/actual,24,dt);
      this.forward=damp(this.forward,(vx*s+vz*c)/actual,24,dt);
    }
    const travel=ease(this.speed/2.5);
    const accel=(speed-this.lastSpeed)/Math.max(dt,.004);
    this.lastSpeed=speed;
    this.brake=damp(this.brake,grounded?clamp(-accel*.014,0,1):0,16,dt);
    this.gait=damp(this.gait,moving?1:0,grounded?15:24,dt);
    this.stride=damp(this.stride,this.lateral*.48*travel-clamp(twist*.029,-.29,.29),18,dt);
    this.bank=damp(this.bank,-clamp(twist*.019,-.19,.19)*travel-.10*this.lateral*travel,14,dt);
    this.lean=damp(this.lean,clamp(accel*.0028,-.17,.17)*this.forward,16,dt);
    this.run=ease((this.speed-2.2)/5.6);
    const sprint=clamp((this.speed-7.4)/2,0,1);
    // Vary contact duration with pace. Both backwards and lateral steps use
    // forward time, so reversing keeps the same foot on the ground.
    const cycle=clamp(.78+this.speed*.51,1.18,4.8);
    const old=this.phase;
    if(moving)this.phase=(this.phase+dt*speed/cycle)%1;
    this.stepLength=cycle/a.m.body.scale.x;
    const stance=.45-.255*ease((this.speed-1.25)/4.8)-.035*sprint;
    // A full forward stance at strafing speed would pull the planted boot
    // through the opposite calf. Shorten contact, not the horizontal sweep.
    this.stance=Math.min(stance,.44/(this.stepLength*Math.abs(this.lateral)+.001));
    an.walk.time=this.phase*an.walk.getClip().duration;
    an.run.time=((this.phase+.045)%1)*an.run.getClip().duration;
    an.sprint.time=((this.phase+.034)%1)*an.sprint.getClip().duration;
    if(speed>1.1&&Math.floor(old*2)!==Math.floor(this.phase*2)){
      this.sole=this.feet[this.phase<.5?0:1];
    }
    this.freeArm=damp(this.freeArm,u.stun||an.over.length?0:1,25,dt);
    if(this.evadeAge<.36){
      this.evadeAge+=dt;
      const t=this.evadeAge;
      this.evasion=ease(t/.06)*(1-ease((t-.19)/.16));
      const angle=Math.atan2(u.dashX||0,u.dashZ||0)-a.dir;
      this.cross=Math.sin(angle);this.along=Math.cos(angle);
    }else this.evasion=0;
    if(this.cut){
      this.age+=actionTime;
      const {age,hit,duration}=this;
      const phase=age<hit?.5*age/hit:.5+.5*(age-hit)/(duration-hit);
      this.progress=clamp(phase,0,1);
      const form=forms[a.m.L.weapon]?.[this.cut];
      sample(this.counter?returnCut:form||cuts[this.cut],phase,this.track);
      const rise=ease(age/Math.min(.085,hit*.64));
      const offhand=a.m.L.weapon==='daggers'&&this.cut===2?1:0;
      this.offhand=this.previousHand+(offhand-this.previousHand)*ease(age/(hit*.72));
      if(this.enter>.05)for(let i=1;i<=8;i++)this.track[i]+=(this.prev[i]-this.track[i])*this.enter*(1-rise);
      this.weight=(this.enter+(1-this.enter)*rise)*(1-ease((age-duration+.07)/.20));
      if(age>=duration+.13)this.interrupt(true);
    }else if(this.release){
      this.release=Math.max(0,this.release-dt);
      this.weight=this.exitWeight*ease(this.release/.088);
    }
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
    a.closeWeapon=d<(a.closeWeapon?19:17);
    if(u.dead)return;
    this.saved=true;
    for(const o of this.chain)o.source.copy(o.bone.quaternion);
    const p=j.pelvis.bone.position;
    this.hip.copy(p);
    const strength=this.weight,track=this.track;
    const move=an.mv*(1-a.jump);
    const compression=Math.sin(clamp(a.landing/.18,0,1)*pi);
    const step=this.gait*(1-a.jump)*(u.hook||u.stun||a.spin||u.diving?0:1);
    const rhythm=tau*(this.phase-this.stance*.5);
    const load=Math.sin(rhythm),reach=Math.cos(rhythm);
    const attack=this.progress;
    const transfer=Math.sin(attack*pi)*strength;
    const sinking=1-ease(Math.abs(attack-.27)/.34);
    const stride=this.stride*(1-strength*.54);
    const drive=step*(1-strength*.84);
    const dodge=this.evasion*(1-strength);
    const push=1-ease((this.evadeAge-.11)/.15);
    const landing=Math.sin(clamp((this.evadeAge-.155)/.164,0,1)*pi);
    const dodgeLoad=dodge*(.11+.106*push)+.086*landing;
    const guard=this.press*(1-strength)*(1-dodge);
    const crouch=strength*(track[7]+.036*sinking)+compression*.125+this.brake*.064+dodgeLoad+
      guard*(.103+.091*this.impact)+.035*this.pivot;
    // In rig coordinates pelvis +Z is up, -Y is forward. Load alternating
    // hips over a planted leg, then transfer weight towards the strike.
    const height=.867-.047*this.run-(a.m.L.sex==='f'?.026:0);
    const bounce=(.011+.04*this.run)*Math.cos(2*rhythm)+.009*this.run*Math.sin(2*rhythm);
    const support=step*(1-dodge)*(1-strength);
    p.z+=support*(height-bounce-p.z)*.88+.011*(1-step)*(1-a.jump)-crouch;
    p.x+=reach*drive*.025+this.cross*dodge*(push-.3)*.102+
      strength*(this.cut===2||this.cut===4?-.047:.047)*(2*ease((attack-.2)/.38)-1);
    p.y-=.045*transfer+.041*drive*this.forward+.072*this.along*dodge*(push-.24)-.058*guard*this.impact;
    const swing=strength*track[6];
    const twist=drive*(.065+.04*this.run)*reach;
    const tilt=this.lean+this.chest+compression*.2+strength*track[8]+
      drive*(.094*this.forward*this.run+.025)+dodge*(.27+this.along*(.39*push-.14))+.21*landing+
      .126*guard+.022*this.ready*Math.sin(this.breath);
    const bank=this.bank+this.side-this.cross*dodge*(.42*push-.065)-load*.035*drive;
    j.root.read();
    const hips=stride+swing*.3-twist+dodge*this.cross*.34-this.coil*.56-.27*guard;
    j.pelvis.turn(hips,0,.038*reach*drive);
    const unwind=swing-hips+twist*.53-this.cross*.37*dodge+this.coil*(1-strength)-.33*guard;
    j.spine_01.turn(unwind*.42,tilt*.57,bank*.48);
    j.spine_02.turn(unwind*.34,tilt*.30-a.pitch*a.draw*.86,bank*.31);
    j.spine_03.turn(unwind*.24,tilt*.13,bank*.21);
    j.neck_01.turn(-swing*.4+this.cross*dodge*.23,-tilt*.23,-bank*.21);
    j.Head.turn(-swing*.33,-tilt*.18,-bank*.18);
    if(strength>.001||dodge>.001||d<17&&(move>.001||this.ready>.001||guard>.001))
      this.arms(strength,move,dodge,push,guard);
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
    if(this.cut===4&&u.air){
      const lift=ease((this.age-this.hit)/.125)*strength;
      j.thigh_l.turn(0,-.88*lift,0);
      j.calf_l.turn(0,1.26*lift,0);
      j.thigh_r.turn(0,.14*lift,0);
      j.calf_r.turn(0,.15*lift,0);
    }
    if(d<20&&(!u.air||dodge>.04)&&!u.hook&&!u.diving&&!a.spin&&!u.stun){
      for(const foot of this.feet)this.foot(foot,step,dodge,push);
    }else for(const foot of this.feet)foot.plant=false;
  }
  foot(foot,step,dodge,push){
    const a=this.actor,{u,m,dir}=a,j=this.joints,side=foot.side;
    const thigh=j['thigh_'+side],calf=j['calf_'+side],ankle=j['foot_'+side],toe=j['ball_'+side];
    thigh.read();calf.read();ankle.read();toe.read();
    const sign=side==='l'?1:-1;
    const gait=(this.phase+(sign===1?0:.5))%1;
    const phase=clamp((gait-this.stance)/(1-this.stance),0,1);
    const lift=Math.sin(pi*phase);
    const swing=lift*lift;
    const half=Math.min(.41,this.stepLength*this.stance*.5);
    // Product of speed and contact duration gives a no-slip stance. A
    // curved return path then lifts the heel before bringing the knee up.
    const x=phase>0?half*(2*ease(phase)-1):half*(1-2*gait/this.stance);
    const trail=this.run*Math.sin(tau*phase)*lift;
    const sideways=Math.abs(this.lateral);
    const lateral=this.lateral*x;
    const torso=this.weight;
    const contact=(1-ease((gait-this.stance+.026)/.064))*ease(gait/.042);
    const sole=Math.min(ankle.p.y-foot.height,toe.p.y-foot.toe);
    const strideWeight=step*(1-dodge);
    target.copy(ankle.p);
    target.y-=clamp(sole,-.3,.19)*(1-ease(sole/.066)*strideWeight);
    const width=.086+.176*sideways+.072*this.brake;
    const flex=.56*trail+.19*swing;
    let yaw=sign*(.09+.21*sideways)+.36*this.lateral;
    let pitch=flex;
    const sx=m.body.scale.x,c=Math.cos(dir),s=Math.sin(dir);
    stepGoal.set(sign*width+clamp(lateral,-.22,.22)+sign*.035*swing,0,
      -.042+this.forward*(x-.33*trail)+sign*.09*sideways);
    let rise=swing*(.105+.205*this.run)+Math.max(0,trail*.135);
    // Shift weight to the rear leg on guard. Mid-stride, shorten and widen
    // the step instead of dragging both feet back to a fixed pose.
    const brace=this.press*(1-dodge)*(1-torso);
    const pivot=this.pivot*(1-dodge)*(1-torso);
    if(brace+pivot>.001){
      const q=(this.pivotStep+(sign===1?0:.5))%1;
      const lift=Math.sin(q*pi)**3;
      stepGoal.x+=((.16+.103*brace)*sign-stepGoal.x)*Math.max(pivot,brace)*(1-.78*step);
      stepGoal.z+=(-.064+.24*sign*brace-stepGoal.z)*Math.max(pivot,brace)*(1-.84*step);
      stepGoal.z+=.12*pivot*sign*this.coil*(2*q-1);
      yaw+=brace*(sign===1?.12:-.53)+.53*this.coil*pivot;
      rise=rise*(1-.58*brace)+lift*pivot*.091;
      pitch+=.194*lift*pivot;
    }
    // During a cut the leading foot takes a short step just before contact.
    // The other foot braces instead of tracing the walk cycle underneath.
    const attack=torso*(1-.68*ease((this.speed-.45)/2.55));
    if(attack>.001){
      const t=this.progress;
      const lead=sign===(this.cut===2||this.cut===4?-1:1);
      const plant=ease((t-.06)/.39);
      const swingLift=Math.sin(pi*plant);
      const reach=this.counter?.44:this.cut>=3?.36:.29;
      stepGoal.x+=(sign*(.197+.065*plant)-stepGoal.x)*attack;
      stepGoal.z+=((lead?-.038+reach*plant:-.25-.074*plant)-stepGoal.z)*attack;
      yaw+=((lead?.075:.51)*sign-yaw)*attack;
      pitch+=((lead?-.095*swingLift:.14*plant)-pitch)*attack;
      rise+=((lead?.123*swingLift:0)-rise)*attack;
    }
    if(dodge>.001){
      const lead=sign*this.cross>.24||Math.abs(this.cross)<=.24&&sign===1;
      const separation=lead?.424-.65*push:-.49+.29*push;
      const landing=ease((this.evadeAge-.126)/.102);
      const lunge=lead?1-landing:landing*.66;
      const sideGoal=sign*(.19+.085*Math.abs(this.cross))+
        clamp(separation*this.cross,-.16,.16);
      const forwardGoal=separation*this.along+(lead?.115:-.144);
      stepGoal.x+=(sideGoal-stepGoal.x)*dodge;
      stepGoal.z+=(forwardGoal-stepGoal.z)*dodge;
      rise+=(.238*lunge+.03*push-rise)*dodge;
      yaw+=(sign*.28+this.cross*.44-yaw)*dodge;
      pitch+=((lead?-.15:.32)*lunge-pitch)*dodge;
    }
    const weight=Math.max(strideWeight,attack,dodge,pivot,brace);
    if(weight>.0005){
      // Rotate the shoe before solving its height. This keeps the toes clear
      // on a toe-off and the sole flat for a sideways landing.
      legQ.setFromEuler(order.set(pitch,yaw,0)).multiply(foot.rest);
      toeVector.copy(toe.bone.position).applyQuaternion(legQ);
      stepGoal.y=Math.max(foot.height,foot.toe-toeVector.y)+rise;
      if(strideWeight>.64&&contact>.01&&attack<.16&&dodge<.1){
        if(!foot.plant){
          foot.anchor.set(u.x+sx*(stepGoal.x*c+stepGoal.z*s),0,u.z+sx*(stepGoal.z*c-stepGoal.x*s));
          foot.plant=true;
        }
        const dx=(foot.anchor.x-u.x)/sx,dz=(foot.anchor.z-u.z)/sx;
        stepGoal.x+=clamp(dx*c-dz*s-stepGoal.x,-.093,.093)*contact;
        stepGoal.z+=clamp(dx*s+dz*c-stepGoal.z,-.116,.116)*contact;
      }else foot.plant=false;
      target.lerp(stepGoal,weight);
      plantQ.copy(ankle.q).slerp(legQ,weight);
    }else{foot.plant=false;plantQ.copy(ankle.q)}
    if(this.evadeAge<.073||this.cut&&this.enter>.05){
      const t=this.evadeAge<.073?1-ease(this.evadeAge/.073):this.enter*(1-ease(this.progress/.39));
      target.lerp(foot.from,t);
      plantQ.slerp(foot.fromQ,t);
    }
    if(target.distanceToSquared(ankle.p)<.000001){ankle.set(plantQ);return}
    pole.subVectors(calf.p,thigh.p).multiplyScalar(1-weight);
    const angle=sign*.23+this.stride*.78+this.cross*.36*dodge;
    pole.x+=(.19+.32*weight)*Math.sin(angle);pole.z+=(.19+.32*weight)*Math.cos(angle);
    solve(thigh,calf,ankle,target,pole,1);
    ankle.set(plantQ);
  }
  arms(k,move,dodge,push,guard){
    const a=this.actor,j=this.joints,track=this.track;
    const weapon=a.m.L.weapon;
    const twin=weapon==='daggers',spear=weapon==='spear',sabre=weapon==='bow';
    const carry=Math.max(0,1-k-dodge-guard)*(1-a.draw)*this.freeArm;
    const running=move*carry,rest=(1-move)*carry*this.ready;
    const weight=running+rest+k+dodge+guard;
    if(weight<.001)return;
    // Blend in Cartesian space before solving either elbow. Crossfading
    // several IK solutions made wrists take a long path around the torso.
    for(const side of ['r','l']){
      const right=side==='r',sign=right?-1:1;
      const clavicle=j['clavicle_'+side],top=j['upperarm_'+side],mid=j['lowerarm_'+side],hand=j['hand_'+side];
      clavicle.read();top.read();mid.read();hand.read();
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
      if(!right&&twin){
        x=Math.max(-.18,x);
        z+=.68*lead*ready+lead*clamp(-track[1]-.1,0,.29)*.72;
        if(this.cut===4){
          x=-track[1]+.074;y=track[2]+.043;z=track[3]+.056;
        }
      }
      const recoil=this.impact, counter=this.parry*recoil;
      const breath=Math.sin(this.breath+.25*sign);
      const combat=a.u.locked||a.u.combat;
      const braceX=right?(spear?-.33:-.23):.183;
      const braceY=(right?1.01:1.16)+.15*counter-.044*recoil;
      const braceZ=(right?.395:.315)-recoil*.18;
      const idleX=sign*(twin?.39:spear?.31:right?.341:.318);
      const idleY=(spear?1.02:twin?.86:right?.905:.832)+.016*breath;
      const idleZ=(spear?.213:twin?.056:right?.175:0)+.018*breath;
      const strideZ=spear?.218-sweep:top.p.z+.043-sweep-.149*this.run+this.forward*.025;
      target.set(
        rest*idleX+guard*braceX+running*(top.p.x+sign*(.15+.048*sway+.025*pump))+
          dodge*(sign*(.39+.11*push)+this.cross*.083)+k*x,
        rest*idleY+guard*braceY+running*(top.p.y-.257-.093*pump*this.forward)+
          dodge*(.9+.18*push+.12*follow)+k*y,
        rest*idleZ+guard*braceZ+running*strideZ+
          dodge*(.02+.21*follow-.24*sign*this.along*push)+k*z
      ).multiplyScalar(1/weight);
      // The bow is carried separately when drawn. Its backup weapon stays
      // angled down and away; the long sword streams aft at full speed.
      const tilt=twin?1.96:sabre?1.44:.87;
      const idleYaw=spear?.92:sign*(tilt-.24*(combat?1:0));
      const idlePitch=spear?.204:twin?-.34:combat?.24:-.27;
      const runYaw=spear?.87-.095*pump:sign*(1.1+1.29*this.run+.34*(twin||sabre?1:0)+.21*sweep);
      const runPitch=spear?.32-.11*pump:-.19+.29*this.run-.14*pump;
      const cutYaw=twin&&!right&&this.cut===4?-track[4]:ready*sign*1.4+lead*track[4];
      const cutPitch=twin&&!right&&this.cut===4?track[5]:ready*(-.27)+lead*track[5];
      const braceYaw=spear?1.46:-sign*(1.29-.41*counter);
      const bracePitch=spear?.36:.99+.22*counter;
      const yaw=(rest*idleYaw+guard*braceYaw+running*runYaw+
        dodge*sign*(1.13+1.04*push)+k*cutYaw)/weight;
      const pitch=(rest*idlePitch+guard*bracePitch+running*runPitch+
        dodge*(.19+.21*push)+k*cutPitch)/weight;
      const roll=.3*Math.sin(yaw);
      gripQ.setFromEuler(order.set(-pitch,yaw,pi+roll));
      // Solve the dominant hand first, then slide the supporting palm
      // along its actual shaft. Let go as the tip sweeps past the shoulder.
      if(spear&&!right){
        const back=j.hand_r;
        shaft.set(0,0,1).applyQuaternion(back.q);
        const thrust=this.cut===1&&!this.counter||this.cut===4;
        const hold=ease((shaft.x+.04)/(thrust?.15:.46))*(1-dodge);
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
    }
  }
}
