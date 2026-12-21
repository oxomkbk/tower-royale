/** Costume-coloured light filaments at the heels of running heroes. Samples
 * are taken in simulation seconds, not once per display frame. Never leave
 * a track where a hero has disappeared into fog, died or teleported. */
import * as T from 'three';
const SAMPLES=17,LANES=3,HEROES=10,INTERVAL=.024;
const vshader=/* glsl */`
  attribute vec4 guide;
  attribute vec3 hue;
  varying vec2 trail;
  varying vec3 glow;
  uniform float time;
  void main(){
    float t=guide.x,edge=guide.y,side=guide.z;
    float sway=sin(t*6.28-time*7.5+side*2.7);
    vec3 p=position;
    vec2 across=vec2(cos(guide.w),-sin(guide.w));
    float width=(1.-t*t)*(.093+.051*abs(side));
    p.xz+=across*(side*(.39+.18*sway)+width*edge);
    p.y+=.26+.136*sway*side+.34*t*t+.49*edge*width;
    if(side==0.)p.y+=.58+.24*sin(t*4.33-time*6.2);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    glow=hue*smoothstep(1.,6.,-mv.z);
    trail=guide.xy;
    gl_Position=projectionMatrix*mv;
  }`;
const fshader=/* glsl */`
  varying vec2 trail;
  varying vec3 glow;
  uniform float time;
  void main(){
    float x=trail.y,t=trail.x;
    float star=pow(max(0.,sin(t*28.-time*17.)),17.);
    float hair=exp(-x*x*26.);
    float film=exp(-x*x*3.);
    float edge=exp(-abs(abs(x)-.57)*23.);
    float fade=smoothstep(0.,.088,t)*(1.-smoothstep(.16,1.,t));
    gl_FragColor=vec4((glow*(hair*1.24+film*(.17+star)+edge*.49)
      +vec3(1.,.61,.173)*hair*star)*fade,1.);
  }`;

export class Silkstep{
  constructor(scene){
    const g=new T.BufferGeometry(),N=HEROES*SAMPLES*2*LANES;
    const make=(name,size)=>{
      const a=new T.BufferAttribute(new Float32Array(N*size),size);
      g.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
      return a;
    };
    this.p=make('position',3);
    this.c=make('hue',3);
    this.a=make('guide',4);
    this.clock={value:0};
    const ix=[];
    for(let n=0;n<N;n+=2)if((n/2)%SAMPLES)ix.push(n-2,n-1,n,n,n-1,n+1);
    g.setIndex(ix);
    const m=new T.ShaderMaterial({vertexShader:vshader,fragmentShader:fshader,
      uniforms:{time:this.clock},transparent:true,blending:T.AdditiveBlending,
      depthWrite:false,side:T.DoubleSide});
    m.forceSinglePass=true;
    this.mesh=new T.Mesh(g,m);
    this.mesh.visible=this.mesh.frustumCulled=false;
    this.mesh.renderOrder=3;
    scene.add(this.mesh);
  }
  update(actors,watch,time,vfx){
    let n=0;
    this.clock.value=time;
    for(const e of actors){
      const h=e.u;
      if(!e.m.group.visible||!h.alive||h.f.stealth||e.dead){
        if(e.stride)e.stride.count=0;
        continue;
      }
      const s=e.stride??={path:new Float32Array(SAMPLES*4),next:0,count:0,power:0,
        colors:[new T.Color(vfx.colors(h)[0]),new T.Color(0xffcc62)]};
      const data=s.path;
      // Consecutive samples are only a few centimetres apart. Break at
      // blinks or after a time jump rather than stretching across the arena.
      if(s.count && (Math.hypot(e.x-data[0],e.z-data[2])>2.6||time-s.next>.12))s.count=0;
      if(!s.count||time>=s.next){
        data.copyWithin(4,0,data.length-4);
        data[0]=e.x;data[1]=e.y;data[2]=e.z;data[3]=e.dir;
        s.count=Math.min(s.count+1,SAMPLES);
        s.next=time+INTERVAL;
        s.power+=((Math.min(1,Math.hypot(e.vx,e.vz)*.18))-s.power)*.36;
      }
      if(s.count<2||s.power<.065||n>=HEROES)continue;
      const focus=watch===h;
      const power=s.power*(focus?.99:.42)*(h.motion?.27:1);
      for(let side=-1;side<=1;side++){
        const color=s.colors[side===0?1:0],strength=power*(side===0?.54:1);
        for(let j=0;j<SAMPLES;j++){
          const i=Math.min(j,s.count-1)*4;
          const a=((n*LANES+side+1)*SAMPLES+j)*2;
          for(let k=0;k<2;k++){
            this.p.setXYZ(a+k,j?data[i]:e.x,j?data[i+1]:e.y,j?data[i+2]:e.z);
            this.c.setXYZ(a+k,color.r*strength,color.g*strength,color.b*strength);
            this.a.setXYZW(a+k,j/(SAMPLES-1),k*2-1,side,j?data[i+3]:e.dir);
          }
        }
      }
      n++;
    }
    this.mesh.visible=!!n;
    this.mesh.geometry.setDrawRange(0,n*(SAMPLES-1)*6*LANES);
    if(n)this.p.needsUpdate=this.c.needsUpdate=this.a.needsUpdate=true;
  }
}
