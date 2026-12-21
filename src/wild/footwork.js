/** Authoritative movement curves. Sample displacement over a fixed tick so
 * the footwork finishes at the same distance even for a partial last tick. */
export const dodgeTime=.215;
const curve=t=>t*(.58+t*(1.7-1.28*t));
const ease=t=>t*t*(3-2*t);
export function dodgeSpeed(u,dt){
  const duration=u.shadowStep?.22:dodgeTime;
  const end=Math.min(1,1-(u.dash-dt)/duration),start=Math.max(0,1-u.dash/duration);
  const path=u.shadowStep?ease:curve;
  return (u.shadowStep?8:4.1)*(path(end)-path(start))/dt;
}

const lengths=[0,.36,.4,.5,.70], contacts=[0,.13,.15,.2,.27];
const steps=[0,.95,.75,1,1.48];
const facing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const limit=(v,k)=>Math.max(-k,Math.min(k,v));
const gap=(u,v)=>dist(u,v)-(v.boss?3.12:v.kind==='golem'?2.28:1.95);

export function beginCut(s,u,a,yaw){
  const returning=u.focusTime>.18&&!u.air;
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
  u.counter=!!(returning&&pick);
  u.combo=!u.counter&&u.chain&&!u.air?u.combo%4+1:1;
  u.chain=1.08;u.locked=true;
  u.attackCD=u.counter?.405:lengths[u.combo];
  u.windup=u.prep=u.counter?.175:contacts[u.combo];
  u.beat=u.attackCD*.88;
  u.slashYaw=u.yaw=u.counter?facing(u,pick):yaw;
  u.cutTarget=pick;
  const reach=u.counter?2.85:steps[u.combo];
  u.stepIn=!pick||u.air?0:Math.max(0,Math.min(gap(u,pick),u.counter?Infinity:room,reach));
  s.emit('swing',u,{combo:u.combo,windup:u.windup,duration:u.attackCD,counter:u.counter});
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
  if(u.windup){
    u.windup=0;u.chain=0;u.attackCD=Math.min(u.attackCD,.18);
  }
  u.counter=false;u.beat=0;u.stepIn=0;u.cutTarget=null;u.followTime=0;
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
