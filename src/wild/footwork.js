/** Authoritative movement curves. Sample displacement over a fixed tick so
 * the footwork finishes at the same distance even for a partial last tick. */
import {replies} from './exchange.js';
export const dodgeTime=.215;
const curve=t=>t*(.58+t*(1.7-1.28*t));
const ease=t=>t*t*(3-2*t);
export function dodgeSpeed(u,dt){
  const duration=u.shadowStep?.22:dodgeTime;
  const end=Math.min(1,1-(u.dash-dt)/duration),start=Math.max(0,1-u.dash/duration);
  const path=u.shadowStep?ease:curve;
  return (u.shadowStep?8:4.1)*(path(end)-path(start))/dt;
}

// Recovery, contact, lead step, reach, damage and movement during a cut.
// Keep hit timing on the same clock as the upper-body animation.
const profile=(duration,windup,step,reach,damage,pace)=>({duration,windup,step,reach,damage,pace});
const kits={
  jianchen:profile([.36,.40,.50,.70],[.13,.15,.20,.27],[.95,.75,1,1.48],[3.45,3.45,3.95,3.95],[25,29,42,61],.76),
  yueying: profile([.30,.32,.44,.58],[.11,.12,.16,.23],[1.1,1.03,1.2,1.4],[3.23,3.28,3.54,3.63],[21,24,36,52],.92),
  lingxiao:profile([.39,.44,.54,.73],[.15,.17,.225,.29],[1.22,.77,1.12,1.55],[3.85,3.76,4.2,4.42],[26,31,42,58],.73),
  zhuguang:profile([.34,.37,.47,.61],[.12,.14,.17,.24],[.88,.85,1.02,1.35],[3.31,3.35,3.68,3.78],[22,25,36,51],.85),
  zhenyue: profile([.46,.49,.61,.78],[.19,.21,.27,.32],[.93,.72,1.14,1.48],[3.5,3.53,4.06,4.12],[31,36,51,68],.61),
  leisun:  profile([.31,.36,.46,.63],[.12,.135,.18,.25],[1,.94,1.08,1.37],[3.35,3.42,3.73,3.8],[22,26,35,52],.88)
};
export const weapon=hero=>kits[hero]||kits.jianchen;
const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const limit=(v,k)=>Math.max(-k,Math.min(k,v));
const gap=(u,v)=>dist(u,v)-(v.boss?3.12:v.kind==='golem'?2.28:
  u.hero==='lingxiao'?2.52:u.hero==='yueying'?1.71:1.95);

export function beginCut(s,u,a,yaw,reply=false,pursuit=false){
  const riposte=reply?replies[u.hero]:null;
  const returning=!reply&&u.focusTime>.18&&!u.air;
  let pick=null,score=Infinity,room=Infinity;
  for(const v of s.targets){
    if(v===u||v.dead||Math.abs(v.y-u.y)>2)continue;
    const d=dist(u,v),off=Math.abs(wrap(facing(u,v)-yaw));
    const marked=returning&&v.id===u.evadedId&&!a.locked;
    if(d>(returning?6.1:5.3)||(!marked&&off>.77)||!s.clear(u,v))continue;
    const rank=marked?-2:a.target===v?-1:d+off*2.5;
    if(rank<score){pick=v;score=rank}
    if(off<.56)room=Math.min(room,gap(u,v));
  }
  u.replyCut=reply?u.riposteTarget:null;
  u.pursuitCut=pursuit?u.openTarget:null;
  if(pursuit)pick=u.pursuitCut;
  u.openTime=0;u.openTarget=null;
  if(reply){pick=u.replyCut;u.riposteTime=0;u.riposteTarget=null}
  u.counter=!!(returning&&pick);
  if(u.bridge&&u.bridge!==pick)u.chain=0;
  u.bridge=null;u.linkChain=0;
  u.combo=!pursuit&&!reply&&!u.counter&&u.chain&&!u.air?u.combo%4+1:1;
  u.chain=1.08;u.locked=true;
  const {duration,windup,step}=weapon(u.hero),i=u.combo-1;
  u.attackCD=riposte?.recover??(u.counter?.405:pursuit?duration[i]*.82:duration[i]);
  u.windup=u.prep=riposte?.wind??(u.counter?.175:pursuit?windup[i]*.81:windup[i]);
  u.beat=u.attackCD*.88;
  u.slashYaw=u.yaw=u.counter||reply?facing(u,pick):yaw;
  u.cutTarget=pick;
  const reach=riposte?.step??(u.counter?2.85:pursuit?2.12:step[i]);
  const back=(a.dx||0)*Math.sin(u.yaw)+(a.dz||0)*Math.cos(u.yaw);
  u.stepIn=!pick||u.air?0:Math.max(0,Math.min(gap(u,pick),u.counter?Infinity:room,reach));
  if(!pursuit&&!reply&&!u.counter&&back<-.48)u.stepIn*=.26;
  s.emit('swing',u,{combo:u.combo,windup:u.windup,duration:u.attackCD,counter:u.counter,riposte:reply,pursuit});
}

// Steer early in the load, then commit the blade. A roll at contact can
// actually beat the swing. Never snap the player or the camera to a new foe.
export function cutStep(s,u,dt){
  if(!u.windup||u.stun)return 0;
  const start=1-u.windup/u.prep,end=Math.min(1,start+dt/u.prep);
  const foe=u.cutTarget;
  if(!foe||foe.dead||Math.abs(u.y-foe.y)>2)return 0;
  if(start<.7){
    const delta=wrap(facing(u,foe)-u.slashYaw);
    if(Math.abs(delta)<1.08){
      const rate=(u.counter?5.2:3.6)*(1-ease(start/.7));
      u.yaw=u.slashYaw+=limit(delta,rate*dt);
    }
  }
  if(!u.stepIn||!s.clear(u,foe))return 0;
  const room=Math.max(0,gap(u,foe)+.04);
  return Math.min(room,(ease(end)-ease(start))*u.stepIn)/dt;
}

export function startEvade(s,u,a,yaw){
  u.linkChain=0;
  if(u.bridge){u.bridge=null;u.chain=0}
  if(u.windup){
    u.windup=0;u.chain=0;u.attackCD=Math.min(u.attackCD,.18);
  }
  u.counter=false;u.beat=0;u.stepIn=0;u.cutTarget=u.replyCut=u.pursuitCut=null;u.followTime=0;
  const travel=a.dx||a.dz?Math.atan2(a.dx||0,a.dz||0):yaw;
  u.yaw=yaw;u.aim=false;u.guard=false;u.shadowStep=false;u.evaded=false;
  u.dash=dodgeTime;u.immune=Math.max(.27,u.immune);u.dashCD=u.hero==='yueying'?.66:1.1;
  u.dashX=Math.sin(travel);u.dashZ=Math.cos(travel);
  s.spend(u,22);s.emit('dash',u);
}

/** A jump tapped after a clean launcher converts the hop into a short
 * pursuit. Snapshot the landing vector once, then allow the target to evade. */
export function fallingStar(s,u){
  const target=u.followTarget,angle=target?facing(u,target):u.yaw;
  const reach=target&&s.clear(u,target)?Math.min(2.35,Math.max(0,dist(u,target)-1.26)):0;
  u.followTime=0;u.chain=0;u.beat=0;u.guard=u.aim=u.glide=false;
  u.diving=true;u.vault=.255;u.vy=6.6;u.attackCD=.48;
  u.vaultX=Math.sin(angle)*reach;u.vaultZ=Math.cos(angle)*reach;
  u.runX=u.runZ=0;u.yaw=angle;
  s.spend(u,16);
  s.emit('plunge',u,{followup:true});
}
export function pursue(u,dt){
  const start=1-u.vault/.255;
  u.vault=Math.max(0,u.vault-dt);
  const k=ease(1-u.vault/.255)-ease(start);
  u.x+=u.vaultX*k;u.z+=u.vaultZ*k;
  if(!u.vault)u.vy=-10;
}
