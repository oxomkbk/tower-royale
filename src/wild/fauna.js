/** Adventure wildlife. All positions and hit frames are owned by the
 * fixed-step encounter. The renderer only interpolates the animated pose. */
import * as T from 'three';
import { Swarm } from '../render/creatures.js';
import { P } from '../render/vfx.js';
import { beastForm, inlaidStone } from './fauna-art.js';

const moon='#99eaff', sun='#fff4b8', jade='#4fffd4', ivory='#f6ffff';
const palettes={wolf:moon,golem:'#ff8f2f',bird:jade};
const release={wolf:.33,golem:.692,bird:.51};
const recovery={wolf:.46,golem:.52,bird:.27};
const clamp=a=>Math.max(0,Math.min(1,a));
const smooth=a=>{a=clamp(a);return a*a*(3-2*a)};
const angle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));

function shadows(n){
  const g=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  const mat=new T.ShaderMaterial({
    vertexShader:`varying vec2 q;
      void main(){
        q=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 q;
      void main(){
        float a=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(.006,.006,.03,.59*a*a);
      }`,
    transparent:true,depthWrite:false
  });
  const m=new T.InstancedMesh(g,mat,n);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.frustumCulled=false;
  m.count=0;
  return m;
}

// Bent to the local terrain once at windup. Capsule distances match the
// actual attack from end to end, including the region behind the front paw.
function makeWarning(){
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{extent:{value:new T.Vector2()},phase:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){
        p=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`varying vec2 p;
      uniform float phase;
      uniform vec2 extent;
      void main(){
        float r=extent.x,len=extent.y;
        vec2 q=p-vec2(0.,clamp(p.y,-len,len));
        float d=length(q)/r;
        if(d>1.)discard;
        float rim=smoothstep(.955,.977,d);
        float line=1.-smoothstep(.007,.02,abs(d-.878));
        float front=1.-smoothstep(.013,.039,abs(d-phase));
        float fill=smoothstep(d-.03,d+.03,phase);
        float chevron=len>0.?p.y-abs(p.x)*.5-phase*2.:atan(p.y,p.x)*1.91+phase;
        float slash=1.-smoothstep(.029,.068,abs(fract(chevron)-.5));
        float trim=max(rim,max(.55*line,slash*smoothstep(.74,.866,d)));
        if(len>0.)trim=max(trim,.54*slash*(1.-smoothstep(.24,.39,d)));
        vec3 hot=mix(vec3(.92,.011,.043),vec3(2.8,.62,.11),max(trim,.61*front));
        float a=.185+.12*phase+.14*fill+.76*trim+.37*front;
        gl_FragColor=vec4(hot,min(a,.94));
      }`
  });
  mat.forceSinglePass=true;
  const o=new T.Mesh(new T.PlaneGeometry(1,1,16,24),mat);
  o.visible=false;o.renderOrder=5;o.frustumCulled=false;
  return o;
}

function fitWarning(o,c,sim){
  const wolf=c.kind==='wolf',dx=wolf?c.x-c.fromX:0,dz=wolf?c.z-c.fromZ:0;
  const x=c.x-dx*.5,z=c.z-dz*.5,a=Math.atan2(dx,dz);
  const half=Math.hypot(dx,dz)*.5,f=Math.cos(a),s=Math.sin(a);
  o.position.set(x,0,z);o.rotation.y=a;
  const {position,uv}=o.geometry.attributes;
  const high=c.y>sim.floor(c.x,c.z)+1.4;
  for(let i=0;i<uv.count;i++){
    const u=(2*uv.getX(i)-1)*(c.r+.035);
    const v=(2*uv.getY(i)-1)*(c.r+half+.035);
    const y=high?c.y:sim.floor(x+u*f+v*s,z+v*f-u*s);
    position.setXYZ(i,u,y+.113,v);
  }
  position.needsUpdate=true;
  o.material.uniforms.extent.value.set(c.r,half);
}

function change(a,clip){
  const p=a.pose;
  if(p.clip===clip)return;
  p.prev=p.clip;p.pt=p.t;p.clip=clip;p.t=0;p.fade=1;
}

function pose(a,b,form,dt,k){
  const p=a.pose;
  const speed=b.dead||b.stun||b.cast?0:b.speed||0;
  a.speed+=(speed-a.speed)*(1-Math.exp(-dt*16));
  const enter=release[b.kind];
  if(b.dead){
    change(a,'death');p.t=b.deadTime;
  }else if(b.cast){
    change(a,'atk');
    // The wolf gathers its feet and covers the path in the final 180 ms.
    const step=b.kind==='wolf' ? .13*clamp(k/.61)+.2*smooth(1-b.windup/.18) : enter*k;
    p.t=step*form.anim.clips.atk[3];
  }else if(a.flinch>0){
    change(a,a.side>0?'flinchL':'flinchR');
    p.t=(1-a.flinch/a.duration)*form.anim.clips[p.clip][3];
  }else if(a.recovery>0&&!b.stun){
    change(a,'atk');
    p.t=(1-(1-enter)*a.recovery/recovery[b.kind])*form.anim.clips.atk[3];
  }else{
    const walk=b.kind==='wolf'&&a.speed<(p.clip==='walk'?2.69:2.23);
    change(a,a.speed>.42?(walk?'walk':'run'):'idle');
    let rate=1;
    if(p.clip==='walk')rate=Math.max(.37,a.speed/1.9);
    if(p.clip==='run')rate=Math.max(b.kind==='bird' ? .77 : .31,a.speed/form.pace);
    p.t+=dt*(b.stun ? .36 : rate);
  }
  p.fade=Math.max(0,p.fade-dt*(b.dead?6:b.cast?10:a.flinch?21:8));
}

// One GPU animation batch per species. Cache only immutable rest geometry
// and bone frames. No monster-specific work in survival or an empty scene.
export class Fauna {
  constructor(stage,sim){
    this.stage=stage;this.sim=sim;this.fx=stage.vfx;
    this.mobs=new Map();this.groups=new Map();
    const list=sim.beasts;
    if(!list?.length)return;
    const group=this.root=new T.Group();
    group.name='云巅 · 山海灵兽';stage.scene.add(group);
    this.shades=shadows(list.length);group.add(this.shades);
    this.frustum=new T.Frustum();
    this.sphere=new T.Sphere(new T.Vector3(),3.9);
    this.matrix=new T.Matrix4();
    this.scale=new T.Vector3();
    this.euler=new T.Euler(0,0,0,'YXZ');
    for(const b of list){
      if(!this.groups.has(b.kind)){
        const form=beastForm(b.kind);
        const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});
        const count=list.filter(v=>v.kind===b.kind).length;
        const part={geo:form.geo.clone(),mat,gear:1};
        const batch=new Swarm(group,[part],form.anim,count,form.glow);
        if(form.stone)inlaidStone(mat,form.stone);
        this.groups.set(b.kind,{form,batch});
      }
      this.mobs.set(b.id,{b,dir:b.yaw,speed:0,hit:0,fxT:0,recovery:0,mark:null,bank:0,side:1,flinch:0,
        pose:{clip:'idle',t:Math.abs(b.id*.813)%2,fade:0}});
    }
  }

  event(e){
    if(!this.root)return;
    const b=e.target?.beast?e.target:e.u?.beast?e.u:null;
    const a=b&&this.mobs.get(b.id);
    if(!a)return;
    const {x,y,z,kind}=b,f=this.fx,c=palettes[kind],h=kind==='wolf'?1:1.52;
    if(e.type==='hit'&&e.target===b){
      a.hit=e.heavy ? .27 : .17;
      if(e.u)a.side=(e.u.x-x)*Math.cos(a.dir)-(e.u.z-z)*Math.sin(a.dir)>0?1:-1;
      if(kind==='wolf'&&!b.cast)a.flinch=a.duration=e.heavy ? .32 : .228;
      f.burst(x,y+h,z,{type:P.shard,n:e.heavy?15:6,c,c2:ivory,sp:4.3,g:-11,s:.147,life:.39});
    }else if(e.type==='parry'&&e.target===b){
      a.hit=.34;a.recovery=0;
      if(kind==='wolf')a.flinch=a.duration=.44;
      f.ring(x,z,2,c,sun,{dur:.42,y:y+.115});
      f.burst(x,y+h,z,{type:P.star,c,c2:sun,n:13,sp:4,s:.33,life:.42});
    }else if(e.type==='prowl'){
      a.recovery=a.flinch=0;
      f.burst(x,y+h,z,{type:P.spark,c,c2:sun,n:10,s:.16,r:.32,sp:2.2,vy:.7,life:.36});
    }else if(e.type==='maul'){
      a.recovery=recovery[kind];
      this.attack(b,e.cast);
    }else if(e.type==='death'&&e.u===b){
      a.recovery=0;
      f.ring(x,z,1.68,c,ivory,{dur:.57,y:y+.096});
      f.burst(x,y+.66,z,{type:kind==='bird'?P.feather:P.shard,c,c2:sun,n:27,r:.75,s:.285,sp:2.62,vy:1.01,g:-4.3,life:1.15});
      f.burst(x,y+.35,z,{type:P.star,c,c2:ivory,n:12,r:.75,s:.25,sp:.62,vy:1.35,life:1.18,delay:.49});
    }
  }

  attack(b,cast){
    const {x,y,z,r}=cast,f=this.fx,c=palettes[b.kind];
    if(b.kind==='bird'){
      const end=new T.Vector3(x,y+.08,z);
      f.bolt(new T.Vector3(b.x,b.y+1.87,b.z),end,jade,{w:.32,dur:.21});
      f.bolt(new T.Vector3(x+.8,y+12,z-.21),end,jade,{w:.76,dur:.35});
      f.bolt(new T.Vector3(x-.51,y+9,z+.14),end,ivory,{w:.35,dur:.23,delay:.067});
      f.disc('crack',x,z,r,{c,dur:.84,y:y+.091});
      f.burst(x,y+.21,z,{type:P.feather,n:18,c,c2:sun,r:r*.59,sp:3.52,vy:2.7,s:.35,g:-7,life:.89});
    }else if(b.kind==='golem'){
      f.disc('crack',x,z,r,{c,c2:sun,dur:1.21,y:y+.108});
      f.spikes(x,z,r,7,'rock',{s:.53,dur:.73});
      f.burst(x,y+.12,z,{type:P.flame,n:23,r:r*.82,c,c2:sun,sp:3.1,s:.89,vy:2.12,life:.53});
      f.burst(x,y+.11,z,{type:P.rock,n:22,c:'#c5927f',c2:'#935543',r:r*.83,sp:5.3,s:.25,g:-13,life:.63});
    }else{
      for(const s of [-1,1])f.slash(x,y+.86,z,b.yaw,r*1.24,moon,ivory,{tilt:.68*s,flip:s===-1,dur:.235});
      for(let i=0;i<7;i++){
        const t=i/7;
        f.burst(cast.fromX+(x-cast.fromX)*t,y+.36,z*t+(1-t)*cast.fromZ,
          {type:P.snow,n:4,c,c2:ivory,r:r*.47,sp:2.1,vy:.74,s:.18,life:.59});
      }
    }
    f.ring(x,z,r,c,ivory,{dur:.39,y:y+.13});
    f.burst(x,y+.16,z,{type:P.spark,n:21,c,c2:sun,r:r*.42,sp:7,vy:1.73,s:.26,g:-8,life:.46});
    f.light(x,y+1,z,c,20,.29);
  }

  frame(dt,launch=false){
    if(!this.root)return;
    const cam=this.stage.cam,m=this.matrix;
    this.frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
    const shade=this.shades;
    shade.count=0;
    for(const g of this.groups.values())g.batch.begin();
    for(const a of this.mobs.values()){
      const {b}=a,{kind,x,y,z,cast}=b;
      a.hit=Math.max(0,a.hit-dt);a.recovery=Math.max(0,a.recovery-dt);
      a.flinch=Math.max(0,a.flinch-dt);
      const phase=cast?clamp(1-b.windup/cast.duration):0;
      if(cast&&!b.dead){
        if(!a.mark){a.mark=makeWarning();this.root.add(a.mark)}
        if(a.current!==cast){a.current=cast;fitWarning(a.mark,cast,this.sim)}
        a.mark.visible=true;a.mark.material.uniforms.phase.value=phase;
      }else if(a.mark)a.mark.visible=false;
      if(b.dead&&b.deadTime>=1.41)continue;
      this.sphere.center.set(x,y+1,z);
      const d2=this.sphere.center.distanceToSquared(cam.position);
      if(d2>46*46||!this.frustum.intersectsSphere(this.sphere)){a.dir=b.yaw;continue}
      const {form,batch}=this.groups.get(kind);
      pose(a,b,form,dt,phase);
      const turn=angle(a.dir,b.yaw);
      a.dir+=turn*(1-Math.exp(-dt*(cast?25:12)));
      const bank=kind==='bird'&&!cast&&!b.dead?T.MathUtils.clamp(-turn,-.31,.31):0;
      a.bank+=(bank-a.bank)*(1-Math.exp(-dt*8));
      const stun=b.stun ? .154 : 0,hit=a.hit*(this.fx.flash?1:.38);
      const diss=b.dead?smooth((b.deadTime-.69)/.72):0;
      const jump=kind==='wolf' && cast ? .27*Math.sin(Math.PI*clamp(1-b.windup/.18)) : 0;
      const charge=kind==='bird' && cast ? .38*smooth(phase/.69)*(1-smooth((phase-.82)/.18)) : 0;
      const lean=kind==='golem' ? .47 : .63;
      const q=this.euler.set(stun*.65-a.hit*lean,a.dir,stun*.35+a.bank+a.hit*.24*a.side,'YXZ');
      m.makeRotationFromEuler(q).scale(this.scale.setScalar(form.scale));
      m.setPosition(x,y+jump+charge,z);
      batch.push(m,a.pose,hit*3.17,diss,.084+phase*phase*.53+stun);
      const w=kind==='wolf' ? .84 : kind==='bird' ? .93 : 1.35;
      const length=kind==='wolf' ? 1.54 : kind==='bird' ? .77 : 1.16;
      const size=1-diss;
      m.makeRotationY(a.dir).scale(this.scale.set(size*w,1,size*length)).setPosition(x,y+.041,z);
      shade.setMatrixAt(shade.count++,m);
      if(d2>23*23||b.dead)continue;
      a.fxT-=dt;
      if(a.fxT<=0){
        a.fxT=cast ? .068 : kind==='golem' ? .125 : .177;
        const c=palettes[kind];
        const h=kind==='golem' ? 1.53 : kind==='wolf' ? .861 : 1.35;
        const type=kind==='bird'?P.feather:kind==='golem'?P.spark:P.snow;
        const trail=kind==='wolf' ? 1.13 : kind==='bird' ? .85 : 0;
        this.fx.burst(x-Math.sin(a.dir)*trail,y+h,z-Math.cos(a.dir)*trail,
          {type,n:cast?4:1,c,c2:ivory,s:kind==='bird' ? .182 : .093,r:.48,sp:.44,vy:kind==='bird'?-.6:.72,life:.77});
      }
    }
    if(shade.count)shade.instanceMatrix.needsUpdate=true;
    for(const {batch} of this.groups.values()){
      batch.end();
      // Submit even the empty batches once to link custom shadow shaders.
      // With instance count zero they draw no animals. The next end() culls them.
      if(launch)for(const mesh of batch.meshes)mesh.visible=true;
    }
  }

  dispose(){
    if(!this.root)return;
    for(const [kind,{batch,form}] of this.groups){
      for(const m of batch.meshes){m.customDepthMaterial.dispose();m.material.dispose();m.geometry.dispose()}
      batch.dispose();
      // Only the bird shares its texture with the base game.
      if(kind!=='bird')form.anim.tex.dispose();
      form.stone?.dispose();
    }
    for(const {mark} of this.mobs.values())if(mark){mark.geometry.dispose();mark.material.dispose()}
    const s=this.shades;
    s.dispose();s.material.dispose();s.geometry.dispose();
    this.root.removeFromParent();this.root.clear();this.root=null;
    this.groups.clear();this.mobs.clear();
  }
}
