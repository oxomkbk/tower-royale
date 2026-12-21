/** Adventure landmarks. One shared material for opaque geometry; the wind,
 * suspended ash and moving ground markings share one instanced draw. */
import * as T from 'three';
import { material } from './realm-art.js';
import { HUES, sealArt, dragonGate, prayerRing, pearl } from './sanctuary-art.js';

// Strips become circles or helical air trails, quads become motes or feathers.
// Only these narrow surfaces are shaded, never a full translucent cylinder.
function breeze(clock,count){
  const points=[],index=[];
  function strip(i,n){
    let k=points.length/3;
    for(let j=0;j<=n;j++,k+=2){
      points.push(-1,j/n,i,1,j/n,i);
      if(j)index.push(k-2,k-1,k,k,k-1,k+1);
    }
  }
  for(let i=0;i<4;i++)strip(i,40);
  for(let i=4;i<7;i++)strip(i,64);
  for(let i=7;i<40;i++)strip(i,1);
  // A double chevron rises from the wind column. It remains recognizable at
  // a low approach angle where the footprint might be hidden by grass.
  for(let i=40;i<42;i++)strip(i,12);
  for(let i=42;i<45;i++)strip(i,38);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(index);
  const m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,
    blending:T.AdditiveBlending,uniforms:{clock},
    vertexShader:/*glsl*/`
      uniform float clock;
      varying vec3 tint;
      varying vec3 shape;
      varying float fade;
      void main(){
        float side=position.x,t=position.y,j=position.z;
        vec3 p=instanceMatrix[3].xyz;
        float radius=instanceMatrix[0].x;
        float height=instanceMatrix[1].y;
        float power=instanceMatrix[2].z;
        float seed=.17*p.x+.31*p.z;
        bool wind=height>8.;
        float a=seed+clock*.91;
        tint=instanceColor;
        shape=position;
        float range=distance(cameraPosition,p);
        vec2 offset=vec2(0.);
        if(j<3.5){
          float u=t+.067*j;
          float r=(.76+.18*sin(u*6.+j*2.8))*radius;
          float phase=seed+3.17*u-clock*1.58;
          float h=(height-.18)*t;
          a=phase+1.571*j+1.3*u;
          float k=sin(t*3.14159);
          float trail=.5+.5*cos(phase*2.+j*1.55);
          float w=(.08+.12*trail)*k;
          p+=vec3(r*sin(a),.095+h+side*w,r*cos(a));
          tint+=vec3(.41,.61,.72)*trail;
          fade=(wind?.73:.28)*k*(.15+.85*trail);
        }else if(j<6.5){
          a=t*6.283185;
          float r;
          if(j<4.5){
            r=radius*(.815+.021*side);fade=.62;
          }else if(j<5.5){
            r=radius*(.924+.032*side);fade=.87;
          }else{
            float life=fract(clock*.54+seed);
            r=radius*(.74-.38*life+.034*side);
            p.y+=life*1.64;
            fade=sin(3.14159*life)*.72;
          }
          p+=vec3(r*sin(a),.101,r*cos(a));
          tint+=vec3(.25)*(.4+sin(12.*a-clock*2.));
        }else if(j<39.5){
          float life=fract(seed+.618*j+clock*(.23+.092*sin(3.2*j))*(wind?1.:.72));
          a=seed+j*2.4+life*(3.5+1.7*cos(j));
          float r=radius*(.63+.32*cos(j*2.7+life*3.));
          p+=vec3(r*sin(a),.14+height*life,r*cos(a));
          float w=1.+.012*range;
          if(j<18.5){
            float drift=a+.75*sin(clock*2.23+j);
            vec2 q=vec2(.065*side,(t-.5)*.41);
            offset=w*mat2(cos(drift),sin(drift),-sin(drift),cos(drift))*q;
            tint+=vec3(.42,.4,.32);
          }else{
            offset=w*vec2(side,2.*t-1.)*(.033+.027*sin(j));
            tint+=vec3(.58,.53,.44);
          }
          fade=1.5*sin(3.14159*life);
        }else if(j<41.5){
          float pulse=sin(3.*clock+seed);
          p.y+=1.32+.26*(j-40.)+.12*pulse;
          offset=vec2(t-.5,-.65*abs(t-.5)+side*.078);
          tint+=vec3(.67,.56,.39);
          fade=wind?(.88+.25*pulse):0.;
        }else{
          float angle=-clock*1.63+2.094*j+2.8*t;
          float r=radius*(.89-.32*t)+.11*side;
          float y=.16+1.82*t*t+.17*side;
          p+=vec3(r*sin(angle),y,r*cos(angle));
          fade=wind?.93*sin(3.14159*t):0.;
          tint+=vec3(.23,.66,.73);
        }
        fade*=power*(1.-smoothstep(27.,52.,range))*smoothstep(.54,2.,distance(cameraPosition,p));
        vec4 v=viewMatrix*vec4(p,1.);
        v.xy+=offset;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:/*glsl*/`
      varying vec3 shape;
      varying vec3 tint;
      varying float fade;
      void main(){
        float s=shape.x,t=shape.y,k=shape.z;
        float a=1.-abs(s);
        if(k<6.5 || k>39.5){
          a=a*a+.54*smoothstep(.88,1.,a);
        }else if(k<18.5){
          float u=abs(s-.26*sin(3.14159*t));
          float rim=.71*sin(3.14159*t);
          float barb=.45+.49*smoothstep(.16,.25,fract(8.*t-u*.72));
          a=barb*(1.-smoothstep(rim-.11,rim+.01,u))+.39*(1.-smoothstep(.015,.11,u));
        }else{
          a=max(0.,a-abs(2.*t-1.));
        }
        gl_FragColor=vec4(tint,fade*a);
      }`
  });
  const mesh=new T.InstancedMesh(g,m,Math.max(1,count));
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.renderOrder=3;
  return mesh;
}

const air=new T.Color(0x79eaff);
const colours=HUES.map(c=>new T.Color(c));
const TAU=2*Math.PI,mid=-Math.PI/4;
const level=p=>Math.max(p.y,-.3)+.025;
export class Sanctuary {
  constructor(stage,sim,shoulder){
    this.stage=stage;
    this.sim=sim;
    this.root=new T.Group();
    this.root.name='三印唤龙';
    stage.scene.add(this.root);
    this.clock={value:0};
    this.drafts=sim.updrafts||[];
    this.air=breeze(this.clock,this.drafts.length+4);
    this.root.add(this.air);
    this.matrix=new T.Matrix4();
    this.seals=[];
    if(sim.free){
      const mat=this.mat=material(shoulder);
      const add=(geo,p,yaw=0)=>{
        const m=new T.Mesh(geo,mat);
        m.position.set(p.x,level(p),p.z);
        m.rotation.y=yaw;
        this.root.add(m);
        return m;
      };
      this.seals=sim.seals.map(p=>{
        const mark=add(sealArt(p.id),p,[mid,.36,-1.8][p.id]);
        const band=add(prayerRing(p.id,2.53),p);
        return {p,mark,band,age:p.lit?3:0};
      });
      this.altar=add(prayerRing(3,4.13),sim.altar);
      this.gate=add(dragonGate(),sim.altar,mid);
      this.eye=add(pearl(),sim.altar);
      this.eye.position.add(new T.Vector3(-.326,5.67,.326));
    }
    this.frame(0);
  }
  event(e){
    if(e.type!=='seal'||!this.sim.free)return;
    const p=e.seal,fx=this.stage.vfx;
    if(!fx)return;
    const {x,z,color:c}=p,y=level(p);
    fx.ring(x,z,3.6,c,'#fff3b7',{y:y+.14,dur:.87});
    fx.helix(x,y,z,1.1,3.38,c,'#fff',{dur:.86});
    fx.light(x,y+1.7,z,c,18,.53);
    fx.burst(x,y+.28,z,{n:24,c,c2:'#fff3b7',s:.27,sp:3.25,vy:3.25,r:1.5,life:.99,g:-3.2});
    const s=this.seals[p.id];
    if(s)fx.ribbon(()=>s.age<1.57?s.mark.position:null,.26,c,'#ffeab5');
  }
  // Encode jet width, altitude and brightness in the three scale components.
  column(p,r,h,colour,strength){
    const cam=this.stage.cam.position;
    if((p.x-cam.x)**2+(p.z-cam.z)**2>52**2)return;
    const mesh=this.air,k=mesh.count++;
    this.matrix.makeScale(r,h,strength).setPosition(p.x,level(p),p.z);
    mesh.setMatrixAt(k,this.matrix);mesh.setColorAt(k,colour);
  }
  frame(dt){
    const sim=this.sim,t=this.clock.value+=dt,mesh=this.air;
    mesh.count=0;
    for(const p of this.drafts)this.column(p,p.r||1.85,9,air,.94);
    for(const s of this.seals){
      const {mark,p,band}=s,a=p.id*2.7;
      const home=level(p)+3.16+.114*Math.sin(t*1.88+a);
      band.rotation.y=t*.104;
      if(!p.lit){
        mark.position.y=home;
        mark.rotation.y=[mid,.36,-1.8][p.id]+.21*Math.sin(t*.82+a);
        this.column(p,2.5,4.8,colours[p.id],1.1);
      }else{
        // A seal rises from its shrine, streaks to the gate, then guards
        // the pearl. Preserve the original silhouette in the smaller orbit.
        s.age+=dt;
        const k=T.MathUtils.smoothstep(s.age,0,1.57);
        const b=p.id*TAU/3+t*.53;
        const x=this.eye.position.x+1.12*Math.cos(b);
        const y=this.eye.position.y+.9*Math.sin(b);
        const z=this.eye.position.z+1.12*Math.cos(b);
        mark.position.set(p.x+(x-p.x)*k,home+(y-home)*k+Math.sin(k*Math.PI)*6.7,p.z+(z-p.z)*k);
        mark.scale.setScalar(1-.78*T.MathUtils.smoothstep(s.age,0,.59));
        mark.rotation.y=mid+.62*Math.sin(Math.PI*k);
        mark.visible=!sim.boss;
      }
    }
    if(this.gate){
      this.gate.visible=this.eye.visible=!sim.boss;
      this.altar.visible=!sim.boss||sim.boss.dead;
      this.eye.rotation.set(.53*Math.sin(t),t*.72,t*.33);
      this.eye.scale.setScalar((sim.altar.ready?1.27:.58)+.049*Math.sin(3.3*t));
      if(sim.altar.ready)this.column(sim.altar,4.1,6.3,colours[3],1.25);
    }
    mesh.visible=mesh.count>0;
    if(mesh.visible){
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
    }
  }
  dispose(){
    this.root.removeFromParent();
    this.root.traverse(o=>o.geometry?.dispose());
    this.air.material.dispose();
    this.air.dispose();this.mat?.dispose();
    this.root.clear();
  }
}
