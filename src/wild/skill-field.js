/** Surface echoes are visual only. A cast can be interrupted. Only the
 * actual artImpact/pulse emitted by the simulation may root an echo. */
import * as T from 'three';
import {EXT,WATER_Y} from '../render/terrain.js';
import {meteor,relief} from './skill-reliefs.js';
import {volleyPattern} from './storm-forms.js';
import {duelView,duelMask} from '../render/duel-view.js';

const {sin,cos,hypot,atan2,PI:pi}=Math;
const profile={
  jianchen:[0,0x0089dd,0x6cffda],
  lingxiao:[1,0xd3320e,0xffa51c],
  yueying:[2,0x6124fa,0xff4ba7],
  zhuguang:[3,0xfb1334,0xff8711],
  zhenyue:[4,0xb6420d,0xffbd39],
  leisun:[5,0x4320f8,0x5dffff]
};
const capacity=44;
const vertexShader=/*glsl*/ `
${duelMask}
attribute vec4 rootPose,lifetime,medium,reliefInk,surge;
uniform float clock,style,level;
uniform sampler2D bank;
uniform vec3 pigment,trim;
varying vec4 vInk;
void main(){
  const float water=${WATER_Y.toFixed(3)};
  float age=clock-lifetime.x;
  float q=clamp(age/max(.01,lifetime.y),0.,1.);
  float grow=smoothstep(0.,.22,age);
  float cool=smoothstep(.38,1.,q);
  float pulse=clamp((clock-medium.z)*1.76,0.,1.);
  float front=clamp((clock-surge.z)*1.98,0.,1.);
  float echo=sin(3.14159*front)*surge.w;
  float stir=max(sin(3.14159*pulse),echo);
  float phase=age*8.+medium.w;
  float wet=medium.y;
  float tip=reliefInk.w;
  vec3 p=position;
  float bend=sin(phase-3.2*tip);
  if(style<.5){
    // Quartz needles tilt back and ring when crossed.
    p.y*=1.+tip*stir*.81;
    p.xz*=1.+stir*.16;
  }else if(style<1.5){
    // A pressure wave rolls across the scales, from tail to gilded edge.
    p.y*=.71+.36*sin(phase-position.z*6.)+.68*stir;
    p.z+=.19*stir*tip;
  }else if(style<2.5){
    // The reflected crescent stays on the water. Only the moth lifts.
    if(tip>0.||p.y>.025){
      float flutter=.43+.38*sin(phase*1.45)+stir*.31;
      p.y+=abs(p.x)*sin(flutter)+.68*stir;
      p.x*=cos(flutter);
      p.z+=.38*stir;
    }
  }else if(style<3.5){
    // The hot end of the fallen quill curls into the wind.
    p.x+=tip*tip*(.17*bend+.22*stir);
    p.y+=tip*(.12+.08*bend+stir*.59);
  }else if(style<4.5){
    // The gold seams flash through lifted basalt slabs when crossed.
    p.y*=.87+.12*bend+stir*.93;
    p.z+=tip*stir*.33;
  }else{
    // The two forks discharge into the floating prism.
    p.x+=.081*tip*sin(4.*phase+position.z*4.);
    p.y+=tip*(.12+.083*bend+.58*stir);
    p.z+=tip*.096*sin(phase*1.7);
  }
  p.xz*=lifetime.z*(.22+.78*grow);
  p.y*=lifetime.z*grow*(1.-.72*cool);
  float c=cos(rootPose.w),s=sin(rootPose.w);
  // Reuse the rooted geometry. Only the free end is pulled in the
  // direction of the next confirmed strike, then springs back.
  vec2 drift=tip*echo*(.41-.23*front)*surge.xy;
  vec2 xz=rootPose.xz+mat2(c,-s,s,c)*p.xz+drift;
  vec2 h=texture2D(bank,xz/${(EXT*2).toFixed(1)}+.5).rg;
  float floorY=max(water,h.g*7.96875+water);
  float coverage=1.;
  if(medium.x>0.){
    floorY=rootPose.y;
    coverage*=1.-smoothstep(max(0.,medium.x-.18),medium.x,length(xz-rootPose.xz));
  }else{
    coverage*=1.-smoothstep(.42,1.,abs(floorY-rootPose.y));
    float dry=smoothstep(water-.085,water+.055,h.r*2.5-2.);
    coverage*=mix(dry,1.-dry,wet);
  }
  float lift=.064+p.y+wet*.026*(1.+sin(phase+4.*p.z));
  vec3 pos=vec3(xz.x,floorY+lift,xz.y);
  vec4 view=viewMatrix*vec4(pos,1.);
  gl_Position=projectionMatrix*view;
  vec3 color=mix(pigment,trim,clamp(reliefInk.x,0.,1.));
  color=mix(color,trim,.56*echo*(.45+.55*tip));
  color=mix(color,vec3(.04,.48,.72),.21*wet);
  float edge=sin(phase-position.z*4.-position.y*2.);
  float k=(.78+.17*edge+.37*stir)*(1.-.37*cool);
  float opacity=coverage*grow*(1.-cool)*smoothstep(.66,2.4,-view.z);
  opacity*=duelClear(view.xyz);
  // Reserve contrast for the newly struck edge. Older impressions
  // recede first when several casters occupy the same ground.
  float local=smoothstep(.5,.89,lifetime.w);
  float hush=(1.-level)*mix(.97,.52,local)*smoothstep(.04,.44,age);
  vInk=vec4(color*reliefInk.y*k,reliefInk.z*lifetime.w*opacity*(1.-hush)*sqrt(level));
}
`;
function enamel(hero){
  const [style,body,edge]=profile[hero];
  const m=new T.ShaderMaterial({vertexShader,
    fragmentShader:'varying vec4 vInk; void main(){ gl_FragColor=vInk; }',
    uniforms:{duel:duelView,clock:{value:0},style:{value:style},bank:{value:null},level:{value:1},
      pigment:{value:new T.Color(body)},trim:{value:new T.Color(edge)}},
    depthWrite:false,transparent:true,side:T.DoubleSide});
  m.forceSinglePass=true;
  return m;
}

export class SkillField{
  constructor(stage,sim){
    this.fx=stage.vfx;this.water=stage.world.water;this.sim=sim;
    this.casts=new WeakMap();this.artYaw=new WeakMap();
    this.units=sim.units||[sim.me];
    this.batches=new Map();this.clock=0;this.nextWave=0;
    this.density=0;
  }
  batch(hero){
    let b=this.batches.get(hero);
    if(b)return b;
    // The stage VFX pool survives the transition out of character select.
    // Keep only one active mesh per hero, including during a 20-way melee.
    const key='field-'+hero;
    const g=this.fx.pool[key]?.[0]?.geometry||relief(hero,capacity);
    const e=this.fx.mesh(key,g,()=>enamel(hero),Infinity,()=>{},{order:3});
    const mesh=e.m;
    mesh.geometry.instanceCount=0;
    mesh.material.uniforms.bank.value=this.water.mat.uniforms.hm.value;
    b={e,live:[],hero,dirty:false};
    this.batches.set(hero,b);
    return b;
  }
  warm(){
    for(const hero in profile){
      const b=this.batch(hero),g=b.e.m.geometry;
      if(b.live.length)continue;
      g.attributes.lifetime.setXYZW(0,0,1,0,0);
      g.attributes.lifetime.needsUpdate=true;
      g.instanceCount=1;
    }
  }
  stamp(u,x,z,h,yaw,size,wait,life,seed){
    const sim=this.sim,own=u===sim.me;
    const gap=hypot(x-sim.me.x,z-sim.me.z);
    if(gap>(own?32:16)||Math.max(Math.abs(x),Math.abs(z))>67.6)return;
    let floor=sim.floor(x,z),deck=0;
    if(h>floor+1.25){
      for(const p of sim.peaks){
        const left=p.r-hypot(x-p.x,z-p.z);
        if(left>.09&&Math.abs(p.y-h)<.66){
          floor=p.y;deck=left;break;
        }
      }
    }
    if(Math.abs(h-floor)>1.44)return;
    const batch=this.batch(u.hero),{live}=batch;
    const limit=this.fx.q<.7?22:capacity;
    // Reserve the last quarter of each batch for the player. When full,
    // discard the oldest rival imprint before a local one.
    if(!own&&live.length>=limit*.75)return;
    if(live.length>=limit){
      const i=live.findIndex(p=>!p.own);
      live.splice(Math.max(0,i),1);
    }
    live.push({x,y:Math.max(WATER_Y,floor),z,yaw,deck,wet:floor<WATER_Y+.008,
      at:this.clock+wait,life:own?life:life*.76,size,seed,own,touched:-99,woke:false,
      dx:0,dz:0,relayAt:-99,power:0,ring:false});
    batch.dirty=true;
  }
  // A second strike drives a travelling front through existing imprints.
  // Measure along the resolved segment, never a predicted cast target.
  relay(a,b,r,delay=0){
    const dx=b.x-a.x,dz=b.z-a.z,len2=dx*dx+dz*dz,len=Math.sqrt(len2);
    let budget=this.fx.q<.7?10:18;
    for(const batch of this.batches.values()){
      for(const p of batch.live){
        if(!p.own||p.at>this.clock||this.clock-p.relayAt<.38)continue;
        const t=len2?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/len2)):0;
        const x=p.x-a.x-dx*t,z=p.z-a.z-dz*t;
        if(x*x+z*z>r*r||Math.abs(p.y-a.y-(b.y-a.y)*t)>1.15)continue;
        const d=hypot(x,z);
        const at=this.clock+delay+d*.057+Math.min(.24,len*t*.031);
        if(p.at+p.life<at+.23)continue;
        const nx=x+.56*dx,nz=z+.56*dz,scale=1/Math.max(.07,hypot(nx,nz));
        p.dx=nx*scale;p.dz=nz*scale;p.relayAt=at;
        p.power=1.23-.38*d/r;p.ring=p.wet;
        batch.dirty=true;
        if(!--budget)return;
      }
    }
  }
  follow(e){
    const {type,u,target}=e;
    if(type==='hit'&&target){
      if(!e.combo&&!e.weave&&!e.pursuit||this.lastHit===this.clock)return;
      if(e.blocked)return;
      this.lastHit=this.clock;
      this.relay(target,target,e.weave||e.pursuit||e.riposte||e.counter||e.combo>=3?4.75:2.74);
    }else if(type==='chime'&&target){
      this.relay(target,target,6.1,.345);
    }else if(type==='flowHit'){
      const r=u.hero==='zhenyue'?(e.tuned?5:4):u.hero==='jianchen'&&e.tuned?4.36:3.38;
      this.relay(e.start||u,e,r);
      if(u.hero==='lingxiao'){
        const d=e.tuned?6.2:3.52;
        this.relay(e,{x:e.x+sin(e.yaw)*d,y:e.y,z:e.z+cos(e.yaw)*d},1.7);
      }
      let a=e,i=0;
      for(const b of e.points||[]){
        this.relay(a,b,2.21,++i*.054);
        a=b;
      }
    }else if(type==='pulse'){
      this.relay(e,e,e.last?6.7:4.88);
    }else if(type==='artImpact'){
      const ray=u.hero==='zhuguang'||u.hero==='leisun';
      const b=ray||u.hero==='jianchen'?{...e.to,y:e.to.y-1.15}:e.to;
      this.relay(ray||u.hero==='yueying'?e.start:b,b,ray?2.27:4.37);
    }else if(type==='crash'||type==='parry'||type==='perfect'){
      this.relay(e,e,type==='crash'?5.88:4.11);
    }
  }
  event(e){
    const {u,type}=e;
    if(!u||!profile[u.hero])return;
    if(u===this.sim.me)this.follow(e);
    if(type==='arts'){
      this.artYaw.set(u,u.yaw);
      return;
    }
    if(type==='ult'){
      this.casts.set(u,{x:e.x,y:e.y,z:e.z,yaw:e.yaw??u.yaw,wave:0});
      return;
    }
    const ult=type==='pulse';
    if(!ult&&type!=='artImpact')return;
    const start=ult?this.casts.get(u)||{...u,wave:0}:e.start;
    const wave=ult?start.wave++:0;
    if(ult&&e.last)this.casts.delete(u);
    const goal=ult?e:e.to;
    const dx=goal.x-start.x,dz=goal.z-start.z,len=hypot(dx,dz);
    const angle=ult?start.yaw:len>.02?atan2(dx,dz):this.artYaw.get(u)??u.yaw;
    // Sample every second tip around a full arena so each nearby rival
    // can be represented before a single cast takes the entire quota.
    const sparse=u!==this.sim.me&&this.units.length>12;
    const stamp=(a,r,size,delay,i)=>{
      if(sparse&&i%2)return;
      const y=goal.y-(u.hero==='jianchen'&&!ult?1.15:0);
      this.stamp(u,goal.x+sin(a)*r,goal.z+cos(a)*r,y,a,size,delay,ult?2.35:1.94,i*2.1);
    };
    // Echo the real tip positions of the seven swords and all three
    // concentric volleys. The centre underneath the target stays clear.
    if(u.hero==='jianchen'){
      const n=ult?8+4*wave:7;
      for(let i=0;i<n;i++){
        const a=ult?angle+(i+.5)*2*pi/n:angle+(i-3)*.49;
        const r=ult?[2.93,4.53,5.87][wave]??5.87:1.6+.17*Math.abs(i-3);
        stamp(a,r,ult?1.04:.74,.12+.02*Math.abs(i-n/2),i);
      }
    }else if(u.hero==='lingxiao'){
      for(const hand of [-1,1]){
        const n=ult?12:8;
        for(let i=0;i<n;i++){
          const t=(i+.5)/n;
          const a=angle+hand*(ult?2.96-2.41*t:1.92*(1-t));
          const r=ult?4.36+.26*sin(5*pi*t):3.59+.4*t;
          stamp(a,r,ult?1.18:1,.06+.44*t,i);
        }
      }
    }else if(u.hero==='zhenyue'||(u.hero==='leisun'&&ult)){
      const {count,yaw,radius}=ult?volleyPattern(u.hero,e.wave??wave):
        {count:10,yaw:0,radius:3.46};
      for(let i=0;i<count;i++){
        const a=(e.yaw??angle)+yaw+i*2*pi/count;
        stamp(a,radius,ult?1.11:.93,ult?.123:.027,i);
      }
    }else if(u.hero==='zhuguang'&&ult){
      // Read the same landing table as the falling cores.
      for(let i=0;i<6+wave*2;i++){
        const p=meteor(wave,i);
        stamp(angle+p.angle,p.radius,p.radius<1?1.31:1,.11+.018*sin(i*3.4),i);
      }
    }else{
      const fire=u.hero==='zhuguang',electric=u.hero==='leisun',ranged=fire||electric;
      if(electric&&len<.02)return;
      const n=Math.min(16,Math.max(1,Math.ceil(len/(ranged?1.94:1.25))));
      const side=ult&&wave>0?-1:1;
      for(let i=0;i<n;i+=sparse?2:1){
        const f=(i+.5)/n,t=side===1?f:1-f;
        const offset=electric?.19*sin(13.9*t):fire?.26*sin(9*t):side*.87*cos(7*t);
        const h=start.y+(goal.y-(ranged?1.15:0)-start.y)*t;
        this.stamp(u,start.x+dx*t+cos(angle)*offset,start.z+dz*t-sin(angle)*offset,
          h,angle+(ranged?.32*sin(14*t):side*.57),ranged?1.08:.84,.038+.4*f,ult?2.3:1.88,i);
      }
    }
  }
  frame(dt){
    this.clock+=dt;
    const {units}=this;
    let impressions=0;
    for(const b of this.batches.values())impressions+=b.live.length;
    const load=Math.min(1,Math.max(0,(impressions-21)/58));
    this.density+=(load-this.density)*(1-Math.exp(-(load>this.density?9:3)*dt));
    for(const b of this.batches.values()){
      const {live}=b,m=b.e.m,g=m.geometry,v=m.material.uniforms;
      const {rootPose,lifetime,medium,surge}=g.attributes;
      v.clock.value=this.clock;
      v.level.value=(this.fx.flash===false?.27:1)*(1-.52*this.density);
      let count=0;
      for(let i=0;i<live.length;i++){
        const p=live[i],age=this.clock-p.at;
        if(age>=p.life){b.dirty=true;continue}
        live[count++]=p;
        if(age<0)continue;
        // Cap ripples globally. Drawing twenty effects should never push
        // the player's own wake out of the water simulation's ring buffer.
        if(p.wet&&!p.woke){
          p.woke=true;
          if(this.clock>=this.nextWave&&p.own){
            this.water.ripple(p.x,p.z,1.16*p.size);
            this.nextWave=this.clock+.14;
          }
        }
        if(p.ring&&this.clock>=p.relayAt){
          p.ring=false;
          if(this.clock>=this.nextWave){
            this.water.ripple(p.x,p.z,1.38*p.size);
            this.nextWave=this.clock+.17;
          }
        }
        if(age<.21||age>p.life-.43||p.touched>0)continue;
        for(const u of units){
          if(u.dead||u.air||Math.abs(u.y-p.y)>.73||u.speed<.35&&!u.dash)continue;
          const dx=p.x-u.x,dz=p.z-u.z;
          if(dx*dx+dz*dz>.69)continue;
          p.touched=this.clock;
          if(p.wet&&this.clock>=this.nextWave){
            this.water.ripple(p.x,p.z,1.27);
            this.nextWave=this.clock+.24;
          }
          b.dirty=true;break;
        }
      }
      live.length=count;
      g.instanceCount=count;
      if(!b.dirty)continue;
      for(let i=0;i<count;i++){
        const p=live[i];
        rootPose.setXYZW(i,p.x,p.y,p.z,p.yaw);
        lifetime.setXYZW(i,p.at,p.life,p.size,p.own?.92:.49);
        medium.setXYZW(i,p.deck,+p.wet,p.touched,p.seed);
        surge.setXYZW(i,p.dx,p.dz,p.relayAt,p.power);
      }
      rootPose.needsUpdate=lifetime.needsUpdate=medium.needsUpdate=surge.needsUpdate=true;
      b.dirty=false;
    }
  }
  dispose(){
    for(const {e} of this.batches.values()){
      e.m.geometry.instanceCount=0;
      e.m.material.uniforms.bank.value=null;
      this.fx.free(e);
    }
    this.batches.clear();
  }
}
