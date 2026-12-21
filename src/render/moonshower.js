import * as T from 'three';
import { shared } from './terrain.js';

// Each drop, its splash and its reflected ring share a single world-space
// landing point. Wrap the field around the lens without sliding it over terrain.
const vertexShader = /*glsl*/`
attribute vec4 seed;
uniform float clockTime;
uniform sampler2D heightMap;
uniform vec3 center;
varying vec2 v;
varying vec3 radiant;
varying float ring;
void main(){
  float f=seed.z, k=seed.w;
  float tau=clockTime*(.69+f*.33)+k*31.;
  float age=fract(tau);
  vec2 p=mod(seed.xy*46.+floor(tau)*vec2(12.9,25.1)-center.xz+23.,46.)-23.;
  float edge=1.-smoothstep(15.,22.6,length(p));
  vec2 q=p+center.xz;
  float height=textureLod(heightMap,(q+112.)/224.,0.).r*2.5-2.;
  vec3 w=vec3(q.x,max(height,-.30)+.033,q.y);
  float ok=1.-smoothstep(64.,73.,max(abs(q.x),abs(q.y)));
  float bright=step(.917,f);
  vec3 hue=mix(vec3(.23,.63,1.),vec3(1.,.45,.082),bright);
  v=position.xy;
  ring=0.;
  float glow;
  if(age<.74){
    float fall=(.74-age)*15.;
    vec3 axis=vec3(-.32+.055*cos(clockTime*.73),1.,.13);
    vec3 side=normalize(cross(axis,cameraPosition-w));
    float width=.012+.007*bright;
    w+=axis*(fall+(v.y+1.)*(.143+.115*k))+side*v.x*width;
    glow=(.18+bright*.62)*smoothstep(.0,.20,age)*(1.-.61*smoothstep(5.,9.,fall));
  }else{
    float t=(age-.74)/.26;
    ring=1.;
    w.xz+=v*(.053+t*(.35+.13*f));
    glow=(1.-t)*(1.-t)*(.68+bright*.55)*(1.-smoothstep(.14,.39,height));
  }
  float d=distance(cameraPosition,w);
  glow*=smoothstep(2.5,9.5,d)*(1.-smoothstep(34.,48.,d));
  radiant=hue*glow*edge*ok;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const fragmentShader = /*glsl*/`
varying vec2 v;
varying vec3 radiant;
varying float ring;
void main(){
  float mask;
  if(ring>.5){
    float r=length(v), w=max(.065,fwidth(r)*.83);
    mask=(1.-smoothstep(.0,w,abs(r-.78)))*.46+max(0.,1.-r*2.4);
    mask*=.55+.45*abs(v.y);
  }else mask=(1.-abs(v.x))*(1.-abs(v.y+.18)*.83);
  gl_FragColor=vec4(radiant*mask,1.);
}`;
export function moonshower(hm){
  const g=new T.InstancedBufferGeometry(), plane=new T.PlaneGeometry(2,2);
  g.setAttribute('position',plane.getAttribute('position'));
  g.setIndex(plane.index);
  const seed=new Float32Array(1600*4);
  let s=7281;
  for(let i=0;i<seed.length;i++){
    s=Math.imul(1664525,s)+1013904223|0;
    seed[i]=(s>>>0)/4294967296;
  }
  g.setAttribute('seed',new T.InstancedBufferAttribute(seed,4));
  const mat=new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{heightMap:hm,clockTime:shared.time,center:shared.hero},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  const m=new T.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=4;mat.forceSinglePass=true;
  m.name='Moon shower';m.visible=false;
  return m;
}
