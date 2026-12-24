/** Third-person techniques. The arena owns the hit tests and cast times.
 * All meshes, materials, streaks and particles come from the stage VFX pool. */
import * as T from 'three';
import { P } from '../render/vfx.js';
import { SEAL } from '../render/vfxkit.js';
import { apparition } from './apparitions.js';
import { ultimates } from './ultimates.js';
import { volleyPattern } from './storm-forms.js';
import {fracture} from '../render/fracture.js';
import {flight} from './weapon-flights.js';
import {releaseStreams} from './impact-streams.js';

const vec = (x,y,z) => new T.Vector3(x,y,z);
const clamp = t => Math.min(1, Math.max(0,t));
const smooth = t => { t=clamp(t); return t*t*(3-2*t) };
const axis = vec(0,0,1), tau = Math.PI*2;
const ivory='#ffe8aa', jade='#12e8bd', ice='#1abfff', gold='#ffac28', rose='#f14bbb';
const palette = { jianchen:ice, lingxiao:gold, yueying:'#af69ff', zhuguang:'#ff5916',
  zhenyue:'#ef7614',leisun:'#6332ff' };
const amber='#ffcb41',electric='#6afaff';
const intensity=(fx,local)=>local?1:fx.live?.length>48?.42:.72;

// A burst of twenty simultaneous casts is possible before the pool has
// even advanced once. Bound secondary set pieces over that interval. The
// player never spends this budget. Enemy warnings and attacks keep their
// location, duration and visible travel even when decoration is reduced.
const bursts=new WeakMap();
function detail(fx,remote,cost){
  const count=fx.live?.length??0;
  if(count>=(remote?36:48))return false;
  const time=fx.time??0;
  let group=bursts.get(fx);
  if(!group||time<group.start||time-group.start>=.13){
    group={start:time,spent:0};
    bursts.set(fx,group);
  }
  const limit=fx.q<.7?2:remote?3:count>=32?4:6;
  if(group.spent+cost>limit)return false;
  group.spent+=cost;
  return true;
}

// Stop sampling before pooled meshes can be reused by another cast.
function wake(fx, effect, width, color, offset) {
  const p=vec();
  fx.ribbon(()=>{
    if(effect.t>=effect.life || effect.dead)return null;
    const mesh=effect.m;
    return offset?p.copy(offset).multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position):mesh.position;
  },width,color,ivory,1.34);
}

function stamp(fx,hero,x,y,z,r,c,delay=0){
  fx.disc('seal',x,z,r,{c,c2:ivory,seal:SEAL[hero],delay,y:y+.09,a:.64,dur:.88});
}

function impact(fx,x,y,z,r,c,delay,atHeight=1) {
  // Trigger the light on the same animation tick that opens the ring.
  let lit=false;
  fx.ring(x,z,r,c,ivory,{y:y+.12,delay,dur:.45,upd:(uniform,k)=>{
    uniform.p.value=k;
    if(!lit&&fx.flash!==false){fx.light(x,y+atHeight,z,c,29,.34);lit=true}
  }});
  fx.one(x,y+atHeight,z,{s:fx.flash===false?.81:1.84,s1:.4,c,life:.19,k:1.75,delay});
  fx.burst(x,y+atHeight,z,{type:P.spark,n:31,c,c2:ivory,delay,sp:10,g:-11,life:.42,s:.32,drag:1.1});
  fx.burst(x,y+.21,z,{type:P.shard,n:20,c,c2:ivory,delay,sp:5,vy:2.4,g:-14,
    life:.54,s:.19,drag:1,r:r*.7,jit:.07});
}

function swordFan(fx,a,to,local,armoury,lightweight) {
  const {x,y,z,yaw}=a.u, sin=Math.sin(yaw), cos=Math.cos(yaw);
  const goal=vec(to.x,to.y,to.z);
  a.bladeTime=.34;
  // Each sword opens outwards, hangs, then banks towards the same contact
  // point. The locus and derivative use the same control points.
  const spread=lightweight?0:3;
  for(let i=-spread;i<=spread;i++){
    const t=i*.42, lateral=2.53*Math.sin(t), height=1.35+1.19*Math.cos(t);
    const start=vec(x+cos*lateral+.39*sin,y+height,z-sin*lateral+.39*cos);
    const bend=start.clone().lerp(goal,.46);
    bend.y+=2.43-.27*Math.abs(i);
    bend.x+=cos*lateral*1.06;bend.z-=sin*lateral*1.06;
    const lift=bend.clone().sub(start),drop=goal.clone().sub(bend);
    const tangent=vec(), salute=vec(cos*Math.sin(t),Math.cos(t),-sin*Math.sin(t));
    const color=i%2?jade:i===0?gold:ice;
    const blade=armoury.summon('blade',.38,(k,m,time)=>{
      const open=smooth((time-.007*Math.abs(i))/.075);
      const launch=.122+.012*Math.abs(i);
      const fly=clamp((time-launch)/(.38-launch));
      const progress=fly*(.42+.58*fly);
      m.position.copy(start).addScaledVector(lift,progress*(2-progress)).addScaledVector(drop,progress*progress);
      tangent.lerpVectors(lift,drop,progress).normalize();
      tangent.lerp(salute,1-smooth((time-.099)/.104)).normalize();
      m.quaternion.setFromUnitVectors(axis,tangent);
      m.rotateZ(t*.31+fly*3.5);
      m.rotateX(Math.PI*.5);
      const scale=.01+open*(i===0?1.17:.94)*(1-smooth((fly-.86)/.14));
      m.scale.set(scale*1.84,scale,scale);
    });
    if(lightweight)continue;
    if(local||!(i%2))wake(fx,blade,i===0?.37:.226,color);
    fx.one(start.x,start.y,start.z,{type:P.star,s:.78,c:ivory,life:.24,delay:.032});
    fx.one(start.x,start.y+.16,start.z,{s:1.25,c:color,life:.22,delay:.034});
  }
  const gy=goal.y-1.15;
  if(lightweight){
    fx.disc('warn',to.x,to.z,3.3,{y:gy+.092,c:'#ff362b',c2:ice,dur:.43,a:.71});
    return;
  }
  apparition(fx,'garden',vec(goal.x,gy,goal.z),yaw,1.02,'#009aff','#ffb835',local?1:.7);
  stamp(fx,'jianchen',goal.x,gy,goal.z,3.3,ice,.29);
  impact(fx,goal.x,gy,goal.z,3.3,ice,.38,1.15);
  fx.burst(goal.x,gy+.17,goal.z,{type:P.shard,n:18,c:jade,c2:ivory,r:1.2,
    sp:2.3,vy:6,g:-11,drag:.64,s:.27,life:.77,delay:.395});
}

function mountain(fx,a,to,local,armoury,lightweight){
  const {x,y,z}=to, {yaw}=a.u;
  a.bladeTime=.54;
  if(lightweight){
    fx.disc('warn',x,z,5.5,{c:'#ff362b',c2:gold,y:y+.095,dur:.36,a:.73});
    fx.burst(x,y+.33,z,{type:P.rock,s:.28,n:9,r:3.7,sp:2.8,vy:4.2,g:-12,c:gold,life:.59,delay:.26});
    return;
  }
  stamp(fx,'lingxiao',x,y,z,5.5,gold);
  apparition(fx,'fault',to,yaw,.99,'#c66325','#ffce32',local?1:.72);
  fx.disc('crack',x,z,5.46,{y:y+.105,delay:.26,dur:1.04,c:'#ff8f29',c2:ivory,a:.68});
  impact(fx,x,y,z,5.5,gold,.26,.58);
  fx.burst(x,y+.4,z,{type:P.rock,s:.39,n:28,r:3.32,sp:3.4,vy:4.21,g:-13,drag:.91,c:'#bb7239',c2:gold,life:.8,delay:.26});
  // Concentrate the largest pillars in front of the caster. The rear
  // sector has only low stone plates to keep the shoulder camera clear.
  for(let i=-2;i<=2;i++){
    const theta=i*.78+yaw, sx=Math.sin(theta), sz=Math.cos(theta);
    const tall=1.62-.35*Math.abs(i);
    const px=x+sx*4.65, pz=z+sz*4.65;
    const delay=.26+Math.abs(i)*.042;
    armoury.summon('obelisk',.64,(k,m,t)=>{
      const grow=(1-(1-clamp(t/.115))**3)*(1-smooth((k-.42)/.58));
      m.position.set(px,y-.075,pz);
      m.rotation.set(.19,theta,.07*i,'YXZ');
      m.scale.set(.75*grow,.04+tall*grow,.75*grow);
    },delay);
    fx.one(px+.22*sx*tall,y+1.65*tall,pz+.22*sz*tall,{s:1.36,c:gold,life:.42,delay:delay+.076});
    fx.burst(px,y+.18,pz,{n:5,type:P.spark,c:gold,c2:ivory,s:.27,
      life:.49,vy:3.3*tall,vx:sx*1.3,vz:sz*1.3,sp:2.8,g:-8,delay});
  }
}

function shadow(fx,a,to,local,armoury,lightweight) {
  const {x,y,z,yaw}=a.u;
  a.bladeTime=.41;a.shadow=.24;a.ghost=0;
  const side=vec(Math.cos(yaw),0,-Math.sin(yaw));
  const length=Math.hypot(to.x-x,to.z-z),heading=length>.01?Math.atan2(to.x-x,to.z-z):yaw;
  const pitch=Math.atan2(to.y-y,Math.max(.5,length));
  apparition(fx,'crossing',vec(x,y+1.06,z),heading,.71,'#7441ff','#ff3192',local?1:lightweight?.43:.64,
    Math.max(.4,Math.hypot(length,to.y-y)),pitch);
  if(lightweight)return;
  for(const sign of [-1,1]){
    const c=sign<0?rose:'#965aff';
    const echo=fx.energy('cloud-moon',fx.G.knife,'solid',.22,(k,m)=>{
      const theta=4.5*k;
      m.position.set(x+(to.x-x)*k,y+(to.y-y)*k+1.05+.72*sign*Math.sin(theta),z+(to.z-z)*k);
      m.position.addScaledVector(side,sign*(.69+.51*Math.cos(theta)));
      m.rotation.set(0,yaw,theta*sign,'YXZ');
      m.scale.set(1,1,1.82);
    },{c,c2:ivory});
    if(local)wake(fx,echo,.21,c);
  }
  stamp(fx,'yueying',to.x,to.y,to.z,2.1,rose,.15);
  fx.one(to.x,to.y+1,to.z,{type:P.star,s:1.68,c:ivory,c2:rose,delay:.219,life:.15});
  fx.ring(to.x,to.z,2.1,rose,ivory,{delay:.22,y:to.y+.1,dur:.38,a:.58});
  fx.burst(to.x,to.y+.66,to.z,{type:P.petal,n:22,c:'#af69ff',c2:rose,
    r:1.6,sp:3.5,vy:1.6,g:-3.3,s:.24,life:.82,delay:.21});
}

function dawn(fx,a,to,local,armoury,lightweight){
  a.reload=0;a.artBow=.37;
  const u=a.u,start=vec(u.x,u.y+1.24,u.z),end=vec(to.x,to.y,to.z);
  const direction=end.clone().sub(start).normalize(),q=new T.Quaternion().setFromUnitVectors(axis,direction);
  const arrow=fx.energy('cloud-arrow',fx.G.arrow,'solid',.38,(k,m)=>{
    m.position.lerpVectors(start,end,k*k);m.quaternion.copy(q);
    m.scale.set(1.8,1.8,2.5);
  },{c:gold,c2:ivory,k:3});
  if(lightweight){
    for(let i=0;i<12;i++){
      const t=(i+.5)/12;
      fx.one(start.x+(end.x-start.x)*t,start.y+(end.y-start.y)*t,start.z+(end.z-start.z)*t,
        {type:P.feather,c:gold,s:.27,life:.26,delay:.38*Math.sqrt(t)});
    }
    return;
  }
  // The golden wing roots stay by the bow as the smaller firebird flies
  // ahead. This keeps the cast readable even with a wall at close range.
  apparition(fx,'pinions',start,u.yaw,.5,'#ff2d0a','#ffca3f',local?1:.63);
  const bird=fx.energy('cloud-bird',fx.G.phoenix,'spirit',.38,(k,m,t,un)=>{
    const fan=smooth(k/.31);
    m.position.lerpVectors(start,end,k*k);
    m.quaternion.copy(q);m.rotateZ(.13*Math.sin(k*tau));
    m.scale.setScalar(.13+2.08*fan);
    un.a.value=fan*(1-.65*smooth((k-.9)*10));
  },{c:'#ff5b13',c2:'#ffde6f',k:2.75,k2:3.1,flap:.31});
  wake(fx,arrow,.49,'#ff5a0e');
  if(local)for(const s of [-1,1])wake(fx,bird,.27,gold,vec(s,0,-.22));
  const length=start.distanceTo(end), count=Math.min(19,Math.ceil(length/1.5));
  for(let i=1;i<=count;i++){
    const t=i/count,p=start.clone().lerp(end,t);
    fx.burst(p.x,p.y,p.z,{type:P.feather,n:3,s:.27,life:.47,r:.62,sp:2.2,vy:.48,
      c:'#ff6f20',c2:gold,delay:Math.sqrt(t)*.38});
  }
  stamp(fx,'zhuguang',start.x,start.y-1.24,start.z,1.78,gold);
  fx.burst(end.x,end.y,end.z,{type:P.flame,n:23,c:'#ff4715',c2:gold,s:.68,sp:4.3,vy:1,life:.52,delay:.38});
  fx.one(end.x,end.y,end.z,{type:P.star,c:ivory,s:2.25,life:.28,delay:.38});
}

// Cancel the windup on interruption. Once a hit resolves its afterimage
// belongs to the terrain and can finish even if the caster is killed.
function untilContact(fx,projection,seconds,cancelled,mark){
  const tick=projection.fn;
  projection.fn=(k,m,t)=>{
    if(t<seconds&&cancelled()){
      fx.free(projection);m.visible=false;
      if(mark)fx.free(mark);
      return;
    }
    tick(k,m,t);
  };
}

// The leap is integrated by the arena. Draw the hammer head at its
// projected landing and leave the actual impact to the confirmed event.
function hammer(fx,a,to,local){
  const {u}=a,c=palette.zhenyue;
  a.bladeTime=.46;
  const mark=fx.disc(local?'seal':'warn',to.x,to.z,4.4,{c:local?c:'#ff3424',c2:amber,
    seal:SEAL.zhenyue,y:to.y+.095,dur:.47,a:local?.61:.89});
  const head=apparition(fx,'hammer',to,u.yaw,.614,c,amber,intensity(fx,local));
  const swing=u.flow;
  untilContact(fx,head,.39,()=>u.dead||swing&&!swing.done&&u.flow!==swing,mark);
  fx.burst(u.x,u.y+.21,u.z,{type:P.rock,n:local?13:6,s:.24,sp:2.14,
    vy:4.2,g:-14,life:.49,r:.63,c,c2:amber});
}

function thunderbolt(fx,a,to,local){
  const u=a.u,start=vec(u.x,u.y+1.15,u.z),dx=to.x-u.x,dz=to.z-u.z;
  const length=Math.hypot(dx,dz),rise=to.y-start.y,c=palette.leisun;
  a.bladeTime=.35;a.draw=0;a.artBow=0;
  if(length<.02)return;
  const yaw=Math.atan2(dx,dz),pitch=Math.atan2(rise,length);
  const rail=apparition(fx,'rail',start,yaw,.54,c,electric,intensity(fx,local),Math.hypot(length,rise),pitch);
  untilContact(fx,rail,.31,()=>u.dead);
  fx.one(start.x,start.y,start.z,{type:P.star,c:electric,s:1.06,life:.17,delay:.13});
  if(local&&fx.flash!==false)fx.light(start.x,start.y,start.z,c,18,.28);
}

function release(fx,a,e,local){
  const {u}=a,{x,y,z}=e.to;
  const rich=local||(fx.live?.length??0)<=48;
  if(u.hero==='zhenyue'){
    a.hold=e.hits?.043:.022;a.power=.87;a.landing=.21;
    fx.disc('crack',x,z,4.4,{y:y+.104,dur:.84,c:palette.zhenyue,c2:amber,a:.76});
    if(rich)impact(fx,x,y,z,4.4,amber,0,.71);
    fx.burst(x,y+.18,z,{type:P.rock,n:rich?31:11,s:.44,r:2.12,
      sp:3.23,vy:4.42,g:-16,life:.71,c:palette.zhenyue,c2:amber});
  }else if(u.hero==='leisun'){
    const start=vec(e.start.x,e.start.y+1.15,e.start.z),end=vec(x,y,z);
    const len=start.distanceTo(end);
    if(len<.02)return;
    const n=Math.min(rich?12:4,Math.ceil(len/1.43)),p=vec();
    for(let i=1;i<=n;i++){
      p.lerpVectors(start,end,i/n);
      fx.burst(p.x,p.y,p.z,{n:4,s:.16,type:P.spark,c:electric,c2:palette.leisun,r:.41,
        sp:3.2,vy:1.42,life:.33,g:-6});
    }
    fx.one(x,y,z,{type:P.star,c:electric,s:1.71,life:.17});
  }
}

function decree(fx,a,e,local,lightweight){
  const {u}=a,{hero}=u,{x,y,z,yaw,to}=e;
  const c=palette[hero]||ice, k=intensity(fx,local);
  const {hits,radius}=ultimates[hero]||ultimates.jianchen;
  const last=hits[hits.length-1][0];
  a.swing++;a.power=.86;a.bladeTime=.44;
  // The projected zone stays anchored to the release position. Use one
  // persistent hostile boundary even when decoration is budget-limited.
  fx.disc(local?'seal':'warn',to.x,to.z,radius,{y:to.y+.092,c:local?c:'#ff362b',
    c2:local?ivory:'#ffb169',dur:last+.18,seal:SEAL[hero],a:local?.50:.9});
  if(hero==='yueying'){a.shadow=.33;a.ghost=0}
  if(hero==='zhuguang'){a.bladeTime=0;a.reload=0;a.artBow=.49}
  if(lightweight)return;
  switch(hero){
    case 'lingxiao':{
      apparition(fx,'dragons',e,yaw,1.08,'#f34a12','#ffbd30',k);
      fx.disc('crack',x,z,radius,{c,c2:ivory,y:y+.106,dur:.93,a:.74,delay:.32});
      break;
    }
    case 'yueying':{
      const length=Math.hypot(to.x-x,to.z-z);
      const angle=length>.01?Math.atan2(to.x-x,to.z-z):yaw;
      // Very short wall stops can compress the six cuts into one plane.
      apparition(fx,'lunar',vec(x,y+1,z),angle,.92,'#7732ff','#ff63bc',k*(.48+.52*smooth(length/4.4)),
        Math.max(.32,Math.hypot(length,to.y-y)),Math.atan2(to.y-y,Math.max(.32,length)));
      break;
    }
    case 'zhuguang':{
      apparition(fx,'pinions',vec(x,y+1.32,z),yaw,.5,'#ff1741','#ff9624',k*.87);
      apparition(fx,'rainfall',to,yaw,1.25,'#ff1431','#ff9e17',k);
      break;
    }
    case 'zhenyue':{
      fx.burst(x,y+.16,z,{type:P.rock,n:23,sp:-3.4,r:2.52,s:.32,
        vy:2.8,g:-11,c,c2:amber,life:.45});
      break;
    }
    case 'leisun':
      apparition(fx,'pulse',e,yaw,.92,c,electric,k);
      break;
    default:
      apparition(fx,'mandate',e,yaw,1.18,'#009dff','#ffb53e',k);
      fx.disc('sword',x,z,radius,{c,c2:jade,y:y+.109,dur:.91,a:.35});
  }
}

/** Light, ground reaction and shield are driven by the resolved volley.
 * A cast interrupted by death cannot produce any ghost impact events. */
export function volleyContact(fx,e,local){
  const {u,x,y,z,last,hits}=e,hero=u.hero;
  if(local&&last)releaseStreams(fx,e);
  const c=palette[hero]||ice,r=ultimates[hero]?.radius||6.2;
  const quake=hero==='lingxiao'||hero==='zhenyue',fire=hero==='zhuguang',moon=hero==='yueying';
  const rich=local||detail(fx,false,1);
  // The original boundary is still visible up to and including the
  // last wave. Avoid drawing another full disc for each interim pulse.
  if(rich||last)fx.ring(x,z,r,c,ivory,{y:y+.102,dur:last?.44:.29,a:local?.62:rich?.49:.31});
  if(!rich){
    fx.burst(x,y+.19,z,{type:P.spark,c,c2:ivory,n:last?10:5,r:r*.82,sp:3.7,s:.19,life:.41,vy:2.9,g:-9});
    return;
  }
  if(hero==='zhenyue'||hero==='leisun'){
    const stone=hero==='zhenyue';
    const pattern=volleyPattern(hero,e.wave??0);
    const yaw=(e.yaw??u.yaw)+pattern.yaw;
    const bang=apparition(fx,stone?'bastion':'tempest',e,yaw,stone?.7:.36,
      c,stone?amber:electric,intensity(fx,local));
    bang.m.scale.set(pattern.radius,stone?(last?1:.61):1,pattern.radius);
  }
  if(fx.flash!==false)fx.light(x,y+1.46,z,c,last?29:16,last?.32:.18);
  const type=fire?P.flame:moon?P.petal:quake?P.rock:P.shard;
  fx.burst(x,y+.19,z,{type,c,c2:moon?rose:ivory,n:last?33:19,
    r:r*.89,sp:moon?3:4.4,s:fire?.54:quake?.42:.23,life:last?.76:.45,
    vy:quake?5.83:fire?2.4:3.9,g:moon?-3:-13,drag:.72});
  if(!last)return;
  if(local&&hits>0){
    // Reserve the upper silhouette for the actual victims. Push the
    // low, dark pressure front out to the edge of the known radius.
    const front=fracture(fx,hero,x,y+.08,z,e.yaw??u.yaw,r,1);
    front.m.scale.y*=.51;
    front.m.material.uniforms.gain.value*=.74;
    flight(fx,hero,'ult',x,y+.08,z,e.yaw??u.yaw,r);
  }
  fx.burst(x,y+.48,z,{c,c2:ivory,n:local?14:9,sp:18,type:P.spark,s:.21,life:.42,drag:.82,flat:true});
  if(quake&&hits){
    fx.helix(u.x,u.y,u.z,1.12,2.18,gold,ivory,{dur:.47});
  }else if(fire){
    fx.disc('fire',x,z,r,{y:y+.098,dur:.65,c,c2:gold,a:.56});
  }else if(hero==='leisun'){
    fx.bolt(vec(x,y+9,z),vec(x,y+.15,z),c,{w:.27,dur:.3});
  }
}

const arts = { jianchen:swordFan, lingxiao:mountain, yueying:shadow, zhuguang:dawn,
  zhenyue:hammer,leisun:thunderbolt };

export function technique(fx,a,event,local,armoury,remote=false){
  const {u}=a,{hero,x,y,z}=u,c=palette[hero]||ice;
  const cast=event.type==='arts'||event.type==='ult';
  const lightweight=!local&&(cast?!detail(fx,remote,2):remote&&fx.live?.length>48);
  switch(event.type){
    case 'ult':
      a.motion.cast('ult');
      decree(fx,a,event,local,lightweight);
      break;
    case 'arts':
      a.motion.cast('arts',u.flow?.opening?u.flow:null);
      a.swing++;a.power=.9;
      arts[hero]?.(fx,a,event.to,local,armoury,lightweight);
      break;
    case 'artImpact':
      release(fx,a,event,local);
      break;
    case 'plunge':
      a.swing++;a.power=.59;a.bladeTime=.39;
      a.an.play('slam',.58);
      fx.ring(x,z,1.95,c,ivory,{y:y+.42,dur:.36});
      if(lightweight)break;
      for(const side of [-1,1]){
        const p=vec(x,y+1.1,z);
        fx.ribbon(()=>u.diving&&!u.dead?p.set(u.x+.5*side*Math.cos(u.yaw),u.y+1.1,u.z-.5*side*Math.sin(u.yaw)):null,.29,c,ivory);
      }
      break;
    case 'crash':
      a.landing=.18;a.power=.89;a.hold=.034;
      if(lightweight){fx.ring(x,z,4.4,c,ivory,{y:y+.15,dur:.31});break}
      stamp(fx,hero,x,y,z,4.4,c);
      impact(fx,x,y,z,4.4,c,0,.46);
      fx.slash(x,y+.41,z,u.yaw,4.39,c,ivory,{dur:.43,full:true,tilt:.068});
      fx.burst(x,y+.19,z,{type:P.feather,n:29,r:3.5,sp:4.1,vy:2.3,s:.23,g:-5.4,life:.88,c,c2:gold,delay:.09});
      break;
    case 'perfect':
      a.power=.72;
      // The afterimage records the dodged pose. Leave its escape route
      // open for the next action and let the missed blade pass behind.
      if(!lightweight&&(local||fx.crowd>.72))
        fx.ghosts.add(a.m,new T.Color(c),new T.Color(1.24,1,.64),.28,fx.flash===false?.27:local?.56:.38);
      fx.burst(x,y+.46,z,{type:P.spark,n:local?8:4,s:.135,life:.29,c,c2:ivory,
        sp:1.27,r:.25,vx:-(u.dashX||0)*4.8,vz:-(u.dashZ||0)*4.8,vy:1.24,g:-3.7});
      break;
  }
}
