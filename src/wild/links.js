/** Every X can earn a second, directional action. It consumes stamina once
 * and never restarts the original cooldown. All distances are world metres. */
import {segDist} from '../sim/map.js';
import {resolveWalls} from '../sim/nav.js';
import {chargeEdge} from './chime.js';
import {takeWeave} from './exchange.js';

export const linkWindow=2.25,linkCost=12;
export const tunedNames={
  jianchen:'剑轮',yueying:'月隐',lingxiao:'贯龙',zhuguang:'五羽',zhenyue:'断岳',leisun:'连霆'
};
export const tunedLink=(s,u)=>u.linkTime>0&&(u.linkTuned||s.time<u.resonantUntil);
// Prediction and contact must agree about the outer edge of a powered X.
export const lanceReach=f=>f.tuned?6.2:3.52;
export const sweepRadius=(f,hammer)=>hammer?(f.tuned?5:4):(f.tuned?4.36:3.32);
export const links={
  jianchen:{name:'踏剑',duration:.33,lift:.34,detail:'斜步进身，横斩积一层鸣刃'},
  yueying:{name:'回影',duration:.32,lift:.18,detail:'沿原路折返，斩过沿途敌人'},
  lingxiao:{name:'穿云',duration:.36,lift:.28,detail:'突进直刺，挑起枪尖前的敌人'},
  zhuguang:{name:'退羽',duration:.39,lift:1.16,detail:'后跳或侧跃，射出三支扇形箭'},
  zhenyue:{name:'裂岩',duration:.42,lift:.49,detail:'踏步抡锤，震击周围并回甲'},
  leisun:{name:'弧闪',duration:.32,lift:.34,detail:'侧闪放电，最多连锁三个目标'}
};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pos=p=>({x:p.x,y:p.y,z:p.z});
const face=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);

export function armLink(u,start,target,chain=0,weave=false){
  u.linkChain=chain;
  u.linkTuned=weave;
  u.linkTime=linkWindow;u.linkTarget=target;u.linkOrigin=start;
}
export function clearLink(u){
  u.linkTuned=false;
  u.linkTime=u.linkChain=0;u.linkTarget=u.linkOrigin=null;
}
export const linkReady=u=>u.linkTime>0&&!u.air&&!u.stun&&!u.dash&&!u.diving&&
  !u.flow&&!u.windup&&!u.casting&&!u.hook&&!u.dead&&u.stamina>=linkCost;

// Trace a shallow curved path at cast time, including the height of the
// current terrace. Clip it at cover and at ledges before placing a warning.
// Movement and the telegraph then sample the very same points.
export function traceStep(s,u,yaw,forward,sideways,bow,lift,duration,side,opening=false){
  const start=pos(u),road=[start],sn=Math.sin(yaw),cs=Math.cos(yaw);
  const n=Math.max(2,Math.ceil((Math.hypot(forward,sideways)+2*Math.abs(bow))/.19));
  const deck=s.peaks.find(p=>Math.abs(p.y-u.y)<.23&&dist(u,p)<p.r+.02);
  for(let i=1;i<=n;i++){
    const f=i/n,r=sideways*f+Math.sin(f*Math.PI)*bow;
    const x=start.x+sn*forward*f+cs*r,z=start.z+cs*forward*f-sn*r;
    if(Math.max(Math.abs(x),Math.abs(z))>67.4)break;
    const p={x,z,y:deck?deck.y:s.floor(x,z)};
    if(deck&&dist(p,deck)>deck.r-.08)break;
    if(Math.abs(p.y-road[road.length-1].y)>.52)break;
    if(p.y<2.65||!deck)resolveWalls(p,.46);
    if(Math.hypot(x-p.x,z-p.z)>.055||s.solid(x,p.y+1.05,z,.36)||
       s.solid(x,p.y+1.25+lift,z,.22))break;
    road.push(p);
  }
  const to=road[road.length-1];
  return {start,to,road,yaw,duration,side,lift,opening,time:0,tick:s.tick,done:false};
}

export function launchStep(u,f){
  u.flow=f;u.casting=f.duration;u.sprinting=u.aim=u.guard=u.glide=false;
  u.runX=u.runZ=u.speed=u.knockX=u.knockZ=u.vy=u.beat=u.stepIn=0;
  u.attackCD=Math.max(u.attackCD,f.duration+.055);
  u.counter=false;u.yaw=f.yaw;
}

export function followArt(s,u,a){
  const hero=u.hero,style=links[hero];
  if(!style||!linkReady(u))return false;
  const v=a.target&&!a.target.dead&&s.clear(u,a.target)?a.target:
    u.linkTarget&&!u.linkTarget.dead&&s.clear(u,u.linkTarget)?u.linkTarget:null;
  const yaw=v?face(u,v):a.yaw??u.yaw;
  const offset=(a.dx||0)*Math.cos(yaw)-(a.dz||0)*Math.sin(yaw);
  const side=Math.abs(offset)>.24?Math.sign(offset):u.lastSide===1?-1:1;
  const room=v?Math.max(0,dist(u,v)-(v.boss?3.15:1.74)):6;
  let run,strafe=0,arc=0,angle=yaw;
  switch(hero){
    case 'jianchen':
      run=Math.min(4.8,room);strafe=side*(run<1.6?1.53:.78);arc=side*.49;break;
    case 'lingxiao':
      run=Math.min(3.6,room);strafe=side*.73;arc=side*.22;break;
    case 'yueying':
      angle=face(u,u.linkOrigin);run=Math.min(8,dist(u,u.linkOrigin));break;
    case 'zhuguang':
      run=Math.abs(offset)>.45?-1.36:-3.52;strafe=side*(run< -2?1.28:3.28);break;
    case 'zhenyue':
      run=Math.min(2.5,room);strafe=side*1.04;arc=side*.42;break;
    case 'leisun':
      run=v&&dist(u,v)<5?-1.45:.36;strafe=side*4.14;arc=-side*.33;break;
  }
  const f=traceStep(s,u,angle,run,strafe,arc,style.lift,style.duration,side);
  f.target=v;
  // A clean weapon → X confirm or a recent chime changes the geometry
  // of the recast. Claim it exactly once, only after a valid second input.
  f.tuned=tunedLink(s,u);
  if(f.tuned)u.resonantUntil=0;
  if(f.tuned&&hero==='yueying')u.immune=Math.max(u.immune,.19);
  // Carry the cut only across a prompt recast aimed at the same opponent.
  // The release below must still connect, before the next cut is earned.
  f.chain=v===u.linkTarget&&u.linkTime>linkWindow-.85?u.linkChain:0;
  const last=u.lastClash;
  if(v&&v===u.linkTarget&&last?.target===v&&last.combo&&last.combo<4&&u.chain&&
     last.combo===u.combo&&takeWeave(s,u)){
    f.chain=last.combo;f.weave=v;
  }
  u.lastSide=side;
  clearLink(u);s.spend(u,linkCost);
  u.chain=0;u.followTime=0;
  launchStep(u,f);
  s.emit('flow',u,{to:f.to,start:f.start,yaw:angle,duration:f.duration,side,tuned:f.tuned});
  return true;
}

function discharge(s,u,target,tuned){
  const chain=[],points=[];
  let p=u;
  while(chain.length<(tuned?5:3)){
    let best=null,near=chain.length?5.5:18;
    for(const v of s.targets){
      if(v===u||v.dead||chain.includes(v)||Math.abs(v.y-p.y)>3)continue;
      const gap=dist(p,v);
      if(gap>near||!s.clear(p,v))continue;
      if(!chain.length&&v!==target&&Math.cos(face(u,v)-u.yaw)<.23)continue;
      near=gap;best=v;
      if(!chain.length&&v===target)break;
    }
    if(!best)break;
    chain.push(best);points.push(pos(best));
    const before=best.hp+best.armor;
    s.hurt(u,best,Math.max(12,43-9*points.length),false,true,0,p);
    if(best.hp+best.armor>=before||best.guard)break;
    if(best.hero)s.spend(best,10);
    p=best;
  }
  return points;
}
function release(s,u,f){
  const hero=u.hero,moon=hero==='yueying',lance=hero==='lingxiao',hammer=hero==='zhenyue';
  const v=f.target&&!f.target.dead&&s.clear(u,f.target)?f.target:null;
  const yaw=moon?f.yaw:v?face(u,v):f.yaw;
  let hit=null,points,pitch;
  u.yaw=yaw;
  if(hero==='zhuguang'){
    pitch=v?Math.atan2(v.y+(v.boss?1.85:v.hitHeight??1.06)-u.y-1.24,dist(u,v)):u.pitch;
    const struck=new Set();
    for(const a of (f.tuned?[-.38,-.19,0,.19,.38]:[-.19,0,.19]))s.shoot(u,yaw+a,pitch,struck);
  }else if(hero==='leisun'){
    points=discharge(s,u,v,f.tuned);
  }else{
    const length=lanceReach(f);
    const tipX=u.x+Math.sin(yaw)*length,tipZ=u.z+Math.cos(yaw)*length;
    const radius=sweepRadius(f,hammer);
    for(const foe of s.targets){
      if(foe===u||foe.dead||Math.abs(foe.y-u.y)>2.4||!s.clear(u,foe))continue;
      const size=foe.boss?1.25:0;
      if(moon){
        if(segDist(foe.x,foe.z,f.start.x,f.start.z,u.x,u.z)>2+size)continue;
      }else if(lance){
        if(segDist(foe.x,foe.z,f.start.x,f.start.z,tipX,tipZ)>1.23+size)continue;
      }else if(dist(u,foe)>radius+size||
        (!hammer&&!f.tuned&&Math.cos(face(u,foe)-yaw)<-.18))continue;
      const hp=foe.hp+foe.armor;
      s.hurt(u,foe,hammer?42:lance?39:moon?37:35,hammer||lance,false,0,moon?f.start:u,1,f);
      if(u.stun)break;
      if(foe.hp+foe.armor>=hp||foe.guard)continue;
      if(hammer&&f.tuned&&foe.hero)s.spend(foe,18);
      hit=foe;
      if(f.chain&&foe===v&&!foe.dead){
        u.combo=f.chain;u.chain=.81;u.bridge=foe;
      }
      if(lance&&!foe.dead&&foe.hero&&!foe.brace&&!foe.hook){
        foe.vy=5.65;foe.air=true;foe.stun=Math.max(.34,foe.stun);
      }
    }
    if(hit&&hammer)u.armor=Math.min(100,u.armor+30);
    if(hit&&hero==='jianchen')chargeEdge(s,u,hit);
  }
  s.emit('flowHit',u,{yaw,pitch,start:f.start,side:f.side,target:hit,points,tuned:f.tuned});
}

export function advanceStep(s,u,dt){
  const f=u.flow;
  if(u.stun){
    u.flow=null;u.casting=0;u.runX=u.runZ=0;
    return false;
  }
  if(s.tick===f.tick)return true;
  f.time=Math.min(f.duration,f.time+dt);
  const t=f.time/f.duration,d=t*t*(3-2*t)*(f.road.length-1);
  const i=Math.min(Math.floor(d),f.road.length-1),k=d-i;
  const a=f.road[i],b=f.road[i+1]||a;
  const x=a.x+(b.x-a.x)*k,z=a.z+(b.z-a.z)*k;
  u.runX=(x-u.x)/dt;u.runZ=(z-u.z)/dt;
  u.speed=Math.hypot(u.runX,u.runZ);
  u.x=x;u.z=z;u.y=a.y+(b.y-a.y)*k+f.lift*4*t*(1-t);
  if(t>=1){
    f.done=true;u.flow=null;u.casting=0;
    u.runX=u.runZ=u.speed=0;
    if(!f.opening)release(s,u,f);
  }
  return true;
}
