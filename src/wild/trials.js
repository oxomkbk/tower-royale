/** Adventure goals, storm supply drops and the shrine encounter. Fixed-step only. */
import {segDist} from '../sim/map.js';
import {resolveWalls} from '../sim/nav.js';
import {nearestPrey} from './hunt.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const seals=[
  ['曜阳',-9.6,9.6,'#ffbd55','获得灵甲'],
  ['风月',-25,5,'#60fadc','飞索冷却减半'],
  ['星莲',15.5,15.5,'#e4a8ff','强化武器']
];
const currents=[[-19,13],[-10,22],[-40,2],[-32,-28],[27,30],[40,-2],[6,-14],[20,-26],[54,-34],[-50,47]];
const deliveries=[[-7,7],[15.5,15.5],[9,-9],[0,0]];
export const attacks={slam:'撼地',breath:'焚川',meteor:'落星'};
export function prepare(s){
  s.seals=seals.map(([name,x,z,color,reward],id)=>({id,name,x,z,y:id===1?(s.peaks.find(p=>p.x===x&&p.z===z)?.y??5.35):s.floor(x,z),color,reward,lit:false}));
  s.altar={x:0,y:s.floor(0,0),z:0,name:'唤龙台',color:'#ffdf82',ready:false};
  s.boss=null;s.souls=0;
  s.updrafts=currents.map(([x,z])=>({x,z,y:s.floor(x,z),r:1.85}));
  s.delivery=null;s.arrival=17;s.wave=0;
}
export function supply(s){
  if(s.wave<deliveries.length&&s.time>=s.arrival){
    const [x,z]=deliveries[s.wave++];
    s.arrival+=46;
    s.delivery={x,z,y:s.floor(x,z),remaining:4.5,available:false,name:'天赐宝匣',color:'#ffd464'};
    s.emit('incoming',s.me,{...s.delivery});
  }
  const d=s.delivery;if(!d)return;
  if(!d.available){
    d.remaining=Math.max(0,d.remaining-1/60);
    if(!d.remaining){d.available=true;s.emit('arrived',s.me,{...d})}
  }
  if(distance(s.zone,d)>s.zone.r+4)s.delivery=null;
}
export function takeDelivery(s,u){
  const d=s.delivery;
  if(!d?.available||distance(u,d)>2.85||Math.abs(u.y-d.y)>1.8)return false;
  s.delivery=null;u.looted++;u.armor=100;u.energy=100;u.edge=Math.min(3,u.edge+1);u.flasks++;
  s.emit('cache',u);return true;
}

export function goal(s){
  if(!s.free)return s.delivery;
  if(s.boss&&!s.boss.dead)return s.boss;
  if(s.guide===2)return s.winds.active?s.winds.gates[s.winds.index]:s.winds.launch;
  if(s.guide===1)return nearestPrey(s);
  if(s.souls)return null;
  if(s.altar.ready)return s.altar;
  let best=null;
  for(const seal of s.seals)if(!seal.lit&&(!best||distance(s.me,seal)<distance(s.me,best)))best=seal;
  return best;
}

export function summon(s){
  if(!s.free||!s.altar.ready||s.boss||s.alive>1||distance(s.me,s.altar)>7.5||s.me.air||s.winds.active)return false;
  const m=s.me;
  // Leave space for the creature if the player is standing at the altar's center.
  const d=distance(m,s.altar),x=d<4?3.8:-.4,z=-x;
  const maxHp=({novice:610,normal:880,hard:1240})[s.difficulty]||880;
  s.boss={id:-1,boss:true,name:'烬霄',x,y:s.floor(x,z),z,maxHp,hp:maxHp,
    yaw:Math.atan2(m.x-x,m.z-z),dead:false,deadTime:0,stun:0,windup:0,cast:null,
    fury:false,next:1.45,seq:0,edge:0,damage:0,armor:0,energy:0,kills:0,combat:0,
    vx:0,vz:0,immune:0,guard:false,color:'#ff9b65'};
  m.hp=m.maxHp;m.energy=100;m.flasks=Math.max(2,m.flasks);m.artsCD=0;
  s.checkpoint={armor:m.armor,edge:m.edge,flasks:m.flasks,looted:m.looted,kills:m.kills,
    boons:[...s.boons],hunted:s.beasts.map(v=>v.dead),windBest:s.winds.best,
    extra:s.loot.slice(s.initialLoot).map(l=>({...l})),taken:s.loot.map(l=>l.taken)};
  s.altar.ready=false;s.emit('roar',s.boss);return true;
}
// A retry starts from the encounter, with exactly the pre-fight supplies.
export function retryBoss(s,saved){
  if(!s.free||s.boss||!saved)return false;
  const {armor,edge,flasks,looted,kills,taken}=saved;
  s.boons=new Set(saved.boons);
  if(s.boons.has('golem'))s.me.maxHp+=30;
  s.beasts.forEach((v,i)=>{if(saved.hunted[i]){v.dead=true;v.hp=0;v.deadTime=5}});
  s.loot.push(...saved.extra);
  s.winds.complete=!!saved.windBest;s.winds.best=saved.windBest;
  Object.assign(s.me,{armor,edge,flasks,looted,kills,x:-4.8,z:4.8,y:s.floor(-4.8,4.8)});
  for(const seal of s.seals)seal.lit=true;
  s.loot.forEach((l,i)=>l.taken=!!taken[i]);
  s.altar.ready=true;
  return summon(s);
}
function tell(s,b,m){
  const d=distance(m,b);
  const pattern=b.fury?['meteor','breath','slam','meteor','slam']:['slam','breath','meteor','slam'];
  let kind=pattern[b.seq++%pattern.length];
  if(d>6&&kind==='slam')kind='breath';
  if(d>16||!s.clear(b,m))kind='meteor';
  const sc=b.fury?.79:1;
  const cast={kind,x:b.x,z:b.z,r:5.6,duration:1.32*sc,fromX:b.x,fromY:b.y,fromZ:b.z};
  if(kind==='breath'){
    const length=Math.min(18,Math.max(12,d+3));
    cast.x+=Math.sin(b.yaw)*length;cast.z+=Math.cos(b.yaw)*length;cast.r=1.8;cast.duration=1.45*sc;
  }
  if(kind==='meteor'){
    cast.x=m.x;cast.z=m.z;cast.r=3.7;cast.duration=1.57*sc;
  }
  cast.y=kind==='meteor'&&!m.air?m.y:s.floor(cast.x,cast.z);
  b.windup=cast.duration;b.cast=cast;s.emit('warn',b,{cast});
}
function land(s,b,m){
  const c=b.cast,ray=c.kind==='breath',slam=c.kind==='slam';
  const inside=ray?segDist(m.x,m.z,c.fromX,c.fromZ,c.x,c.z)<=c.r:distance(m,c)<=c.r;
  b.cast=null;b.windup=0;b.next=b.fury?.83:1.34;
  s.emit('impact',b,{cast:c,x:c.x,y:c.y,z:c.z});
  if(!inside||m.y>c.y+(slam?1.15:ray?2.7:10))return;
  if(ray&&!s.clear(b,m))return;
  let dmg=(slam?45:ray?39:49)*(b.fury?1.2:1);
  if(s.difficulty==='novice')dmg*=.7;
  if(s.difficulty==='hard')dmg*=1.23;
  s.hurt(b,m,dmg,true);
  if(b.stun)b.stun=1.65;
}
export function explore(s,dt){
  const m=s.me,b=s.boss;
  if(!b){
    for(const p of s.seals){
      if(p.lit||distance(p,m)>2.6||Math.abs(m.y-p.y)>1.65||m.hook)continue;
      p.lit=true;
      if(!p.id)m.armor=Math.min(100,m.armor+65);
      else if(p.id===1)m.hookCD=0;
      else m.edge=Math.min(3,m.edge+2);
      m.stamina=100;
      s.altar.ready=s.seals.every(o=>o.lit);
      s.emit('seal',m,{seal:p,x:p.x,y:p.y,z:p.z});
    }
    return;
  }
  if(b.dead){b.deadTime+=dt;return}
  if(m.dead)return;
  if(b.stun>0){b.stun=Math.max(0,b.stun-dt);return}
  if(b.cast){
    b.windup-=dt;
    if(b.windup<=0)land(s,b,m);
    return;
  }
  if(!b.fury&&b.hp<=b.maxHp*.5){
    b.fury=true;b.next=1.25;s.emit('fury',b);
  }
  const d=distance(b,m);
  const look=Math.atan2(m.x-b.x,m.z-b.z);
  b.yaw+=Math.atan2(Math.sin(look-b.yaw),Math.cos(look-b.yaw))*Math.min(1,dt*8);
  b.vx=b.vz=0;
  if((b.next-=dt)<=0){tell(s,b,m);return}
  if(d>4.2){
    const x=b.x+Math.sin(look)*dt*2.65,z=b.z+Math.cos(look)*dt*2.65;
    if(Math.hypot(x,z)<6.8){
      b.vx=(x-b.x)/dt;b.vz=(z-b.z)/dt;b.x=x;b.z=z;b.y=s.floor(x,z);
    }
  }else if(d<2.38&&!m.hook&&m.y<b.y+2.5){
    m.x=b.x+Math.sin(look)*2.38;m.z=b.z+Math.cos(look)*2.38;
    resolveWalls(m,.46);
  }
}
export function damageBoss(s,u,b,base,heavy,arrow,combo,charge=1,flags){
  const damage=Math.round(base*(1+u.edge*.12)*(b.stun?1.45:1));
  u.damage+=Math.min(damage,b.hp);b.hp=Math.max(0,b.hp-damage);
  s.gain(u,damage*.36*charge);u.combat=5;
  s.emit('hit',u,{target:b,x:b.x,y:b.y+1.85,z:b.z,damage,heavy,arrow,combo,...flags});
  if(!b.hp){
    b.dead=true;b.cast=null;b.windup=0;b.stun=0;
    u.hp=u.maxHp;u.energy=100;u.armor=100;u.artsCD=0;u.flasks+=2;
    s.souls++;s.emit('death',b,{killer:u});
  }
}
