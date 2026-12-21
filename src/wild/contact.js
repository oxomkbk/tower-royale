/** Combat-only strokes. A hit is one world-space fan, plus pooled particles.
 * No new light sources or scene traversals in the render loop. */
import * as T from 'three';
import {P} from '../render/vfx.js';

export const edgeTint={jianchen:'#44e9ff',yueying:'#c688ff',lingxiao:'#ffb739',zhuguang:'#ff7139'};
const warm='#ffba60',frost='#c6fbff',pearl='#fff4cb';
let spray;
function fan(){
  const xyz=[],uv=[];
  // Broad central cuts and tapering fragments, with a few in the depth axis.
  for(let i=0;i<28;i++){
    const main=i<2;
    const a=i===0?0:i===1?Math.PI:i*2.39996;
    const len=main?1.27:.38+(.5+.5*Math.sin(i*89.65))*.63;
    const width=main?.072:.022+.013*Math.sin(i*75.19);
    const x=Math.cos(a),y=Math.sin(a),z=Math.sin(i*.74)*.56;
    for(const [t,side] of [[0,0],[.27,1],[1,0],[0,0],[1,0],[.27,-1]]){
      xyz.push(t*x*len-side*width*y,t*y*len+side*width*x,z*t);
      uv.push(t,i);
    }
  }
  spray=new T.BufferGeometry();
  spray.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  spray.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return spray;
}
function flare(){
  const m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{age:{value:0},tint:{value:new T.Color()}},
    vertexShader:`
      uniform float age;
      varying vec2 v;
      void main(){
        v=uv;
        float dist=1.-pow(1.-age,3.);
        vec3 p=position*(.27+.86*dist);
        float f=step(1.5,uv.y);
        p+=normalize(position+vec3(.00001))*dist*f*(.22+.21*sin(3.6*uv.y));
        p.y-=f*age*age*.41;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform vec3 tint;
      uniform float age;
      void main(){
        float mainBeam=1.-step(1.5,v.y);
        float life=1.-smoothstep(.04,mix(.8+.17*sin(v.y*11.),.51,mainBeam),age);
        float cut=smoothstep(age*.32,age*.32+.12,v.x)*(1.-smoothstep(.22,1.,v.x));
        vec3 c=mix(vec3(1.6,1.47,.99),tint*2.35,min(1.,v.x*1.36+age));
        gl_FragColor=vec4(c,life*cut);
      }`
  });
  m.forceSinglePass=true;
  return m;
}
function sparks(f,x,y,z,dir,bank,size,color){
  f.mesh('wild-contact',spray||fan(),flare,.255,(k,m)=>{
    m.material.uniforms.age.value=k;
    if(k===0){
      m.material.uniforms.tint.value.set(color);
      m.position.set(x,y,z);m.rotation.set(0,dir,bank,'YXZ');m.scale.setScalar(size);
    }
  },{order:9});
}
export function prepareContact(f){sparks(f,0,-50,0,0,0,.001,warm)}
export function contact(f,e,own){
  const {u,target:v,combo,heavy,counter}=e;
  const angle=Math.atan2(v.x-u.x,v.z-u.z),s=Math.sin(angle),c=Math.cos(angle);
  const face=v.boss?1.22:v.kind==='golem'?.72:v.beast?.52:v.guard?.62:.37;
  const x=v.x-s*face,z=v.z-c*face,y=e.y+(combo===4?-.13:0);
  const hue=v.guard?frost:counter?'#74ffdd':combo>=3?warm:own?edgeTint[u.hero]:warm;
  const strength=(counter?1.46:heavy?1.23:.85)*(own?1:.7);
  const bank=counter?.85:[0,-.19,.36,-.94,1.34][combo];
  sparks(f,x,y,z,angle,bank,strength,hue);
  if(own&&!v.guard){
    f.light(x,y,z,hue,heavy?15:8,.135);
    if(counter){
      f.slash(x,y,z,angle,2.23,frost,hue,{tilt:-.88,dur:.26,a:.69});
      f.ring(x,z,2.9,hue,pearl,{dur:.37,y:v.y+.12,a:.67});
    }
  }else{
    f.burst(x,y,z,{type:P.spark,c:hue,c2:pearl,n:10,s:.21,sp:6,life:.27,g:-8});
  }
}
export function slipstream(f,u,local){
  const {x,y,z,dashX:dx,dashZ:dz}=u;
  const color=local?edgeTint[u.hero]:'#ff8e54';
  f.burst(x,y+.13,z,{type:P.spark,c:color,c2:frost,n:local?15:5,s:.17,sp:2.25,life:.35,
    g:-6,vx:-dx*6,vz:-dz*6,vy:1.3,drag:4});
  if(!local)return;
  for(const sign of [-1,1]){
    const tail=new T.Vector3(),height=sign===1?.22:.89;
    f.ribbon(()=>!u.dash||u.dead||u.shadowStep?null:
      tail.set(u.x+sign*dz*.25,u.y+height+Math.sin(u.dash*14)*.16,u.z-sign*dx*.25),
      sign===1?.11:.16,color,pearl,1.14);
  }
  f.one(x,y+.18,z,{type:P.star,c:color,c2:frost,s:.66,life:.14});
}
