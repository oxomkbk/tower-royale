/** Canyon-only overlay, above the ordinary run/attack mixer and below cloth.
 * Times are simulation seconds. Clip phases are normalized to the hand reaching
 * the strike plane in the root-motion-stripped UAL clips. */
import * as T from 'three';

const posePoint={
  slash1:.55, slash2:.446, slash3:.354, stab:.285, thrust:.182, smash:.354,
  throw:.267, cast:.038, castUp:.786, shoot:.014, shootult:.014, ult:.793, spin:.354
};
const styles={
  // Reach transfer, torso twist, recoil, weight against an incoming hit.
  lingxiao:[.18,.21,.14,.92], yueying:[.14,.39,.13,1.09],
  xingli:[.09,.16,.18,1.04], zhuguang:[.075,.15,.17,1],
  zhenyue:[.21,.28,.22,.77], lingxi:[.08,.19,.13,1.03],
  yanhuang:[.11,.26,.23,1], jianchen:[.16,.34,.17,.96],
  leisun:[.055,.087,.24,.93], xuanming:[.19,.31,.21,.82]
};
const bones=['spine_01','spine_03','thigh_l','thigh_r','calf_l','calf_r','upperarm_l','upperarm_r'];
const parentQ=new T.Quaternion(),rot=new T.Quaternion(),eu=new T.Euler();
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
function rotate(body,bone,x,y,z){
  // Rotate in the model's right/up/forward basis, independent of rig roll.
  parentQ.identity();
  for(let p=bone.parent;p&&p!==body;p=p.parent)parentQ.premultiply(p.quaternion);
  rot.setFromEuler(eu.set(x,y,z,'YXZ')).multiply(parentQ);
  bone.quaternion.premultiply(parentQ.invert().multiply(rot));
}
function recoil(t){
  if(t<.059)return 1-(1-t/.059)**3;
  if(t<.206)return 1-1.22*smooth((t-.059)/.147);
  return -.22*(1-smooth((t-.206)/.196));
}
function launch(h,kind,prep,duration,basic,now){
  const o=h.an.play(kind,duration);
  const peak=h.an.bow&&(kind==='shoot'||kind==='shootult')?.54:posePoint[kind];
  if(peak===undefined)return null;
  // The third cut already spins in the skeleton. Do not add a second
  // rotation around the root, which otherwise survives cancelled attacks.
  if(kind==='slash3'||kind==='spin')h.an.spinV=h.an.spin=0;
  o.a.setEffectiveTimeScale(0);
  return {o,kind,peak,basic,due:now+prep,prep,age:0,post:-1,
    range:!h.u.hero.melee||kind==='throw',hold:0,
    start:kind==='smash'||kind==='slash3'?.196:0,
    recovery:duration-prep,side:kind==='slash2'?-1:1};
}

export class CanyonMotion {
  constructor(h){
    this.h=h;
    this.style=styles[h.u.hero.id]||styles.jianchen;
    this.joints=bones.map(n=>h.m.b[n]);
    this.saved=this.joints.map(()=>new T.Quaternion());
    this.active=false;
    this.reset();
  }
  reset(){
    this.restore();
    this.action=this.impact=null;
    this.lastRelease=-Infinity;
    this.ultAt=-Infinity;
    this.finished=false;
    this.volley=0;this.lastBlade=null;
    this.h.m.gazeT=.75;
    this.h.m.mood=0;
  }
  attack(e,now){
    const h=this.h, kit=h.u.hero;
    const list=kit.melee?kit.atk:h.an.st.atk;
    h.an.combo=e.n||h.an.combo+1;
    const move=list[(h.an.combo-1)%list.length];
    this.stroke=move;
    const prep=Math.max(.045,e.w??(e.iv??.8)*.26);
    const duration=prep+Math.max(.175,Math.min(kit.melee?.395:.31,(e.iv??.8)-prep-.042));
    this.action=launch(h,move,prep,duration,true,now);
  }
  cast(e,now,kind,duration){
    if(e.slot===3){
      this.ultAt=now;this.finished=false;this.volley=0;this.lastBlade=null;
    }
    const prep=Math.min(duration-.14,Math.max(.06,e.t||.1));
    this.action=launch(this.h,kind,prep,duration,false,now);
  }
  cancel(){
    const a=this.action;
    if(!a)return;
    if(a.o.on)a.o.out=.078;
    this.action=null;
  }
  projectile(p,now){
    if(p.returnTo)return;
    if(p.vis==='ultsword'&&++this.volley===16)this.lastBlade=p;
    if(p.vis==='flysword')return;
    const a=this.action;
    if(a&&a.post<0&&a.basic===!!p.target)this.release(now);
  }
  release(now){
    const a=this.action;
    if(!a||a.post>=0)return;
    a.post=0;
    a.first=true;
    this.lastRelease=now;
  }
  // Only a confirmed melee hit compresses the attacking pose. Running,
  // projectiles, camera damping and the defender use unmodified frame time.
  connect(heavy,now){
    const a=this.action;
    if(!a||a.range||now-this.lastRelease>.081||a.connected)return;
    a.connected=true;
    a.hold=heavy?.046:.018;
    a.o.dur+=a.hold;
  }
  receive(x,z,power,heavy){
    const h=this.h,u=h.u;
    if(!u.alive||u.air||u.motion||h.dead)return;
    const scale=(u.shield>0||u.f?.unstop ? .58 : 1)*this.style[3];
    this.impact={x,z,t:0,weight:Math.min(1.3,power*scale*(heavy?1:.68))};
  }
  // Visual recognition of a last damaging beat. Prefer the combat log to
  // an arbitrary "ultimate active" timer: basic attacks and burns can overlap.
  finisher(e,t,now){
    const h=this.h,hero=h.u.hero;
    if(e.basic||this.finished||now-this.ultAt>6.6)return false;
    const hits=t.recent?.length?t.recent:t.deathRecap;
    const last=hero.skills?.[3]?.name;
    if(!last||!hits)return false;
    let match=false;
    for(let i=hits.length-1;i>=0&&hits[i].t>=now-.001;i--){
      const hit=hits[i];
      if(hit.id===h.u.id&&hit.skill===last&&hit.d===e.v){match=true;break;}
    }
    if(!match)return false;
    const dt=now-this.ultAt;
    switch(hero.id){
      case 'jianchen': if(!this.lastBlade?.hit?.has(t.id))return false;break;
      case 'yueying': if(dt<.88&&t.alive)return false;break;
      case 'xingli': if(dt<3.7)return false;break;
      case 'leisun': if(dt<5.72)return false;break;
      case 'xuanming': if(dt<4.41)return false;break;
      case 'yanhuang': if(this.area==='firefield'&&this.areaAt===now)return false;break;
    }
    this.finished=true;
    return true;
  }

  restore(){
    if(!this.active)return;
    for(let i=0;i<this.joints.length;i++)this.joints[i].quaternion.copy(this.saved[i]);
    this.h.m.body.position.set(0,0,0);
    this.active=false;
  }
  prepare(dt,now){
    this.restore();
    const h=this.h,u=h.u,a=this.action;
    if(this.impact){
      this.impact.t+=dt;
      if(this.impact.t>.402||u.motion||u.air||!u.alive)this.impact=null;
    }
    if(!a)return;
    if(!a.o.on||a.o.out<.1||h.dead){this.action=null;return;}
    if(a.post<0){
      if(a.basic&&!u.wind&&now<a.due-.001){this.cancel();return;}
      // A point-blank projectile may be removed in the same simulation tick.
      if(now>=a.due&&(!a.basic||!u.wind))this.release(now);
    }
    a.age+=dt;
    let frame;
    if(a.post<0){
      const u=clamp(a.age/a.prep);
      frame=a.start+(a.peak-a.start)*u*(.8+.2*u);
    }else{
      const advance=a.first?0:dt;
      a.first=false;
      a.post+=Math.max(0,advance-a.hold);
      a.hold=Math.max(0,a.hold-advance);
      const r=clamp(a.post/a.recovery);
      // Keep the contact plane for one frame, then carry the arm through.
      const follow=1-(1-r)**1.6;
      frame=a.peak+(.999-a.peak)*follow;
    }
    a.o.a.time=frame*a.o.a.getClip().duration;
  }

  pose(speed,calm){
    const h=this.h,u=h.u,m=h.m,body=m.body,a=this.action,b=this.impact;
    if((!a&&!b)||!u.alive||h.dead){
      m.gazeT=.75;m.mood=0;return;
    }
    for(let i=0;i<this.joints.length;i++)this.saved[i].copy(this.joints[i].quaternion);
    this.active=true;
    const [reach,twist,kick]=this.style;
    const gain=calm?.34:1;
    const feet=(u.motion||u.air||h.leap)?0:1-smooth(speed/3.2);
    let yaw=0,pitch=0,roll=0,knee=0,surge=0,side=0,effort=0;
    if(a){
      const before=a.post<0;
      const phase=before?clamp(a.age/a.prep):1;
      const load=before?Math.sin(Math.PI*phase):0;
      const drive=before?smooth((phase-.54)/.46):1-smooth(a.post/a.recovery);
      const hand=before?0:recoil(a.post);
      const weight=a.kind==='smash'||a.kind==='slash3'?1.18:1;
      effort=Math.max(load,drive);
      yaw=a.side*twist*(drive*.6-load);
      if(a.range){
        pitch=.085*drive-kick*hand;
        roll=.043*a.side*(load-hand);
        surge=reach*(drive-.83*hand);
        knee=.13*load+.16*Math.max(0,hand);
        const aim=(drive*.1-.12*hand)*gain;
        rotate(body,this.joints[6],aim,-aim*.23,0);
        rotate(body,this.joints[7],aim,aim*.27,0);
      }else{
        pitch=.156*drive*weight-.083*load-(a.connected?.13*hand:0);
        roll=a.side*(.077*load-.045*drive);
        surge=reach*(drive-.42*load);
        knee=weight*(.192*load+.121*drive);
      }
    }
    if(b){
      const fx=Math.sin(h.dir),fz=Math.cos(h.dir);
      const p=recoil(b.t)*b.weight;
      const front=(b.x*fx+b.z*fz)*p,lateral=(b.x*fz-b.z*fx)*p;
      pitch+=.29*front;roll-=.304*lateral;yaw+=.119*lateral;
      surge+=.105*front;side+=.108*lateral;
      knee+=.333*Math.max(0,p);
      effort=Math.max(effort,Math.abs(p));
    }
    const fold=Math.min(.368,knee)*feet*gain;
    if(fold>.002){
      // Counter-rotate shins as the pelvis drops. Do not scale the avatar.
      for(let i=2;i<4;i++){
        rotate(body,this.joints[i],-fold,0,0);
        rotate(body,this.joints[i+2],2*fold,0,0);
      }
    }
    body.position.set(side*feet*gain,-.84*body.scale.y*(1-Math.cos(fold)),surge*feet*gain);
    for(let i=0;i<2;i++){
      const g=gain*(i?.43:.57);
      rotate(body,this.joints[i],pitch*g,yaw*g,roll*g);
    }
    m.gazeT=.75-.44*effort;
    m.mood=clamp(effort*.78);
  }
}
