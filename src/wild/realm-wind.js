/** Loose blossoms in world space. The GPU lifts them where a blade, landing
 * or gust actually crosses the ground. Only the nearby tiles are uploaded,
 * when the camera enters a new tile, and all petals use one draw. */
import * as T from 'three';
import { Rand } from '../render/noise.js';
import { ultimates } from './ultimates.js';

const tileSize=8,span=2,count=52;
const cells=new Map();

function tile(i,j,floor){
  const id=(i+32)*128+j;
  let data=cells.get(id);
  if(data)return data;
  const rand=new Rand(301*id);
  data=new Float32Array(count*4);
  let x,z;
  for(let n=0;n<count;n++){
    // Patchy drifts leave large areas of the paving clean.
    if(n%5===0||n<22){x=(i+rand.n())*tileSize;z=(j+rand.n())*tileSize}
    const px=x+rand.r(-.42,.42),pz=z+rand.r(-.34,.34);
    data[4*n]=px;data[4*n+1]=Math.max(-.3,floor(px,pz))+.036;
    data[4*n+2]=pz;data[4*n+3]=rand.n();
  }
  cells.set(id,data);
  return data;
}

const vs=/* glsl */`
  attribute vec4 site;
  uniform float clock,wind;
  uniform vec4 wave[4];
  uniform vec4 spread;
  uniform vec3 petal;
  uniform vec4 stride;
  varying vec4 vColor;
  void main(){
    vec3 p=site.xyz;
    float d=distance(p,cameraPosition);
    float seed=site.w,phase=seed*82.631;
    vec2 drift=vec2(0.);
    float flight=0.;
    // Each gust expands at 25 m/s. The spring-like return is stretched
    // horizontally so the airborne petal doesn't retrace its outward arc.
    for(int i=0;i<4;i++){
      vec3 delta=p-wave[i].xyz;
      float r=spread[i];
      if(dot(delta,delta)>r*r||wave[i].w>1.5)continue;
      float h=length(delta);
      float age=clamp((wave[i].w-.04*h)/(.72+.41*seed),0.,1.);
      float push=sin(3.14159*age)*(1.-smoothstep(.0,r,h));
      vec2 dir=delta.xz/max(.23,h);
      drift+=push*(dir*(1.36-age)+vec2(-dir.y,dir.x)*(.35+age));
      flight+=push*(.29+.69*seed)*min(1.7,r*.32);
    }
    vec2 foot=p.xz-stride.xy;
    float trail=1.-smoothstep(.06,1.26,length(foot));
    float stepWind=trail*stride.w*(1.-smoothstep(.19,.72,abs(stride.z-p.y)));
    float sway=sin(.71*clock+p.x*.74+p.z*.36);
    float breeze=wind*pow(max(0.,sway),6.)*max(0.,sin(phase));
    float height=min(1.62,flight+.12*breeze+.17*stepWind);
    p.xz+=drift*(.64+.69*seed)+foot*stepWind*.94+vec2(.36,.13)*breeze;
    p.y+=height+.018*abs(sway);
    float theta=phase+.22*breeze+flight*3.+height*cos(phase);
    float tumble=.12+.05*sway+height*5.84;
    float u=position.x,v=position.y;
    float scale=.053+.059*seed;
    vec2 along=vec2(cos(theta),sin(theta));
    p.xz+=scale*(along*(v-.42)*1.72+vec2(-along.y,along.x)*cos(tumble)*u);
    p.y+=scale*(sin(tumble)*u+v*v*.19);
    vec3 tone=mix(petal,vec3(1.,.68,.14),step(.79,seed));
    tone=mix(tone,vec3(1.15,.91,.88),v*v*.55);
    float shine=.4+.33*v+.16*sin(phase)+min(.87,height)*.82;
    float opacity=smoothstep(1.34,2.65,d)*(1.-smoothstep(10.,15.,d));
    vColor=vec4(tone*shine,opacity*(.66+.27*v));
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;

export class FallenPetals {
  constructor(clock,floor){
    this.floor=floor;
    this.wind={value:1};
    const g=new T.InstancedBufferGeometry(),p=[],idx=[];
    for(let i=0;i<=6;i++){
      const t=i/6,w=.55*Math.sin(Math.PI*t**1.35);
      p.push(-w,t,0,w,t,0);
      if(i){const n=i*2;idx.push(n-2,n-1,n,n-1,n+1,n)}
    }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setIndex(idx);
    g.instanceCount=(span*2+1)**2*count;
    this.sites=new T.InstancedBufferAttribute(new Float32Array(g.instanceCount*4),4);
    this.sites.setUsage(T.DynamicDrawUsage);
    g.setAttribute('site',this.sites);
    this.wave=Array.from({length:4},()=>new T.Vector4(0,0,0,2));
    this.radius=new T.Vector4(0,0,0,0);
    this.tint=new T.Color();
    this.stride=new T.Vector4();
    this.next=0;
    const m=new T.ShaderMaterial({
      side:T.DoubleSide,depthWrite:false,transparent:true,forceSinglePass:true,
      uniforms:{clock,wind:this.wind,wave:{value:this.wave},spread:{value:this.radius},
        petal:{value:this.tint},stride:{value:this.stride}},
      vertexShader:vs,
      fragmentShader:'varying vec4 vColor; void main(){ gl_FragColor=vColor; }'
    });
    this.mesh=new T.Mesh(g,m);
    this.mesh.renderOrder=2;
    this.mesh.frustumCulled=false;
  }
  gust(x,y,z,r){
    const slot=this.next++%4;
    this.wave[slot].set(x,y,z,0);
    this.radius.setComponent(slot,r);
  }
  event(e,me){
    const {type,u,x,y,z,target}=e;
    if(!u||Math.abs(x-me.x)>19||Math.abs(z-me.z)>19)return;
    if(type==='pulse')this.gust(x,y,z,(ultimates[u.hero]?.radius||5.6)+.9);
    else if(type==='crash')this.gust(x,y,z,5.7);
    else if(type==='parry')this.gust(x,y,z,3.6);
    else if(type==='land'||type==='dash')this.gust(x,y,z,type==='dash'?2.9:1.98);
    else if(type==='hit'&&e.combo&&target){
      if(this.recent===u&&this.hitTime===this.time)return;
      this.recent=u;this.hitTime=this.time;
      this.gust(x,target.y,z,e.heavy?3.95:2.41);
    }
  }
  frame(dt,eye,me,theme,clock){
    this.time=clock;
    this.wind.value=theme?.wind??1;
    this.stride.set(me.x,me.z,me.y,me.dead?0:me.dash?1:Math.min(.86,me.speed*.078));
    this.tint.set(theme?.petals??0xff9aaf);
    for(const w of this.wave)w.w+=dt;
    const a=Math.floor(eye.x/tileSize),b=Math.floor(eye.z/tileSize);
    if(a===this.i&&b===this.j)return;
    this.i=a;this.j=b;
    let at=0;
    for(let i=a-span;i<=a+span;i++)for(let j=b-span;j<=b+span;j++){
      this.sites.array.set(tile(i,j,this.floor),at);at+=count*4;
    }
    this.sites.needsUpdate=true;
  }
}
