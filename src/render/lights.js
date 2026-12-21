/** The river carries small lotus candles while paper lanterns drift outside the
 * playable valley. One instanced hull and one halo sheet for all of them. */
import * as T from 'three';
import { groundY, WATER_Y, shared } from './terrain.js';
import { riverOffset, FOUNTAINS, pitDist } from '../sim/map.js';
import { Rand } from './noise.js';

const TAU=Math.PI*2;
const hullVS = /* glsl */`
attribute vec4 light;
attribute float phase;
varying vec2 v;
varying float seed;
uniform float time;
vec3 drift(float q, float size){
 float a=time*(.36+.06*cos(q*3.))+q;
 return vec3(cos(a)*.11,sin(a*.9)*.036,sin(a)*.1)*min(1.,size*4.);
}
void main(){
  v=uv;seed=phase;
  vec3 center=light.xyz+drift(phase,light.w);
  if(light.w>1.)center.y+=4.*sin(time*.18+phase);
  vec3 local=position;
  #ifdef AURA
    vec4 p=modelViewMatrix*vec4(center+vec3(0.,light.w*.1,0.),1.);
    p.xy+=local.xy*light.w*5.6;
    gl_Position=projectionMatrix*p;
  #else
    gl_Position=projectionMatrix*modelViewMatrix*vec4(center+local*light.w,1.);
  #endif
}`;
const hullFS = /* glsl */`
varying vec2 v;
varying float seed;
uniform float time;
void main(){
  float j=sin(time*3.+seed)*.09+cos(seed*12.+time*6.)*.04;
  #ifdef AURA
    vec2 d=abs(v-.5);
    float r=dot(d,d);
    float fall=exp(-r*32.)*.21+exp(-r*166.)*.6;
    gl_FragColor=vec4(vec3(1.,.29,.052)*fall*.64*(1.+j),1.);
  #else
    float ribs=abs(sin(v.x*25.1327));
    float r=smoothstep(.03,.16,ribs);
    float flame=pow(1.-min(1.,abs(v.y-.36)*1.5),1.65);
    vec3 c=mix(vec3(.7,.046,.012), vec3(3.95,1.42,.235),clamp(flame+j,0.,1.))*(.74+.26*r);
    c*=.26+.74*smoothstep(.05,.1,v.y)*(1.-smoothstep(.92,.96,v.y));
    gl_FragColor=vec4(c,1.);
  #endif
}`;

export function lanterns(data) {
  const group = new T.Group();
  const shape=[[0,-.52],[.3,-.52],[.31,-.43],[.36,-.32],[.45,.25],[.43,.39],[.38,.5],[.31,.53],[0,.54]];
  for(const halo of [false,true]){
    const geom=halo ? new T.PlaneGeometry(1,1) : new T.LatheGeometry(shape.map(([a,b])=>new T.Vector2(a,b)),16);
    const g=new T.InstancedBufferGeometry();
    g.index=geom.index;g.setAttribute('position',geom.attributes.position); g.setAttribute('uv',geom.attributes.uv);
    g.setAttribute('light',new T.InstancedBufferAttribute(new Float32Array(data),4));
    g.setAttribute('phase',new T.InstancedBufferAttribute(Float32Array.from({length:data.length/4},(_,i)=>i*2.318),1));
    g.instanceCount=data.length/4;
    const material=new T.ShaderMaterial({
      defines:halo?{AURA:1}:{}, uniforms:{time:shared.time}, vertexShader:hullVS,fragmentShader:hullFS,
      transparent:halo, blending:halo?T.AdditiveBlending:T.NormalBlending,depthWrite:!halo
    });
    const mesh=new T.Mesh(g,material);
    mesh.frustumCulled=false;mesh.renderOrder=halo?5:0;group.add(mesh);
  }
  return group;
}

export function valleyLights(){
  const rng=new Rand(2429), lamps=[];
  for(let i=0;i<245;i++){
    const a=i*2.391,d=rng.r(102,155);
    lamps.push(Math.cos(a)*d,rng.r(7,43),Math.sin(a)*d,rng.r(1.04,2.18));
  }
  for(let t=-86;t<86;t+=rng.r(5.6,9)){
    for(let i=0;i<3;i++){
      const s=riverOffset(t)+(i===0?1:-1)*rng.r(3.6,5.7);
      const x=(t+s)*.7071,z=(t-s)*.7071;
      if(groundY(x,z)>WATER_Y-.14||pitDist(x,z)<1||Math.abs(t)<10) continue;
      const size=rng.r(.26,.42);
      lamps.push(x,WATER_Y+size*.43,z,size);
    }
  }
  const group=lanterns(lamps);
  // Drift along the rim of each fountain. The pair of trails never cross
  // the central spawn point where silhouettes and health bars must stay clear.
  const pos=[],seed=[],colors=[];
  FOUNTAINS.forEach(({x,z},team)=>{
    for(let i=0;i<230;i++){
      const s=rng.n(),a=i*2.4;
      pos.push(x,groundY(x,z)+.12,z);
      seed.push(a,s,rng.n());
      colors.push(...(i%5===0?[1,.53,.1]:team?[1,.18,.05]:[.09,.7,1]));
    }
  });
  const g=new T.BufferGeometry();
  for(const [k,v] of [['position',pos],['seed',seed],['tint',colors]])g.setAttribute(k,new T.Float32BufferAttribute(v,3));
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,uniforms:{time:shared.time},
    vertexShader:`
      uniform float time;attribute vec3 seed,tint;varying vec3 hue;
      void main(){
        float h=fract(seed.z+time*(.08+.14*seed.y));
        float angle=seed.x+.32*time+h*.48;
        vec3 p=position+vec3(cos(angle),0.,sin(angle))*(5.05+1.62*seed.y-h*.33);
        p.y+=h*h*4.;
        hue=tint*pow(sin(h*3.14159),1.3)*(.8+1.1*seed.y);
        vec4 q=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp((80.+230.*seed.z)/max(1.,-q.z),1.,38.);
      }`,
    fragmentShader:`
      varying vec3 hue;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float d=dot(p,p);
        float s=exp(-d*66.)+exp(-d*19.)*.21+exp(-min(p.x,p.y)*42.-length(p)*6.);
        gl_FragColor=vec4(hue*s,1.);
      }`
  });
  const stars=new T.Points(g,m);stars.frustumCulled=false;stars.renderOrder=6;group.add(stars);
  return group;
}
