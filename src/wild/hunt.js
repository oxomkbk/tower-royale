/** Optional open-world encounters. The camps are deliberately outside the
 * sacred route, and never participate in the last-survivor count. */
import {resolveWalls,clampWalkable} from '../sim/nav.js';
import {segDist} from '../sim/map.js';
const clans={
  wolf:{name:'霜月狼',color:'#8de6ff',hp:185,chase:4.2,reach:6.9,r:1.34,wind:.85,damage:28,range:9,reward:'第四斩命中 · 绝技冷却减 2 秒'},
  golem:{name:'玄岩守卫',color:'#ffad50',hp:330,chase:2.6,reach:4,r:4.15,wind:1.25,damage:52,range:9,reward:'生命上限 +30'},
  bird:{name:'青鸾',color:'#70ffd9',hp:208,chase:3.4,reach:10,r:2.6,wind:1.12,damage:31,range:11,reward:'空中可再跳一次'}
};
const sites=[['wolf',-42,20],['golem',-20,42],['bird',-40,2],['wolf',20,-42],['golem',42,-20],['bird',40,-2]];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const toward=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
const decay=(k,dt)=>Math.max(k-dt,0);

export function prepareHunt(s){
  s.boons=new Set();
  s.guide=0;
  s.beasts=s.free?sites.map(([kind,x,z],i)=>{
    const def=clans[kind],hp=Math.round(def.hp*({novice:.77,hard:1.32}[s.difficulty]||1));
    return {beast:true,kind,id:-10-i,x,y:s.floor(x,z),z,home:{x,z},yaw:face({x,z},{x:0,z:0}),speed:0,
      hp,maxHp:hp,dead:false,deadTime:0,armor:0,stun:0,immune:0,windup:0,cast:null,combat:0,damage:0,edge:0,
      vx:0,vz:0,name:def.name,color:def.color,next:1,mode:'roam',timer:0,hitHeight:kind==='bird'?1.58:kind==='wolf'?.95:1.4,
      size:kind==='golem'?1.05:.78};
  }):[];
  s.winds={active:false,complete:false,index:0,elapsed:0,best:0,launch:{x:-19,z:13,y:s.floor(-19,13),color:'#7dfae3',name:'逐风起点'},
    gates:[[-20.8,9.4,6],[-23.5,10,-4],[-21,11,-14],[-26,11,-24],[-31,10,-33]].map(([x,y,z],i)=>
      ({x,y,z,color:'#99fff1',name:'风环 '+(i+1)+'/5',gate:true}))};
}
export function nearestPrey(s){
  let best=null,cost=Infinity;
  for(const v of s.beasts){
    if(v.dead)continue;
    const rank=dist(s.me,v)+(s.boons.has(v.kind)?165:0);
    if(rank<cost){best=v;cost=rank}
  }
  return best;
}
export function cycleRoute(s){
  if(!s.free||s.boss&&!s.boss.dead||s.winds.active)return;
  do{s.guide=(s.guide+1)%3}while(s.guide===1&&!nearestPrey(s));
  s.emit('guide',s.me);
}
export function resetAir(s){
  const w=s.winds;w.active=false;w.index=0;w.elapsed=0;
}
function course(s,m,dt){
  const w=s.winds;
  if(!w.active)return;
  w.elapsed+=dt;
  if(!m.air||m.dead||w.elapsed>22){
    resetAir(s);s.emit('missed',m);return;
  }
  const p=w.gates[w.index];
  if(dist(m,p)>2.44||Math.abs(m.y+1-p.y)>2.45)return;
  w.index++;m.stamina=100;
  if(w.index===w.gates.length){
    w.active=false;w.complete=true;w.best=Math.min(w.best||Infinity,w.elapsed);
    s.emit('windWin',m,{time:w.elapsed,best:w.best});s.guide=0;
  }else{
    const desired=w.gates[w.index].y-1;
    m.vy=Math.max(m.vy,Math.min(12,Math.max(4,8.52+(desired-m.y)*1.92)));
    s.emit('gate',m,{index:w.index});
  }
}
export function hurtBeast(s,u,v,raw,heavy,arrow,combo,charge=1,flags){
  const damage=Math.round(raw*(1+u.edge*.12)*(v.stun?1.24:1));
  u.damage+=Math.min(damage,v.hp);
  v.hp=Math.max(0,v.hp-damage);
  s.gain(u,damage*.42*charge);u.combat=v.combat=5;
  if(heavy&&!v.cast&&!v.stun&&v.kind!=='golem')v.stun=.29;
  s.emit('hit',u,{target:v,x:v.x,y:v.y+v.hitHeight,z:v.z,damage,heavy,arrow,combo,...flags});
  if(v.hp)return;
  v.dead=true;v.cast=null;v.windup=0;
  if(u===s.me&&!u.dead){
    const fresh=!s.boons.has(v.kind);
    s.boons.add(v.kind);
    if(fresh&&v.kind==='golem')u.maxHp+=30;
    u.hp=Math.min(u.maxHp,u.hp+Math.round(u.maxHp*.25));u.energy=100;
    s.drop(v.x,v.z,'heal',v.y);
    s.emit('tame',u,{prey:v,fresh,reward:fresh?clans[v.kind].reward:'剑气已满 · 回复气血'});
    if(!nearestPrey(s)&&s.guide===1)s.guide=0;
  }
  s.emit('death',v,{killer:u});
}
function start(s,b,m,def){
  const kind=b.kind;
  b.yaw=face(b,m);
  const end=kind==='wolf'?clampWalkable(m.x+Math.sin(b.yaw)*.7,m.z+Math.cos(b.yaw)*.7):kind==='bird'?m:b;
  const c={kind,fromX:b.x,fromZ:b.z,x:end.x,y:s.floor(end.x,end.z),z:end.z,r:def.r,duration:def.wind};
  b.windup=c.duration;b.cast=c;
  s.emit('prowl',b,{cast:c});
}
function cast(s,b,m,dt,def){
  const c=b.cast;
  b.windup=decay(b.windup,dt);
  if(c.kind==='wolf'&&b.windup<.18){
    const t=1-b.windup/.18;
    b.x=c.fromX+(c.x-c.fromX)*t;b.z=c.fromZ+(c.z-c.fromZ)*t;
    resolveWalls(b,.57);
  }
  if(b.windup>0)return;
  b.next=b.kind==='wolf'?1.54:1.93;b.cast=null;
  s.emit('maul',b,{cast:c});
  const gap=b.kind==='wolf'?segDist(m.x,m.z,c.fromX,c.fromZ,c.x,c.z):dist(c,m);
  if(gap>c.r||m.y>c.y+(b.kind==='bird'?7:1.12)||!s.clear(b,m))return;
  // Test guard against the approach, even when the wolf has passed its target.
  s.hurt(b,m,def.damage*({novice:.64,hard:1.31}[s.difficulty]||1),b.kind==='golem',false,0,
    b.kind==='wolf'?{x:c.fromX,z:c.fromZ}:b);
  if(b.stun)b.stun=1.45;
}
function hunt(s,b,m,dt){
  const def=clans[b.kind],home=b.home,d=dist(b,m),out=dist(home,b);
  b.next=decay(b.next,dt);b.combat=decay(b.combat,dt);b.stun=decay(b.stun,dt);
  const peace=m.dead||s.winds.active||s.boss&&!s.boss.dead||s.alive>1;
  if(peace&&b.cast){b.cast=null;b.windup=0}
  if(b.cast){cast(s,b,m,dt,def);return}
  if(b.stun)return;
  if(peace||out>12||dist(home,m)>14)b.mode='return';
  else if(b.mode==='return'&&out<1.6)b.mode='roam';
  if(!peace&&b.mode==='roam'&&(b.combat||d<def.range&&Math.abs(m.y-b.y)<3.2&&s.clear(b,m))){
    b.mode='chase';b.next=.65;s.emit('aggro',b);
  }
  let yaw=face(b,home),speed=0;
  if(b.mode==='chase'){
    yaw=face(b,m);
    if(d<def.reach&&!b.next&&s.clear(b,m)){start(s,b,m,def);return}
    speed=d>def.reach*.76?def.chase:0;
    if(!speed&&d>2.35&&b.kind!=='golem')speed=1.2;
    if(speed&&d<=def.reach*.76)yaw+=Math.sin(.95*s.time+b.id)>0?1.4:-1.4;
  }else{
    if(!b.combat)b.hp=Math.min(b.maxHp,b.hp+dt*11);
    if(b.mode==='return'){speed=out>1?4:0}
    else{
      const t=s.time*.37+b.id*2;
      const x=home.x+Math.cos(t)*2.12,z=home.z+Math.sin(t)*1.87;
      yaw=Math.atan2(x-b.x,z-b.z);speed=Math.min(.85,Math.hypot(x-b.x,z-b.z));
    }
  }
  b.yaw=toward(b.yaw,yaw,dt*(b.mode==='chase'?9:4));
  if(speed){
    b.x+=Math.sin(yaw)*speed*dt;b.z+=Math.cos(yaw)*speed*dt;
    resolveWalls(b,.61);
  }
  if(d<1.45&&Math.abs(m.y-b.y)<1.4&&!m.hook&&!m.dash){
    const q=face(m,b);b.x=m.x+Math.sin(q)*1.45;b.z=m.z+Math.cos(q)*1.45;
    resolveWalls(b,.61);
  }
}
export function wilderness(s,dt){
  const m=s.me;
  course(s,m,dt);
  for(const b of s.beasts){
    if(b.dead){b.deadTime+=dt;continue}
    if(!b.cast&&!b.combat&&b.mode==='roam'&&dist(b,m)>36){b.speed=b.vx=b.vz=0;continue}
    const x=b.x,z=b.z;
    hunt(s,b,m,dt);b.y=s.floor(b.x,b.z);
    b.vx=(b.x-x)/dt;b.vz=(b.z-z)/dt;
    b.speed=Math.min(9,Math.hypot(b.vx,b.vz));
  }
}
