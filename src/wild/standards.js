/** A ceremonial extension of the stone lamps already on the roads. One
 * instanced draw for hardware, embroidered silk, tassels and gilded birds.
 * The shock front is timed from the actual point of contact. */
import * as T from 'three';
import {LANE_KEYS,lanePoint,laneProgress} from '../sim/map.js';
import {standardGeometry} from './standard-art.js';

const vertexShader=`
attribute vec4 post;
attribute vec4 song;
attribute float part;
uniform float clock;
uniform float wind;
uniform vec3 hero;
uniform vec3 dye;
uniform float strength;
varying vec4 ink;
varying vec2 stitch;
varying float shine;

void main(){
  float phase=dot(post.xz,vec2(.61,.29));
  float age=clock-song.x;
  float beat=smoothstep(0.,.15,age)*(1.-smoothstep(.16,1.68,age));
  float light=beat*strength;
  float sa=sin(post.w),ca=cos(post.w);
  mat2 turn=mat2(ca,-sa,sa,ca);
  vec3 local=position;
  vec3 tone=mix(vec3(1.23,.63,.16),song.yzw,.93*light);
  stitch=vec2(-1.);
  shine=0.;
  float alpha=1.;
  vec3 col;
  if(part<0.){
    // Hammered brass collars and dark lacquer. Compute a thin moving glint
    // with the camera, keeping the poles visible in each time of day.
    vec3 n=normal;n.xz=turn*n.xz;
    vec3 v=normalize(cameraPosition-post.xyz-local);
    float k=pow(max(0.,dot(n,normalize(v+vec3(-.45,.76,.5)))),16.);
    col=part< -1.5 ? vec3(.062,.033,.041)+vec3(.18,.08,.02)*k :
      vec3(.15,.048,.009)+tone*(.45+.36*n.y+.27*n.z+light*.63)+vec3(1.5,.93,.52)*k;
  }else if(part<3.){
    // The crossbar fixes the first row. Both tails and the weighted
    // corners follow the travelling wave with a small phase delay.
    float t=uv.y;
    float flow=phase+clock*(1.74+.54*wind)-t*4.85;
    float billow=sin(flow+1.47*local.x),roll=sin(12.*local.x+flow*.68);
    float gust=beat*sin(age*6.-t*1.3);
    local.x+=t*t*(.17+.13*sin(flow*.7)+.25*gust);
    local.y+=t*t*(.054+.064*billow+.043*roll+.31*abs(gust));
    local.z+=t*(.17*billow+.07*roll+.51*gust)+.048*sin(t*3.14);
    float fold=.55+.28*roll+.21*billow;
    float hearth=pow(t,3.)*(.88+.12*sin(clock*4.+phase));
    vec3 silk=mix(dye,vec3(.43,.018,.034),step(.0,post.z-post.x));
    silk=mix(silk,song.yzw,.53*light);
    col=silk*(.47+.99*fold)+vec3(.32,.091,.016)*hearth;
    if(part<.5){
      stitch=uv;
      shine=fold*.51+light;
    }else if(part<1.5){
      col=mix(silk*1.7,tone,step(.32,abs(uv.x-.5))*.8)*(.66+.7*fold);
    }else{
      col=tone*(.81+.66*fold+light);
    }
  }else{
    // The three folded paper swallows leave their perch in sequence.
    float id=part-3.,t=(age-.123*id)/2.28;
    if(t<=0.||t>=1.){gl_Position=vec4(-2.,0.,0.,1.);return;}
    float side=id<.5?1.:-1.;
    float arc=t*(1.9+.51*id)+phase+id*2.13;
    float flap=sin(35.*t+id+phase)*(.86-.53*t)+.08;
    local.y+=abs(local.z)*sin(flap)*uv.y;
    local.z*=mix(1.,cos(flap),uv.y);
    local*=.79+.47*t;
    local.xz=mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*local.xz*side;
    local.xz+=vec2(cos(arc),sin(arc))*(.27+t*(3.5+id))*side;
    local.y+=3.12+4.4*t+sin(6.28*t+id)*.42;
    col=mix(song.yzw,vec3(1.4,.92,.44),uv.x)*(.76+1.3*strength);
    alpha=smoothstep(0.,.11,t)*(1.-smoothstep(.64,1.,t));
  }
  vec3 w=post.xyz+local;w.xz=post.xz+turn*local.xz;
  float d=distance(cameraPosition,w);
  vec3 v=hero-cameraPosition;
  float f=clamp(dot(w-cameraPosition,v)/max(.01,dot(v,v)),0.,1.);
  alpha*=smoothstep(.4,1.27,distance(cameraPosition+v*f,w));
  alpha*=1.-smoothstep(33.,54.,d);
  ink=vec4(col,alpha);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const fragmentShader=`
varying vec4 ink;
varying vec2 stitch;
varying float shine;
float band(float x,float r){return 1.-smoothstep(r,r+max(.002,fwidth(x)*.7),abs(x));}
void main(){
  if(ink.a<.018)discard;
  vec3 color=ink.rgb;
  if(stitch.x>-.5){
    // Gold couching: double border, nested lozenges, wings and a sun.
    vec2 p=vec2(abs(stitch.x-.5),(stitch.y-.379)*1.62);
    float b=min(.5-p.x,min(stitch.y,1.-stitch.y)*1.7);
    float gold=max(band(b-.023,.011),band(b-.055,.003));
    float q=p.x+.68*abs(p.y);
    gold=max(gold,max(band(q-.29,.009),band(q-.194,.005)));
    gold=max(gold,max(band(length(p)-.137,.012),band(q,.083)));
    float feather=band(p.y+p.x*.54,.026)+band(p.y+p.x*.5-.085,.012);
    gold=max(gold,feather*smoothstep(.13,.23,p.x)*(1.-smoothstep(.34,.425,p.x)));
    gold=max(gold,band(abs(p.y-.676)+1.26*p.x,.066));
    float thread=sin(600.*stitch.y)*sin(331.*p.x);
    color=mix(color,vec3(1.15,.63,.18)*(.74+shine),min(1.,gold));
    color*=1.+.065*thread*(1.-smoothstep(.002,.011,fwidth(stitch.y)));
  }
  gl_FragColor=vec4(color,ink.a);
}`;

function bearing(x,z){
  let best=Infinity,out=0;
  for(const lane of LANE_KEYS){
    const a=laneProgress(lane,x,z),p=lanePoint(lane,a);
    const d=Math.hypot(x-p.x,z-p.z);
    if(d>=best)continue;
    const q=lanePoint(lane,a+.21);
    out=Math.atan2(q.x-p.x,q.z-p.z)+.24*Math.sign(z+x);
    best=d;
  }
  return out;
}

export class Standards{
  constructor(realm,fx){
    this.sites=realm.world?.lanternSites||[];
    this.clock=realm.clock;
    this.sim=realm.sim;
    this.fx=fx;
    const g=standardGeometry(),n=g.instanceCount=this.sites.length;
    const post=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
    this.song=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
    this.song.setUsage(T.DynamicDrawUsage);
    this.sites.forEach(([x,z],i)=>{
      const rise=Math.hypot(x,z)<10?3.04:2.31;
      post.setXYZW(i,x,this.sim.floor(x,z)+rise,z,bearing(x,z));
      this.song.setXYZW(i,-10,1,.5,.13);
    });
    g.setAttribute('post',post);g.setAttribute('song',this.song);
    const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,
      depthWrite:false,forceSinglePass:true,vertexShader,fragmentShader,
      uniforms:{clock:realm.clock,wind:realm.petals.wind,hero:{value:realm.shoulder},
        dye:{value:new T.Color(0x2166ad)},strength:{value:1}}});
    this.mesh=new T.Mesh(g,m);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;
    this.mesh.name='鸣鸾锦幡';
    this.tint=new T.Color();
    realm.root.add(this.mesh);
  }
  frame(sky){
    const p=this.mesh.material.uniforms;
    p.dye.value.set(sky==='sakura'?0x66216c:sky==='sunset'?0x235055:0x105f97);
    p.strength.value=this.fx.flash===false?.21:1;
  }
  event(e,localColor){
    const {type,u}=e;
    if(!u||!(type==='pulse'&&e.last||type==='artImpact'||type==='parry'||type==='crash'||type==='chime'))return;
    const own=u===this.sim.me;
    const p=type==='artImpact'?e.to:e;
    if(!own&&Math.hypot(p.x-this.sim.me.x,p.z-this.sim.me.z)>10)return;
    const reach=(own?1:.62)*(type==='pulse'?16:type==='parry'?9:12);
    this.tint.set(own?localColor:0xff7045);
    for(let i=0;i<this.sites.length;i++){
      const [x,z]=this.sites[i],d=Math.hypot(x-p.x,z-p.z);
      if(d>reach||this.clock.value-this.song.getX(i)<(own?1.27:2.9))continue;
      this.song.setXYZW(i,this.clock.value+d*.041,this.tint.r,this.tint.g,this.tint.b);
      this.song.needsUpdate=true;
    }
  }
}
