/** A guard contact and its return share a world-space point. The arena
 * reports the defender first for the bind, then the attacker on the hit.
 * Keep the snapshot here so neither the rig nor simulation must retain it. */
import * as T from 'three';
import {LOOKS} from '../data/looks.js';
import {guards} from './forms.js';

const key='wild-bind',slots=4,batches=new WeakMap();
const block=0,parry=1,broken=2,evade=3,riposte=4,counter=5;
const duration=[.248,.368,.464,.338,.257,.304];
const bound=(n,r)=>Math.max(-r,Math.min(r,n));
export function guardSite(e){
  const {u,target:v}=e;
  const x=v.x-u.x,z=v.z-u.z,d=Math.hypot(x,z);
  const yaw=d>.001?Math.atan2(x,z):u.yaw||0;
  const sn=Math.sin(yaw),cs=Math.cos(yaw);
  const incoming=!e.arrow&&v.lastClash?.target===u?v.lastClash.combo:0;
  const cross=incoming?Math.sin((v.slashYaw??yaw+Math.PI)-yaw):0;
  const pose=guards[LOOKS[u.hero]?.weapon]||guards.jian;
  const offAxis=Math.sin(yaw-(u.yaw??yaw));
  const side=Math.abs(offAxis)<.126?pose.foot:Math.sign(offAxis);
  const reach=Math.min(d*.56,Math.max(pose.right[2],pose.left[2])+.25+pose.depth*.49);
  const height=(pose.right[1]+pose.left[1])*.5+.11+bound((v.y-u.y)*.32,.21)+
    (incoming===3?.14:incoming===4?-.16:0);
  if(e.type==='perfect'){
    // Show the near miss behind the departing shoulder. A forward roll
    // leaves the missed edge to one side, out of the character's face.
    const dx=u.dashX||0,dz=u.dashZ||0;
    const slip=dx*cs-dz*sn,hand=Math.abs(slip)>.12?Math.sign(slip):side;
    const offset=.46-.28*Math.abs(slip);
    return {x:u.x-dx*.51-hand*cs*offset,y:u.y+.93,z:u.z-dz*.51+hand*sn*offset,
      yaw:dx||dz?Math.atan2(dx,dz):yaw,side:hand};
  }
  const slide=bound(cross*d*.31+side*.094,reach*.37);
  return {x:u.x+reach*sn+slide*cs,y:u.y+height,z:u.z+reach*cs-slide*sn,yaw,side};
}

// Four folded filaments and sixteen smaller metal splinters, one draw
// across both fighters. No full-screen texture or per-particle object.
let sheet;
function geometry(){
  if(sheet)return sheet;
  const xyz=[],index=[];
  for(let i=0;i<20;i++){
    const n=i<4?16:3;
    for(let j=0;j<=n;j++){
      const k=xyz.length/3;
      for(const h of [-1,.42,1])xyz.push(j/n,h,i);
      if(j)for(let a=k;a<k+2;a++)index.push(a-3,a,a+1,a-3,a+1,a-2);
    }
  }
  sheet=new T.InstancedBufferGeometry();
  sheet.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  sheet.setIndex(index);
  sheet.instanceCount=slots;
  return sheet;
}
const vectors=()=>({value:Array.from({length:slots},()=>new T.Vector4())});
function paint(){
  const m=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{clock:{value:0},root:vectors(),span:vectors(),path:vectors(),ink:vectors()},
    vertexShader:/* glsl */`
      uniform vec4 root[4],span[4],path[4],ink[4];
      uniform float clock;
      varying vec4 pigment;
      float noise1d(float x){return fract(sin(71.13*x+14.8)*17291.65);}
      void main(){
        int id=gl_InstanceID;
        vec4 site=root[id],timing=span[id],curve=path[id],color=ink[id];
        float age=(clock-timing.x)/max(.01,timing.y);
        float t=position.x,h=position.y,i=position.z;
        float mode=timing.z,hand=timing.w;
        float side=mod(i,2.)*2.-1.,pair=floor(i*.5);
        float r=noise1d(i+curve.z),s=noise1d(i+curve.z+12.);
        bool chip=i>=4.;
        float delay=chip?r*.12:pair*.075;
        if(color.w<=0.||age<delay||age>=1.||i>=curve.w){
          pigment=vec4(0.);gl_Position=vec4(2.,2.,2.,1.);return;
        }
        float k=(age-delay)/(1.-delay);
        float release=1.-pow(1.-k,3.);
        float ridge=sin(3.14159*t);
        float bevel=1.-abs(h);
        vec3 p;
        float op;
        if(chip){
          float head=release*(.75+1.47*r);
          float len=(.28+.54*s)*(1.-k);
          float l=mix(max(.0,head-len),head+.088,t);
          float width=ridge*(.019+.033*r)*(1.-.78*k);
          // A glance slides along the steel. A successful parry drives
          // sparks back at the attacker. Broken plates fall inward.
          vec3 dir=vec3(hand*(.42+.64*s),s-.3,.22+r*.35);
          if(mode==1.)dir=vec3(side*(.23+.72*s),s*.92-.2,.6+r*.84);
          if(mode==2.){
            dir=vec3(side*(.24+.58*s),s*.87-.12,-.16-r*.42);
            width*=2.1;
          }
          if(mode==3.)dir=vec3(side*(.12+.21*r),s-.37,-.38-r*.61);
          if(mode>=4.)dir=vec3(hand*(.2+.39*r),s-.19,.21+.74*r);
          p=dir*l+width*vec3(h*cos(i+k*6.),h,bevel);
          p.y-=(mode==2.?2.9:.93)*k*k;
          op=(.37+.57*t)*(1.-smoothstep(.44,1.,k));
        }else{
          float head=.27+.73*smoothstep(0.,.34,k);
          float tail=.93*smoothstep(.16,.94,k);
          float u=mix(tail,head,t);
          float w=(.105-.044*pair)*ridge*(1.-k);
          float bow=sin(3.14159*u);
          if(mode<=2.){
            float l=side*u*(.87+.23*pair);
            float tilt=hand*(pair<.5?.62:-.72);
            p=vec3(l,l*tilt+h*w,.28*bow+bevel*w-.14*release);
            if(mode==0.)p.x+=hand*.54*release;
            if(mode==1.){
              p.x+=side*.31*bow;
              p.z+=smoothstep(.03,.63,k)*(1.64-.63*u);
              p.y+=.44*release;
            }
            if(mode==2.){
              p.x+=side*.87*k;
              p.y-=2.24*k*k;
              p.z-=.54*release;
            }
          }else if(mode==3.){
            // Cross the gap where the body used to be, then peel back.
            p=vec3(side*(.09+u*.68+bow*.31)+w*h,
              side*(.33-.66*u)+pair*.52+bevel*w,-u*1.83+.32*bow);
          }else{
            // The head is at the confirmed hit on the very first frame.
            // Retract the tail from the old bind, then pass the target.
            float q=mix(smoothstep(.0,.69,k),1.+.37*release,t);
            float arc=sin(3.14159*q);
            p=vec3((hand*(mode==4.?.48:1.04)+side*(.18+pair*.15))*arc+w*bevel,
              q*curve.y+arc*(.31*side+.19*pair)+h*w,q*curve.x);
          }
          op=(1.-.37*pair)*(1.-smoothstep(.22,.88,k));
        }
        if(mode>=4.&&chip)p.yz+=curve.yx;
        float sn=sin(site.w),cs=cos(site.w);
        p.xz=mat2(cs,-sn,sn,cs)*p.xz;
        vec4 view=viewMatrix*vec4(site.xyz+p,1.);
        float rim=step(.8,h);
        vec3 base=color.rgb*(.16+.78*bevel);
        vec3 light=color.rgb*1.52+vec3(1.07,.98,.82)*(1.-k);
        pigment=vec4(mix(base,light,rim),op*color.w*smoothstep(.84,2.55,-view.z));
        gl_Position=projectionMatrix*view;
      }
    `,
    fragmentShader:'varying vec4 pigment;void main(){gl_FragColor=pigment;}'
  });
  m.forceSinglePass=true;
  return m;
}
const tick=(k,m,t=0)=>{m.material.uniforms.clock.value=t};
function create(f){
  const entry=f.mesh(key,geometry(),paint,.01,tick,{order:9});
  for(const color of entry.m.material.uniforms.ink.value)color.w=0;
  return entry;
}
export function prepareBinds(f){
  if(!f.pool[key]?.length)create(f);
}
function draw(f,b,site,mode,own,tint,length=0,dy=0){
  let e=b.entry;
  if(!e||e.dead||!f.live.includes(e))b.entry=e=create(f);
  const {root,span,path,ink}=e.m.material.uniforms,now=e.t||0;
  // Reserve a pair of slots per side. Incoming cleaves cannot displace
  // the player's own successful parry or its immediate answer.
  let slot=own?0:2;
  const span0=span.value[slot],span1=span.value[slot+1];
  if(ink.value[slot].w&&now<span0.x+span0.y&&
    (!ink.value[slot+1].w||now>=span1.x+span1.y||span1.x<span0.x))slot++;
  const crowded=f.crowd<.72||f.q<.7;
  const gain=(own?.97:.79)*(f.flash===false?.44:1)*(crowded?.75:1);
  const c=b.color.set(tint);
  root.value[slot].set(site.x,site.y,site.z,site.yaw);
  span.value[slot].set(now,duration[mode],mode,site.side);
  path.value[slot].set(length,dy,((f.time||0)%9)+slot*2.5,crowded?10:mode===block?13:20);
  ink.value[slot].set(c.r,c.g,c.b,gain);
  e.life=Math.max(e.life,now+duration[mode]);
}
export function intercept(f,e,own){
  const {u,target}=e;
  const mode=e.type==='perfect'?evade:e.type==='parry'?parry:u.guardBreak?broken:block;
  let b=batches.get(f);
  if(!b){
    b={entry:null,defense:new WeakMap(),color:new T.Color(),block:[-1,-1]};
    batches.set(f,b);
  }
  const now=f.time||0;
  if(mode===block){
    const side=own?0:1,age=now-b.block[side];
    if(age>=0&&age<.073)return;
    b.block[side]=now;
  }
  const site=guardSite(e);
  if(mode===evade||mode===parry&&!e.arrow)b.defense.set(u,{target,site,mode,now});
  const tint=mode===broken?0xff4031:!own?0xff843c:
    mode===parry?0xffc33e:mode===evade?0x37ffe1:0x74c4ff;
  draw(f,b,site,mode,own,tint);
  return site;
}
export function returnEdge(f,e,own,hit,tint){
  const b=batches.get(f),guard=b?.defense.get(e.u);
  if(!guard||e.blocked||guard.target!==e.target)return;
  const age=(f.time||0)-guard.now;
  if(age<0||age>1.2||!(e.riposte&&guard.mode===parry||e.counter&&guard.mode===evade))return;
  b.defense.delete(e.u);
  const p=guard.site,dx=hit.x-p.x,dz=hit.z-p.z,dy=hit.y-p.y;
  const length=Math.hypot(dx,dz);
  if(length<.35||length>5.9||Math.abs(dy)>2.2)return;
  draw(f,b,{...p,yaw:Math.atan2(dx,dz)},e.riposte?riposte:counter,own,tint,length,dy);
}
