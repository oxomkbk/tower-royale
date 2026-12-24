/** Contact with the surface is gated by combat events, never by camera
 * shake or render frame count. The arena owns all movement and damage. */
import * as T from 'three';
import {laneDist,baseDist,pitDist} from '../sim/map.js';
import {WATER_Y} from '../render/terrain.js';
import {P} from '../render/vfx.js';
import {ultimates} from './ultimates.js';
import {edgeTint} from './contact.js';
import {guardSite} from './bind-effects.js';
import {strikeSite} from './weight-transfer.js';
import {impression} from './ground-art.js';
import {bendGrass} from './grass-motion.js';
import {groundSound} from './foley.js';
import {warmCrane,returnFlight} from './afterglow.js';
import {GustTraces} from './gust-traces.js';

const stone=0,garden=1,river=2;
function surface(x,y,z){
  if(y<WATER_Y+.007)return river;
  if(laneDist(x,z)<-1.1||baseDist(x,z)<.5||pitDist(x,z)<.6)return stone;
  return garden;
}
const tint=(u,me)=>u===me?edgeTint[u.hero]||'#78dfff':'#ff6139';
const gap=(a,x,z)=>Math.hypot(a.x-x,a.z-z);
const aim=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

export class Battlefield{
  constructor(stage,sim,petals,audio){
    this.audio=audio;
    this.world=stage.world;
    this.nextBloom=-1;
    this.sim=sim;this.fx=stage.vfx;this.cam=stage.cam;this.petals=petals;
    this.water=stage.world.water;this.hm=this.water.mat.uniforms.hm.value;
    this.crest=stage.pipe.u.impact.value;
    this.wave=stage.pipe.u.wakeOrigin?.value;
    this.color=stage.pipe.u.wakeColor?.value;
    this.tint=new T.Color();this.queue=null;
    this.focus=new T.Vector3();
    this.release=bendGrass(stage.world.foliage,petals);
    this.trails=new Map();this.recent=new WeakMap();this.live=[];
    this.lastShock=-1;this.lastFoe=-1;this.lastFoeHeavy=-1;
    this.fronts=new GustTraces(this);
  }
  warm(){
    warmCrane(this.fx);
    this.fronts.warm();
    for(const kind of ['fan','full','path'])
      impression(this.fx,this.hm,kind,0,0,0,0,1,stone,'#fff',1,.01);
  }
  sole(u,x,y,z,d){
    if(d>10||u.air||u.dash)return;
    const type=surface(x,y,z);
    if(type===river)this.water.ripple(x,z,.84);
    if(u.speed<4||type===stone)return;
    const wet=type===river;
    this.fx.burst(x,Math.max(WATER_Y,y)+.02,z,{n:wet?8:4,c:wet?'#46c5ff':'#c2de46',
      c2:wet?'#e4faff':'#679d29',type:wet?P.drop:P.petal,s:wet?.17:.106,s1:.015,r:.11,
      sp:1.71,vy:1.31,g:-9,life:.36,alpha:!wet,k:1.45});
  }
  print(kind,x,y,z,yaw,r,mat,c,amp,life,deck){
    // Make room for local feedback even during a crowded battle.
    const limit=this.fx.q<.7?10:16;
    if(this.live.length>=limit){
      const i=this.live.findIndex(p=>p.key==='terrain-path');
      this.fx.free(this.live.splice(Math.max(0,i),1)[0]);
    }
    this.live.push(impression(this.fx,this.hm,kind,x,y,z,yaw,r,mat,c,
      amp*(this.fx.flash===false?.6:1),life,deck));
  }
  burst(u,x,z,yHint,r,fan,yaw,strong=false,linked=false){
    const {sim,fx}=this,own=u===sim.me;
    if(gap(sim.me,x,z)>(own?23:14))return;
    let y=sim.floor(x,z),deck=0;
    if(yHint>y+1.7){
      for(const p of sim.peaks){
        const free=p.r-gap(p,x,z);
        if(free>0&&yHint>=p.y-.31){y=p.y;deck=Math.max(.25,free);break}
      }
    }
    if(yHint>y+2.5)return;
    const mat=deck?stone:surface(x,y,z),wet=mat===river,leaf=mat===garden;
    const c=tint(u,sim.me);
    y=Math.max(WATER_Y,y);
    const crowded=fx.crowd<.72||fx.q<.7;
    if(!own&&sim.time-this.lastFoe<.093&&!strong)return;
    if(!own)this.lastFoe=sim.time;
    if(this.audio&&(strong||wet||r>3.65))
      groundSound(this.audio,wet,leaf,r,gap(sim.me,x,z),x,z,this.cam,sim.me);
    // Several enemy launchers can land on one frame. Preserve a small
    // terrain response at each site without stacking lights and fronts.
    if(!own&&strong){
      if(sim.time-this.lastFoeHeavy<(crowded?.19:.092)){
        if(wet)this.water.ripple(x,z,.83);
        else fx.burst(x,y+.1,z,{n:3,type:leaf?P.petal:P.rock,c:leaf?'#77b857':'#907669',
          alpha:true,s:.17,sp:2.1,vy:2.1,life:.27,g:-10});
        return;
      }
      this.lastFoeHeavy=sim.time;
    }
    this.petals.gust(x,y,z,r*1.16+.38);
    const amp=(own?1:crowded?.43:.69)*(r<2?.69:1);
    if(strong||linked)this.fronts.cast(u,x,y,z,yaw,r,fan,deck,strong);
    this.print(fan?'fan':'full',x,y,z,yaw,r,mat,c,amp,
      wet?.87:strong?1.79:fan?.77:1.08,deck);
    if(wet)this.water.ripple(x,z,Math.min(2.4,r*.66));
    const v=fan?r*.59:0;
    const scale=Math.min(1.5,r*.28);
    fx.burst(x,y+.12,z,{n:Math.ceil((wet?42:leaf?24:15)*scale*amp),
      c:wet?'#4fc9ff':leaf?'#66bb4a':'#574b60',c2:wet?'#f5ffff':leaf?'#ffe879':'#ae9c8d',
      type:wet?P.drop:leaf?P.petal:P.rock,s:(wet?.36:leaf?.23:.18)*scale,s1:0,
      alpha:!wet,k:wet?2.05:1.25,r:Math.min(.68,r*.26),sp:2.36+r*.67,
      vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v,vy:1.1+scale*2.91,life:leaf?.94:.62,
      g:leaf?-7.8:-16,drag:leaf?2:1.12});
    if(r>=2.5){
      if(wet||leaf){
        // A travelling wake reaches the banks after the initial contact.
        // Reject points across a bank or on a different terrace.
        for(let i=0;i<9;i+=crowded?2:1){
          const a=yaw+(i-4)*(fan?.26:.7),dx=Math.sin(a),dz=Math.cos(a);
          const px=x+dx*r*.61,pz=z+dz*r*.61,h=sim.floor(px,pz);
          if(Math.abs(h-y)>.5||surface(px,h,pz)!==mat)continue;
          fx.burst(px,Math.max(WATER_Y,h)+.14,pz,{n:wet?7:4,c:wet?'#3aaffc':'#72cf43',
            c2:wet?'#e4ffff':'#ffdf83',s:wet?.235:.16,s1:0,type:wet?P.drop:P.petal,alpha:leaf,
            sp:1.89,vx:dx*2.2,vz:dz*2.2,vy:wet?3.76:2.37,g:wet?-13:-6,
            r:.58,life:wet?.54:.94,delay:.088+.028*Math.sin(a*11),k:1.53});
        }
      }
      fx.burst(x,y+.08,z,{n:Math.round(16*amp*scale),c,c2:wet?'#f3ffff':'#ffe8a4',
        s:.174,s1:.012,type:P.spark,r:r*.28,sp:r*1.6,flat:true,h:.19,vy:.87,g:-3.3,life:.43});
    }
    if(!strong||fx.flash===false)return;
    if(own||!crowded)fx.light(x,y+.84,z,c,own?39:21*amp,own?.25:.156);
    if(!own||sim.time-this.lastShock<.23)return;
    this.focus.set(x,y+.78,z).project(this.cam);
    const q=this.focus;
    if(q.z<0||q.z>=1||Math.abs(q.x)>.96||Math.abs(q.y)>.96)return;
    this.crest.set(.5+.5*q.x,.5+.5*q.y,0,Math.min(1,r*.17));
    this.lastShock=sim.time;
  }
  illuminate(x,y,z,r,hex){
    if(!this.wave||!this.color||this.fx.flash===false)return;
    this.tint.set(hex);
    this.wave.set(x,y,z,.001);
    this.color.set(this.tint.r,this.tint.g,this.tint.b,r);
  }
  event(e){
    const {type,u,target,x,y,z,combo}=e,{sim}=this;
    if(!u)return;
    const yaw=u.yaw||0;
    if(u===sim.me){
      if(type==='chime')this.queue={x,y,z,c:edgeTint[u.hero],delay:.35};
      if(type==='pulse'&&e.last||type==='crash'||type==='flowHit'&&e.target)
        this.illuminate(x,y+.52,z,type==='pulse'?10.5:7.1,edgeTint[u.hero]);
    }
    switch(type){
      case 'death':
        if(e.killer===sim.me)returnFlight(this.fx,u,sim.me);
        break;
      case 'chime':{
        if(gap(sim.me,x,z)<15)this.petals.gust(x,e.target.y,z,6.6);
        break;
      }
      case 'cutAir':{
        if(gap(sim.me,x,z)>9||u.air)break;
        // The sweep moves leaves even on a miss. No contact flash, cracks,
        // hit-stop or hit sound until steel actually lands.
        const dir=e.yaw??yaw,dx=Math.sin(dir),dz=Math.cos(dir);
        const px=x+dx*1.63,pz=z+dz*1.63;
        this.petals.gust(px,y,pz,combo>=3?4.27:3.4);
        for(let i=-2;i<=2;i++){
          const a=dir+i*.48,bx=x+Math.sin(a)*2.18,bz=z+Math.cos(a)*2.18;
          const by=sim.floor(bx,bz),mat=surface(bx,by,bz);
          if(Math.abs(by-y)>1.21||mat===stone)continue;
          const wet=mat===river;
          if(wet&&i%2===0)this.water.ripple(bx,bz,1.45);
          this.fx.burst(bx,Math.max(WATER_Y,by)+.09,bz,{type:wet?P.drop:P.petal,
            alpha:!wet,n:wet?10:6,c:wet?'#6fd8ff':'#7fba23',c2:wet?'#eefaff':'#ffe28b',
            s:wet?.26:.14,r:.35,sp:1.92,vy:combo>=3?3.87:2.36,g:wet?-14:-8,life:wet?.52:.74,
            vx:dx+dz*(combo===2?-3:3),vz:dz-dx*(combo===2?-3:3),k:wet?2:1.35});
        }
        break;
      }
      case 'hit':{
        if(!combo&&!e.weave&&!e.pursuit&&(!e.arrow||e.heavy))return;
        if(e.blocked||
            sim.time-(this.recent.get(u)??-1)<.09)return;
        this.recent.set(u,sim.time);
        const critical=combo===4||e.counter||e.riposte;
        const p=strikeSite(e);
        const angle=p.dir+(e.pursuit||critical?0:combo===1?.18:combo===2?-.22:0);
        const r=critical?5.45:e.pursuit?4.45:e.heavy?3.92:combo===2?3.39:combo?2.96:1.71;
        if(u===sim.me&&combo===4)this.illuminate(p.x,p.y,p.z,7.1,edgeTint[u.hero]);
        this.burst(u,p.x,p.z,target.y,r,!!(e.counter||e.riposte)||!critical&&(e.pursuit||combo!==3),angle,critical,
          e.pursuit||e.weave||combo===3);
        break;
      }
      case 'flowHit':{
        const hammer=u.hero==='zhenyue',sword=u.hero==='jianchen';
        const lance=u.hero==='lingxiao',bow=u.hero==='zhuguang';
        const normal=hammer?4:sword?3.32:2.76;
        const radius=e.tuned?(hammer?5:sword?4.36:lance?6.2:bow?3.78:2.76):normal;
        this.burst(u,x,z,y,radius,!hammer&&!(e.tuned&&sword),e.yaw,hammer||e.tuned&&sword,true);
        if(e.points)for(const p of e.points)this.burst(u,p.x,p.z,p.y,1.13,false,e.yaw);
        break;
      }
      case 'artImpact':{
        const p=e.to;
        if(u.hero==='zhuguang'||u.hero==='leisun'){
          // Fire arrows can pierce. Etch their actual flight path across
          // visible nearby ground, even when the endpoint is beyond view.
          const len=gap(p,e.start.x,e.start.z),a=aim(e.start,p);
          for(let j=1.6;j<len;j+=3.4){
            const k=j/len;
            this.burst(u,e.start.x+Math.sin(a)*j,e.start.z+Math.cos(a)*j,
              e.start.y+(p.y-1.15-e.start.y)*k,2.37,true,a,false,j===1.6);
          }
        }else this.burst(u,p.x,p.z,p.y-(u.hero==='jianchen'?1.15:0),
          u.hero==='lingxiao'?5.5:u.hero==='zhenyue'?4.4:3.6,false,aim(e.start,p),true);
        break;
      }
      case 'pulse':{
        const r=ultimates[u.hero]?.radius||5;
        this.burst(u,x,z,y,e.last?r*1.09:r*.63,false,yaw+sim.time*2.7,e.last,true);
        break;
      }
      case 'impact':case 'maul':{
        const c=e.cast;
        this.burst(u,c.x,c.z,c.y,c.r,c.kind==='wolf',yaw,c.r>3.5);
        break;
      }
      case 'parry':case 'perfect':{
        const p=guardSite(e),parry=type==='parry';
        if(u===sim.me)this.illuminate(p.x,p.y,p.z,parry?5.4:3.8,parry?'#ffd760':'#63ffe8');
        this.burst(u,p.x,p.z,y,4.11,true,parry?p.yaw:p.yaw+Math.PI,parry,true);
        break;
      }
      case 'crash':this.burst(u,x,z,y,5.88,false,yaw,true);break;
      case 'land':this.burst(u,x,z,y,2.01,false,yaw);break;
      case 'dash':case 'arts':case 'ult':
        if(!u.dash||gap(sim.me,x,z)>12)return;
        this.trails.set(u,{x,y,z});
        this.burst(u,x,z,y,2.12,true,Math.atan2(-u.dashX,-u.dashZ));break;
    }
  }
  frame(dt){
    this.fronts.frame(dt);
    if(this.wave?.w>0){
      this.wave.w+=dt/.59;
      if(this.wave.w>=1||this.fx.flash===false)this.wave.w=0;
    }
    const echo=this.queue;
    if(echo&&(echo.delay-=dt)<=0){
      const {me}=this.sim;
      const floor=this.sim.floor(echo.x,echo.z);
      if(Math.abs(echo.y-1.16-floor)<1.42)
        this.fronts.cast(me,echo.x,Math.max(floor,WATER_Y),echo.z,aim(me,echo),6.1,false,0,true);
      this.illuminate(echo.x,echo.y,echo.z,8.2,echo.c);
      if(this.fx.flash!==false)this.fx.light(echo.x,echo.y,echo.z,echo.c,29,.18);
      this.petals.gust(echo.x,echo.y-.84,echo.z,7.3);
      this.queue=null;
    }
    const impact=this.crest;
    if(impact.w>0){
      impact.z+=dt/.29;
      if(impact.z>=1)impact.w=0;
    }
    const list=this.live;
    for(let i=list.length-1;i>=0;i--)if(list[i].dead||list[i].t>=list[i].life)list.splice(i,1);
    for(const [u,p] of this.trails){
      const d=gap(p,u.x,u.z);
      if(!u.dash||u.dead)this.trails.delete(u);
      if(d<.55&&u.dash||d<.05||u.dead)continue;
      const y=this.sim.floor(p.x,p.z);
      if(p.y-y<.82&&d<4.5){
        const mat=surface(p.x,y,p.z),c=tint(u,this.sim.me);
        this.print('path',p.x,Math.max(WATER_Y,y),p.z,aim(p,u),d,mat,c,.95,.42,0);
        if(mat===river)this.water.ripple(p.x,p.z,1.16);
        if(gap(this.sim.me,u.x,u.z)<8){
          this.fx.burst(p.x,Math.max(WATER_Y,y)+.1,p.z,{c,c2:'#fff4c7',
            n:mat===river?10:4,s:.18,sp:2.64,type:mat===river?P.drop:P.spark,
            vy:1.34,g:-5,r:.28,life:.31});
        }
      }
      p.x=u.x;p.z=u.z;p.y=u.y;
    }
  }
  dispose(){
    this.crest.w=0;
    if(this.wave)this.wave.w=0;
    this.queue=null;
    this.fronts.dispose();
    this.release();
    for(const p of this.live)this.fx.free(p);
    this.trails.clear();this.live.length=0;
  }
}
