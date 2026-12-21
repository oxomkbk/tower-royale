/** A pooled brushstroke. The stroke travels around an open arc, leaving
 * filaments on the inner edge. Its centre stays transparent for targeting. */
import * as T from 'three';
import {P} from '../render/vfx.js';
import {prepareApparitions} from './apparitions.js';
import {volleyContact} from './actor-arts.js';
const paints={jianchen:'#47ecff',yueying:'#bd6fff',lingxiao:'#ffbe37',zhuguang:'#ff572f'};
const white='#fff3c8',gold='#ffd967';
const mat=()=>new T.ShaderMaterial({
  side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  uniforms:{age:{value:0},tint:{value:new T.Color()},arc:{value:3},seed:{value:0}},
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
    uniform vec3 tint; uniform float age,seed;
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
      gl_FragColor=vec4(color*2.4,vis);
    }`
});
let sheet;
function stroke(f,x,y,z,yaw,bank,r,c,life,delay=0,arc=3.6,flip=1){
  sheet??=new T.PlaneGeometry(1,1,64,4);
  f.mesh('wild-ink',sheet,mat,life,(k,m)=>{
    const u=m.material.uniforms;
    u.age.value=k;u.tint.value.set(c);u.arc.value=arc;u.seed.value=bank*13;
    m.rotation.set(.02,yaw,bank,'YXZ');
    m.position.set(x,y,z);
    m.scale.set(r*flip,r,r);
  },{delay,order:8});
}
// Use the regular pool so the first heavy hit gets a linked program.
export function prepareStroke(f){
  prepareApparitions(f);
  if(!f.pool['wild-ink']?.length)stroke(f,0,-80,0,0,0,.01,white,.01);
}
export function flourish(f,s,e){
  const {u,type,target}=e;
  if(type==='pulse'){
    if(u===s.me||Math.hypot(e.x-s.me.x,e.z-s.me.z)<34)
      volleyContact(f,e,u===s.me);
    return;
  }
  if(u!==s.me)return;
  const c=paints[u.hero],{x,y,z,yaw}=u;
  if(type==='hit'&&e.combo&&!target.guard){
    const r=target.boss?1.2:target.beast?.55:.35;
    const px=e.x-Math.sin(yaw)*r,pz=e.z-Math.cos(yaw)*r,h=e.y;
    f.one(px,h,pz,{type:P.star,c:white,c2:c,s:e.heavy?1.21:.69,life:.12});
    f.burst(px,h,pz,{type:P.spark,c,c2:white,n:e.heavy?14:7,s:.22,
      vx:Math.cos(yaw)*(e.combo===2?-5:5),vz:-Math.sin(yaw)*(e.combo===2?-5:5),vy:e.combo===4?7:1,sp:3,life:.32,g:-9});
    if(e.combo===3)stroke(f,x,y+1,z,yaw,-.93,3.2,c,.31,0,2.7);
  }else if(type==='finisher'){
    const tx=target.x,tz=target.z;
    for(const i of [-1,1]){
      stroke(f,x,y+.94,z,yaw,i*1.34,2.74,i===1?c:gold,.43,i===1?0:.047,3.62,i);
    }
    f.helix(tx,target.y,tz,.84,3.65,c,white,{dur:.44});
    f.ring(tx,tz,2.35,c,white,{y:target.y+.085,dur:.36});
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
