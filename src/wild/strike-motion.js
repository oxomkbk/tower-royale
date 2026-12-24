/** Match tangents in seconds. The contact key is always at .5, but the
 * wind-up and follow-through seldom last the same number of frames. */
import {Quaternion,Vector3} from 'three';
import {ultimatePoses} from './skill-poses.js';
import {ultimates} from './ultimates.js';

// Tie each subsequent weapon pose to its own resolved pulse. Leave room
// for a full recovery after the last strike instead of fading mid-swing.
// The archer's arrows travel after release, so their impacts are independent.
function volley(weapon,hero,recovery,moves){
  const pose=ultimatePoses[weapon],beats=ultimates[hero].hits.map(hit=>hit[0]);
  if(!moves)return {...pose,beats};
  const hit=beats[0],tail=beats.at(-1)-hit+recovery;
  const keys=pose.keys.filter(k=>k[0]<=.5);
  for(const [t,key] of moves(beats,pose.keys))
    keys.push([.5+.5*(t-hit)/tail,...key.slice(1)]);
  keys.push(pose.keys.at(-1));
  return {...pose,hit,tail,keys,beats};
}
export const signature={
  bow:ultimatePoses.bow,
  spear:volley('spear','lingxiao'),
  daggers:volley('daggers','yueying'),
  jian:volley('jian','jianchen',.184,([first,second,last],k)=>[
    [first+.101,[0,-.208,1.591,.248,-.368,1.263,.055,.042,-.06]],
    [second,k[3]],
    [last-.102,[0,-.139,1.574,.141,-.118,1.23,.21,.021,-.057]],
    [last,k[4]],
    [last+.075,[0,-.128,1.009,.38,.381,-.29,.801,.144,.237]]
  ]),
  hammer:volley('hammer','zhenyue',.198,([first,last],k)=>[
    [first+.083,k[3]],
    [last-.13,k[4]],
    [last-.078,[0,-.286,1.454,.185,-.57,.934,-.438,.074,-.035]],
    [last,k[5]],
    [last+.067,[0,-.072,.579,.258,.296,-.538,.643,.269,.428]]
  ]),
  crossbow:volley('crossbow','leisun',.178,([first,second,last],k)=>[
    [first+.107,k[3]],
    [second,k[4]],
    [second+.09,[0,-.188,1.428,.303,-.147,.916,.098,.065,.003]],
    [last-.091,[0,-.247,1.281,.28,-.244,.569,-.165,.086,.093]],
    [last,[0,-.136,1.19,.558,.067,.026,.451,.147,.219]],
    [last+.055,[0,-.184,1.25,.414,.104,.318,.263,.141,.116]]
  ])
};

const seconds=(t,hit,tail)=>t<=.5?t*hit:.5*hit+(t-.5)*tail;
export function strikeTrack(keys,t,out,hit,duration){
  let i=1;
  while(i<keys.length-1&&t>keys[i][0])i++;
  const a=keys[Math.max(0,i-2)],b=keys[i-1],c=keys[i],d=keys[Math.min(keys.length-1,i+1)];
  const u=Math.max(0,Math.min(1,(t-b[0])/(c[0]-b[0])));
  // Interpolate each segment in phase so the tip still hits a prescribed
  // release between keys. Convert the incoming and outgoing derivatives
  // separately, including the knot at contact and its change of clock.
  const tail=Math.max(.001,duration-hit);
  hit=Math.max(.001,hit);
  const span=(c[0]-b[0])*(b[0]>=.5?tail:hit);
  const m=b===a?0:u*(1-u)*(1-u)*span/(seconds(c[0],hit,tail)-seconds(a[0],hit,tail));
  const n=c===d?0:u*u*(u-1)*span/(seconds(d[0],hit,tail)-seconds(b[0],hit,tail));
  const k=u*u*(3-2*u);
  for(let j=1;j<b.length;j++)
    out[j]=b[j]+k*(c[j]-b[j])+m*(c[j]-a[j])+n*(d[j]-b[j]);
}

const delta=new Quaternion(),tip=new Vector3();
/** The solved wrist, including offhand changes and elbow constraints.
 * Extrapolate the outgoing movement only during the first part of a
 * transition. The correction and its velocity both vanish before release. */
class Hand {
  constructor(){
    this.last=new Vector3();this.rotation=new Quaternion();
    this.speed=new Vector3();this.spin=new Vector3();
    this.start=new Vector3();this.from=new Quaternion();
    this.velocity=new Vector3();this.angular=new Vector3();
    this.tick=-2;this.valid=false;
  }
  record(j,tick,dt){
    if(this.tick===tick-1&&dt>.0001){
      this.speed.subVectors(j.p,this.last).multiplyScalar(1/dt);
      delta.copy(this.rotation).invert().premultiply(j.q);
      // Choose the shortest rotation even across a quaternion sign change.
      this.spin.set(delta.x,delta.y,delta.z).multiplyScalar((delta.w<0?-2:2)/dt);
    }else{
      this.speed.setScalar(0);this.spin.setScalar(0);
    }
    this.last.copy(j.p);this.rotation.copy(j.q);this.tick=tick;
  }
  take(tick){
    this.valid=this.tick===tick;
    if(!this.valid)return;
    this.start.copy(this.last);this.from.copy(this.rotation);
    this.velocity.copy(this.speed).clampLength(0,4.9);
    this.angular.copy(this.spin).clampLength(0,17);
  }
  bridge(position,rotation,w,t){
    if(!this.valid||!w)return;
    tip.copy(this.start).addScaledVector(this.velocity,t);
    position.lerp(tip,w);
    const h=t*.5,r=this.angular;
    delta.set(h*r.x,h*r.y,h*r.z,1).normalize().multiply(this.from);
    rotation.slerp(delta,w);
  }
}

export class HandTransfer {
  constructor(){
    this.r=new Hand();this.l=new Hand();
    this.time=this.span=this.weight=this.drift=0;
  }
  start(tick,duration){
    this.r.take(tick);this.l.take(tick);
    this.time=0;this.span=duration;
  }
  clear(){
    this.r.tick=this.l.tick=-2;
    this.weight=this.span=0;
  }
  advance(dt){
    if(!this.span)return;
    this.time+=dt;
    const u=Math.min(1,this.time/this.span);
    this.weight=(1-u)*(1-u)*(1+2*u);
    this.drift=this.time/(1+2*u);
    if(u===1)this.span=0;
  }
}

// A stagger propagates from the struck shoulder to the head, then to a
// recovery step. Save directions in world space so a pivot never turns
// an old impact into a blow from the opposite side.
const sat=x=>Math.min(1,Math.max(0,x));
function ramp(t){t=sat(t);return t*t*(3-2*t)}
function wave(t,start,peak,end){
  return t<peak?ramp((t-start)/(peak-start)):1-ramp((t-peak)/(end-peak));
}
export class Stagger {
  constructor(){
    this.hits=Array.from({length:3},()=>({age:1}));
    this.index=0;
    this.clear();
  }
  clear(){
    this.x=this.z=this.roll=this.lift=this.fold=this.slack=this.air=this.step=0;
    this.active=false;
    for(const h of this.hits)h.age=1;
  }
  add(dir,lift,power,foot){
    const h=this.hits[this.index];
    this.index=(this.index+1)%this.hits.length;
    h.age=0;h.x=Math.sin(dir);h.z=Math.cos(dir);
    h.lift=lift;h.power=Math.min(power/12,1.18);
    if(!this.active||this.step<.08||power>=12)this.foot=foot;
    this.active=true;
  }
  advance(dt,yaw,launched){
    if(!this.active)return;
    const s=Math.sin(yaw),c=Math.cos(yaw);
    let x=0,z=0,roll=0,lift=0,fold=0,slack=0,step=0;
    this.active=false;
    for(const h of this.hits){
      const t=h.age+=dt;
      if(t>=.475)continue;
      this.active=true;
      const p=h.power,dx=h.x*c-h.z*s,dz=h.z*c+h.x*s;
      const jolt=wave(t,0,.042,.166)*p;
      const release=wave(t,.037,.122,.291)*p;
      const absorb=wave(t,.046,.165,.432)*p;
      x+=dx*(jolt-.72*release);
      z+=dz*(jolt-.72*release);
      roll+=dx*(release-.32*absorb);
      lift+=h.lift*(jolt+.32*release);
      fold+=absorb*(.58-.39*dz-.27*h.lift);
      slack+=release;
      step=Math.max(step,wave(t,.042,.141,.233)*p*p);
    }
    this.x=Math.max(-1,Math.min(1,x));this.z=Math.max(-1,Math.min(1,z));
    this.roll=Math.max(-1,Math.min(1,roll));this.lift=Math.max(-1,Math.min(1,lift));
    this.fold=sat(fold);this.slack=sat(slack);this.step=sat(step);
    this.air+=(Number(!!launched)-this.air)*(1-Math.exp(-dt*(launched?20:13)));
    if(this.air>.001)this.active=true;
    else this.air=0;
  }
}
