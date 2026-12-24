/** A pooled brushstroke. The stroke travels around an open arc, leaving
 * filaments on the inner edge. Its centre stays transparent for targeting. */
import * as T from 'three';
import {prepareApparitions} from './apparitions.js';
import {volleyContact} from './actor-arts.js';
import {prepareWave,rising} from './edge-wave.js';
import {clash,pursuitSlope} from './contact.js';
import {strikeSite} from './weight-transfer.js';
import {prepareWake} from './blade-wake.js';
import {prepareFlights} from './weapon-flights.js';
import {mark} from './impact-marks.js';
import {prepareTuned} from './tuned-links.js';
const paints={jianchen:'#47ecff',yueying:'#bd6fff',lingxiao:'#ffbe37',zhuguang:'#ff572f',
  zhenyue:'#ffad50',leisun:'#8981ff'};
const white='#fff3c8',gold='#ffd967';
const mat=()=>new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true,
  uniforms:{age:{value:0},tint:{value:new T.Color()},arc:{value:3},seed:{value:0},gain:{value:1}},
  vertexShader:`
    uniform float age,arc,seed;
    varying vec2 v;
    void main(){
      v=uv;
      float a=(uv.x-.5)*arc+age*.46;
      float edge=sin(3.14159265*uv.x);
      float w=(uv.y-.5)*edge;
      float r=.8+.24*age+.24*w;
      vec3 p=vec3(sin(a)*r, .045*sin(2.*a+age*4.+seed)+w*.37, cos(a)*r);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
  fragmentShader:`
    uniform vec3 tint; uniform float age,seed,gain;
    varying vec2 v;
    void main(){
      float t=v.x, y=v.y;
      float head=1.-smoothstep(age*2.06,age*2.06+.055,t);
      float tail=smoothstep(age*1.65-.77,age*1.65-.29,t);
      float flow=t*21.-age*19.+seed;
      float fil=sin(flow*.7+y*24.)*.037+sin(flow*1.8+y*40.)*.016;
      float line=abs(y-.75-fil*.46);
      float silk=pow(.5+.5*cos((y+fil)*61.+t*8.-age*10.),5.);
      float core=exp(-line*55.)+exp(-line*11.)*.48;
      float mist=sin(y*3.141593)*(.21+silk*.39);
      vec3 color=tint*(mist+core*1.46)+vec3(.74,.94,1.)*core;
      float vis=tail*head*(1.-age*age)*smoothstep(.0,.18,t)*smoothstep(0.,.1,1.-t);
      gl_FragColor=vec4(color*2.11,vis*gain);
    }`
});
let sheet;
function stroke(f,x,y,z,yaw,bank,r,c,life,delay=0,arc=3.6,flip=1){
  sheet??=new T.PlaneGeometry(1,1,64,4);
  f.mesh('wild-ink',sheet,mat,life,(k,m)=>{
    const u=m.material.uniforms;
    u.age.value=k;u.tint.value.set(c);u.arc.value=arc;u.seed.value=bank*13;
    u.gain.value=(f.flash===false?.4:1)*(.43+.57*(f.crowd??1));
    m.rotation.set(.02,yaw,bank,'YXZ');
    m.position.set(x,y,z);
    m.scale.set(r*flip,r,r);
  },{delay,order:8});
}
// Use the regular pool so the first heavy hit gets a linked program.
export function prepareStroke(f){
  prepareFlights(f);
  prepareTuned(f);
  prepareWake(f);
  prepareWave(f);
  prepareApparitions(f);
  if(!f.pool['wild-ink']?.length)stroke(f,0,-80,0,0,0,.01,white,.01);
}
// A hit can resolve several targets in the same simulation tick. Prefer
// special strikes to ordinary third cuts and leave the victim's centre open.
const lastMark=new WeakMap();
function struck(f,s,e){
  const {u,target:v,counter,riposte,weave,combo,pursuit}=e;
  if(!v||(!riposte&&!counter&&!weave&&!pursuit&&combo!==3))return;
  const a=Math.atan2(v.x-u.x,v.z-u.z);
  if(e.blocked??(v.guard&&Math.cos(v.yaw-a)<-.12))return;
  if(lastMark.get(s)===s.tick)return;
  const special=riposte||counter||weave||pursuit;
  if(!special&&(u.notes===2||f.live?.length>42||f.q<.7))return;
  lastMark.set(s,s.tick);
  const {x,y,z}=strikeSite(e);
  const bank=riposte?-.39:counter?.41:pursuit?pursuitSlope[u.hero]:weave?.19:-.12;
  // The edge punches through first. Leave the crest just past the target
  // so it remains visible beside the weapon during a pursuit hit stop.
  const lead=pursuit?.46:0;
  mark(f,u.hero,x+Math.sin(a)*lead,y,z+Math.cos(a)*lead,a,
    pursuit?1.03:special?.96:.75,bank,special?.41:.18,pursuit?.047:.024);
}
export function flourish(f,s,e){
  const {u,type,target}=e;
  if(type==='pulse'){
    if(u===s.me||Math.hypot(e.x-s.me.x,e.z-s.me.z)<34)
      volleyContact(f,e,u===s.me);
    return;
  }
  if((type==='guard'||type==='parry'||type==='perfect')&&(u===s.me||target===s.me)){
    clash(f,e,u===s.me);
    return;
  }
  if(u!==s.me)return;
  const c=paints[u.hero],{x,y,z,yaw}=u;
  if(type==='hit'){
    struck(f,s,e);
  }else if(type==='plunge'){
    rising(f,u,e.followup?gold:c,true);
  }else if(type==='finisher'){
    rising(f,target,c);
    if(lastMark.get(s)!==s.tick){
      mark(f,u.hero,target.x,target.y+.72,target.z,yaw,1.22,-.17,1.06,.034);
      lastMark.set(s,s.tick);
    }
    stroke(f,x,y+1.11,z,yaw,-1.24,3.34,gold,.362,.048,3.62,-1);
  }else if(type==='ult'){
    if(u.hero==='jianchen'){
      stroke(f,x,y+.33,z,e.yaw,.123,3.1,c,.39,.078,4.24);
      stroke(f,x,y+.56,z,e.yaw+Math.PI,-.131,4.66,gold,.49,.23,4.17,-1);
    }else if(u.hero==='yueying'){
      const {to}=e;
      for(const sign of [-1,1])
        stroke(f,to.x,to.y+1.09,to.z,e.yaw,.89*sign,2.51,sign>0?white:c,.38,sign>0?.25:.089,3.34,sign);
    }else if(u.hero==='lingxiao'){
      stroke(f,x,y+.47,z,e.yaw,.08,5.45,gold,.54,.245,4.69);
    }
  }
}
