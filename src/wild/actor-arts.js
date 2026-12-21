/** Third-person techniques. The arena owns the hit tests and cast times.
 * All meshes, materials, streaks and particles come from the stage VFX pool. */
import * as T from 'three';
import { P } from '../render/vfx.js';
import { SEAL } from '../render/vfxkit.js';
import { apparition } from './apparitions.js';
import { ultimates } from './ultimates.js';

const vec = (x,y,z) => new T.Vector3(x,y,z);
const clamp = t => Math.min(1, Math.max(0,t));
const smooth = t => { t=clamp(t); return t*t*(3-2*t) };
const axis = vec(0,0,1), tau = Math.PI*2;
const ivory='#fff8d1', jade='#38f7da', ice='#56ddff', gold='#ffb335', rose='#f14bbb';
const palette = { jianchen:ice, lingxiao:gold, yueying:'#af69ff', zhuguang:'#ff5916',
  zhenyue:'#e47730',leisun:'#8157ff' };

// Stop sampling before pooled meshes can be reused by another cast.
function wake(fx, effect, width, color, offset) {
  const p=vec();
  fx.ribbon(()=>{
    if(effect.t>=effect.life || effect.dead)return null;
    const mesh=effect.m;
    return offset?p.copy(offset).multiply(mesh.scale).applyQuaternion(mesh.quaternion).add(mesh.position):mesh.position;
  },width,color,ivory,1.65);
}

function stamp(fx,hero,x,y,z,r,c,delay=0){
  fx.disc('seal',x,z,r,{c,c2:ivory,seal:SEAL[hero],delay,y:y+.09,a:.64,dur:.88});
}

function impact(fx,x,y,z,r,c,delay,atHeight=1) {
  // Trigger the light on the same animation tick that opens the ring.
  let lit=false;
  fx.ring(x,z,r,c,ivory,{y:y+.12,delay,dur:.45,upd:(uniform,k)=>{
    uniform.p.value=k;
    if(!lit){fx.light(x,y+atHeight,z,c,29,.34);lit=true}
  }});
  fx.one(x,y+atHeight,z,{s:2.3,s1:.4,c,life:.21,k:2.2,delay});
  fx.burst(x,y+atHeight,z,{type:P.spark,n:31,c,c2:ivory,delay,sp:10,g:-11,life:.42,s:.32,drag:1.1});
  fx.burst(x,y+.21,z,{type:P.shard,n:20,c,c2:ivory,delay,sp:5,vy:2.4,g:-14,
    life:.54,s:.19,drag:1,r:r*.7,jit:.07});
}

function swordFan(fx,a,to,local,armoury) {
  const {x,y,z,yaw}=a.u, sin=Math.sin(yaw), cos=Math.cos(yaw);
  const goal=vec(to.x,to.y,to.z);
  a.an.play('castUp',.44);
  a.bladeTime=.34;
  // Each sword opens outwards, hangs, then banks towards the same contact
  // point. The locus and derivative use the same control points.
  for(let i=-3;i<=3;i++){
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
    if(local||!(i%2))wake(fx,blade,i===0?.37:.226,color);
    fx.one(start.x,start.y,start.z,{type:P.star,s:.78,c:ivory,life:.24,delay:.032});
    fx.one(start.x,start.y+.16,start.z,{s:1.25,c:color,life:.22,delay:.034});
  }
  const gy=goal.y-1.15;
  apparition(fx,'garden',vec(goal.x,gy,goal.z),yaw,1.02,'#1edbff','#ffdf80',local?1:.7);
  stamp(fx,'jianchen',goal.x,gy,goal.z,3.3,ice,.29);
  impact(fx,goal.x,gy,goal.z,3.3,ice,.38,1.15);
  fx.burst(goal.x,gy+.17,goal.z,{type:P.shard,n:18,c:jade,c2:ivory,r:1.2,
    sp:2.3,vy:6,g:-11,drag:.64,s:.27,life:.77,delay:.395});
}

function mountain(fx,a,to,local,armoury){
  const {x,y,z}=to, {yaw}=a.u;
  // The sword-attack source clip brings the spear through its lowest point
  // early. Hold the recovery instead of repeating the downward strike.
  const slam=a.an.play('slam',.71);
  slam.a.setEffectiveTimeScale(slam.a.getClip().duration/.96);
  a.bladeTime=.54;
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

function shadow(fx,a,to,local) {
  const {x,y,z,yaw}=a.u;
  a.an.play('thrust',.32);a.bladeTime=.41;a.shadow=.24;a.ghost=0;
  const side=vec(Math.cos(yaw),0,-Math.sin(yaw));
  const length=Math.hypot(to.x-x,to.z-z),heading=length>.01?Math.atan2(to.x-x,to.z-z):yaw;
  const pitch=Math.atan2(to.y-y,Math.max(.5,length));
  apparition(fx,'crossing',vec(x,y+1.06,z),heading,.71,'#9754ff','#ff419d',local?1:.64,
    Math.max(.4,Math.hypot(length,to.y-y)),pitch);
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

function dawn(fx,a,to,local){
  a.draw=1;a.reload=.32;a.artBow=.37;
  const u=a.u,start=vec(u.x,u.y+1.24,u.z),end=vec(to.x,to.y,to.z);
  const direction=end.clone().sub(start).normalize(),q=new T.Quaternion().setFromUnitVectors(axis,direction);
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
  const arrow=fx.energy('cloud-arrow',fx.G.arrow,'solid',.38,(k,m)=>{
    m.position.lerpVectors(start,end,k*k);m.quaternion.copy(q);
    m.scale.set(1.8,1.8,2.5);
  },{c:gold,c2:ivory,k:3});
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

function decree(fx,a,e,local){
  const {u}=a,{hero}=u,{x,y,z,yaw,to}=e;
  const c=palette[hero]||ice, k=local?1:.72;
  const {hits,radius}=ultimates[hero]||ultimates.jianchen;
  const last=hits[hits.length-1][0];
  a.swing++;a.power=.86;a.bladeTime=.44;
  // The projected zone stays anchored to the release position. Use one
  // persistent hostile boundary even when decoration is budget-limited.
  fx.disc(local?'seal':'warn',to.x,to.z,radius,{y:to.y+.092,c:local?c:'#ff362b',
    c2:local?ivory:'#ffb169',dur:last+.18,seal:SEAL[hero],a:local?.50:.9});
  switch(hero){
    case 'lingxiao':{
      const slam=a.an.play('slam',.77);
      slam.a.setEffectiveTimeScale(slam.a.getClip().duration/1.21);
      apparition(fx,'dragons',e,yaw,1.08,'#ec5821','#ffdc65',k);
      fx.disc('crack',x,z,radius,{c,c2:ivory,y:y+.106,dur:.93,a:.74,delay:.32});
      break;
    }
    case 'yueying':{
      const length=Math.hypot(to.x-x,to.z-z);
      const angle=length>.01?Math.atan2(to.x-x,to.z-z):yaw;
      a.an.play('thrust',.43);a.shadow=.33;a.ghost=0;
      // Very short wall stops can compress the six cuts into one plane.
      apparition(fx,'lunar',vec(x,y+1,z),angle,.92,'#7732ff','#ff63bc',k*(.48+.52*smooth(length/4.4)),
        Math.max(.32,Math.hypot(length,to.y-y)),Math.atan2(to.y-y,Math.max(.32,length)));
      break;
    }
    case 'zhuguang':{
      a.bladeTime=0;a.draw=1;a.reload=.32;a.artBow=.49;
      apparition(fx,'pinions',vec(x,y+1.32,z),yaw,.5,'#ff3b07','#fff2ad',k*.87);
      apparition(fx,'rainfall',to,yaw,1.25,'#ff3508','#ffcf39',k);
      break;
    }
    case 'zhenyue':
      a.an.play('slam',.78);
      apparition(fx,'fault',e,yaw,1.01,'#7b3211','#ffb552',k,1.06).m.scale.x=1.06;
      break;
    case 'leisun':
      a.an.play('cast',.52);
      apparition(fx,'pulse',e,yaw,.74,c,'#83f3ff',k);
      break;
    default:
      a.an.play('ult',.59);
      apparition(fx,'mandate',e,yaw,1.18,'#21dfff','#ffe188',k);
      fx.disc('sword',x,z,radius,{c,c2:ivory,y:y+.109,dur:.91,a:.45});
  }
}

/** Light, ground reaction and shield are driven by the resolved volley.
 * A cast interrupted by death cannot produce any ghost impact events. */
export function volleyContact(fx,e,local){
  const {u,x,y,z,last,hits}=e,hero=u.hero;
  const c=palette[hero]||ice,r=ultimates[hero]?.radius||6.2;
  const quake=hero==='lingxiao'||hero==='zhenyue',fire=hero==='zhuguang',moon=hero==='yueying';
  fx.ring(x,z,r,c,ivory,{y:y+.102,dur:last?.44:.29,a:local?.85:.57});
  fx.light(x,y+1.46,z,c,last?29:16,last?.32:.18);
  const type=fire?P.flame:moon?P.petal:quake?P.rock:P.shard;
  fx.burst(x,y+.19,z,{type,c,c2:moon?rose:ivory,n:last?33:19,
    r:r*.89,sp:moon?3:4.4,s:fire?.54:quake?.42:.23,life:last?.76:.45,
    vy:quake?5.83:fire?2.4:3.9,g:moon?-3:-13,drag:.72});
  if(!last)return;
  fx.burst(x,y+.48,z,{c,c2:ivory,n:26,sp:18,type:P.spark,s:.24,life:.42,drag:.82,flat:true});
  if(quake&&hits){
    fx.helix(u.x,u.y,u.z,1.12,2.18,gold,ivory,{dur:.47});
  }else if(fire){
    fx.disc('fire',x,z,r,{y:y+.098,dur:.65,c,c2:gold,a:.56});
  }else if(hero==='leisun'){
    fx.bolt(vec(x,y+9,z),vec(x,y+.15,z),c,{w:.27,dur:.3});
  }
}

const arts = { jianchen:swordFan, lingxiao:mountain, yueying:shadow, zhuguang:dawn };

export function technique(fx,a,event,local,armoury){
  const {u}=a,{hero,x,y,z}=u,c=palette[hero]||ice;
  switch(event.type){
    case 'ult':
      decree(fx,a,event,local);
      break;
    case 'arts':
      a.swing++;a.power=.9;
      arts[hero]?.(fx,a,event.to,local,armoury);
      break;
    case 'plunge':
      a.swing++;a.power=.59;a.bladeTime=.39;
      a.an.play('slam',.58);
      fx.ring(x,z,1.95,c,ivory,{y:y+.42,dur:.36});
      for(const side of [-1,1]){
        const p=vec(x,y+1.1,z);
        fx.ribbon(()=>u.diving&&!u.dead?p.set(u.x+.5*side*Math.cos(u.yaw),u.y+1.1,u.z-.5*side*Math.sin(u.yaw)):null,.29,c,ivory);
      }
      break;
    case 'crash':
      a.landing=.18;a.power=.89;a.hold=.034;
      stamp(fx,hero,x,y,z,4.4,c);
      impact(fx,x,y,z,4.4,c,0,.46);
      fx.slash(x,y+.41,z,u.yaw,4.39,c,ivory,{dur:.43,full:true,tilt:.068});
      fx.burst(x,y+.19,z,{type:P.feather,n:29,r:3.5,sp:4.1,vy:2.3,s:.23,g:-5.4,life:.88,c,c2:gold,delay:.09});
      break;
    case 'perfect':
      a.power=.72;
      fx.ghosts.add(a.m,new T.Color(c),new T.Color(1.24,1,.64),.37,.7);
      fx.burst(x,y+1.18,z,{type:P.star,n:16,s:.24,life:.38,c,c2:gold,sp:2.7,r:.41});
      fx.helix(x,y,z,1.16,2.24,c,ivory,{dur:.49});
      break;
  }
}
