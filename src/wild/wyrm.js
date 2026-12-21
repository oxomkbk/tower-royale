/** 烬霄. All contact timings and footprints come from trials.js, including
 * the exact capsule used by breath. This class never deals damage. */
import * as T from 'three';
import {assembly} from './wyrm-art.js';

const P={spark:1,flame:3,star:4,shard:5};
const red='#ff4921',gold='#ffb337',sun='#fff1af';
const clamp=x=>Math.max(0,Math.min(1,x));
const V=(...a)=>new T.Vector3(...a);

// A conforming grid keeps the attack outline legible across the sides of the
// bridge, low shore and steps. The marked area is built only once per cast.
function telegraph(){
  const g=new T.PlaneGeometry(1,1,34,34);
  const m=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{phase:{value:0},size:{value:new T.Vector2()},hot:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec2 p;uniform vec2 size;uniform float phase,hot;
      void main(){
        float r=size.x,L=size.y;
        vec2 offset=p-vec2(0.,clamp(p.y,-L,L));
        float d=length(offset)/r;
        if(d>1.)discard;
        float edge=1.-smoothstep(.016,.039,1.-d);
        float small=1.-smoothstep(.003,.016,abs(d-.895));
        float angle=L>0.?p.y*2.:atan(p.x,p.y)*6.;
        float tooth=smoothstep(.6,.98,cos(angle*2.)) * smoothstep(.78,.95,d);
        float fill=1.-smoothstep(.006,.034,abs(d-phase));
        float pulse=phase*phase;
        float ink=clamp(edge+.42*small+.71*tooth,0.,1.);
        vec3 base=mix(vec3(.96,.018,.032),vec3(1.15,.061,.007),hot);
        vec3 col=mix(base,vec3(2.6,.59,.032),ink);
        col+=vec3(.91,.34,.08)*fill;
        float a=.22+.20*pulse+.14*step(d,phase)+.65*ink+.55*fill;
        gl_FragColor=vec4(col,min(.95,a));
      }`,
  });
  const plane=new T.Mesh(g,m);
  plane.frustumCulled=false;plane.renderOrder=4;plane.visible=false;
  return plane;
}

function mark(o,c,sim){
  const p=o.geometry.attributes.position;
  const line=c.kind==='breath',dx=line?c.x-c.fromX:0,dz=line?c.z-c.fromZ:0;
  const half=.5*Math.hypot(dx,dz),angle=line?Math.atan2(dx,dz):0;
  const s=Math.sin(angle),f=Math.cos(angle);
  const x=c.x-.5*dx,z=c.z-.5*dz;
  o.position.set(x,0,z);o.rotation.y=angle;
  const uniforms=o.material.uniforms;
  uniforms.size.value.set(c.r,half);uniforms.hot.value=sim.boss.fury?1:0;
  const high=c.kind==='meteor'&&c.y>sim.floor(x,z)+1;
  for(let i=0;i<p.count;i++){
    const w=(o.geometry.attributes.uv.getX(i)*2-1)*c.r*1.02;
    const t=(o.geometry.attributes.uv.getY(i)*2-1)*(c.r+half)*1.02;
    const y=high?c.y:sim.floor(x+w*f+t*s,z+t*f-w*s);
    p.setXYZ(i,w,y+.105,t);
  }
  p.needsUpdate=true;
}

function fireStream(){
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{t:{value:0},gain:{value:0}},
    vertexShader:`varying vec2 v;
      uniform float t;
      void main(){
        v=uv;
        vec3 p=position;
        float w=t*29.+uv.y*23.;
        p.xz*=.73+.15*sin(w)+.24*sin(uv.x*31.416+w*1.3);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec2 v;
      uniform float t,gain;
      void main(){
        float stripe=pow(.5+.5*cos(v.x*43.9823+v.y*14.+t*14.),3.);
        float a=.22+.24*stripe+.34*(.5+.5*sin(v.y*36.+t*56.+stripe));
        gl_FragColor=vec4(mix(vec3(1.6,.082,.025),vec3(2.5,1.32,.14),stripe),a*gain);
      }`,
  });
  const m1=new T.Mesh(new T.CylinderGeometry(1.35,.18,1,24,42,true),m);
  m1.frustumCulled=false;m1.renderOrder=7;m1.visible=false;
  return m1;
}
const up=V(0,1,0);

export class Wyrm {
  constructor(stage,sim){
    this.stage=stage;this.sim=sim;this.fx=stage.vfx;
    this.time=this.flash=this.recoil=this.roaring=this.impact=this.embers=0;
    this.muzzle=V();this.delta=V();this.end=V();
  }
  attach(){
    const body=this.body=assembly();
    const group=this.group=new T.Group();
    group.name='烬霄';
    this.zone=telegraph();this.stream=fireStream();
    this.core=new T.Mesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:new T.Color(3.5,.68,.058)}));
    this.core.visible=false;
    group.add(body.root,this.core,this.zone,this.stream);
    this.stage.scene.add(group);
  }
  event(e){
    const b=this.sim.boss;
    if(!b||e.u!==b&&e.target!==b)return;
    if(!this.body)this.attach();
    const {x,y,z}=b,f=this.fx;
    if(e.type==='roar'||e.type==='fury'){
      this.roaring=1.19;
      f.ring(x,z,5.3,red,gold,{dur:.73,y:y+.15});
      f.helix(x,y,z,2.37,4.25,gold,red,{dur:1.06});
      f.burst(x,y+.18,z,{n:57,c:red,c2:sun,type:P.spark,r:2.3,sp:4,vy:5,s:.35,g:-7,life:1.24});
      f.light(x,y+2,z,red,20,.48);
    }else if(e.type==='warn'){
      this.cast=e.cast;mark(this.zone,e.cast,this.sim);
    }else if(e.type==='hit'&&e.target===b){
      // The player weapon owns the contact spark. Only animate the receiver.
      this.flash=e.heavy?.21:.14;
      this.recoil=e.heavy?.27:.16;
    }else if(e.type==='parry'&&e.target===b){
      this.recoil=.45;
      f.burst(x,y+2.85,z,{n:21,c:'#5dd7ff',c2:'#ffffff',r:.6,type:P.shard,s:.32,sp:4,g:-7,life:.76});
    }else if(e.type==='impact'){
      this.release(e.cast);
    }else if(e.type==='death'){
      this.impact=0;this.flash=0;
      f.ring(x,z,5.9,gold,sun,{dur:1.28,y:y+.19});
      f.helix(x,y,z,1.8,5.31,red,gold,{dur:1.57});
      f.burst(x,y+1.45,z,{n:66,r:2.1,type:P.shard,s:.41,c:red,c2:gold,sp:5,vy:2.26,life:1.28,g:-7});
      f.burst(x,y+.26,z,{n:50,r:1.8,type:P.star,s:.19,c:gold,c2:sun,sp:1.14,vy:2.43,life:2});
    }
  }
  release(c){
    const {x,y,z,r,kind}=c,f=this.fx;
    this.impact=.45;this.last=c;
    if(kind==='breath'){
      this.end.set(x,y+.63,z);
      for(let i=.14;i<=1;i+=.086){
        const px=c.fromX+(x-c.fromX)*i,pz=c.fromZ+(z-c.fromZ)*i,py=this.sim.floor(px,pz);
        f.burst(px,py+.55,pz,{n:7,c:red,c2:gold,type:P.flame,s:.84,s1:.18,sp:1.38,vy:1.43,life:.51,r:.45});
      }
      return;
    }
    const slam=kind==='slam';
    f.disc('crack',x,z,r,{c:red,dur:1.28,y:y+.09});
    f.ring(x,z,r,red,sun,{dur:.48,y:y+.15});
    f.burst(x,y+.21,z,{n:36,c:red,c2:sun,type:P.spark,s:.46,sp:7.3,vy:3,g:-11,life:.68,r:r*.75});
    f.burst(x,y+.35,z,{n:19,c:'#a23922',c2:'#ff8f23',type:P.shard,s:.42,sp:5.1,vy:2.5,g:-14,life:.73,r:r*.6});
    for(let i=0;i<10;i++){
      const a=i*Math.PI*.2;
      f.burst(x+Math.cos(a)*r*.84,y+.12,z+Math.sin(a)*r*.84,
        {n:4,c:red,c2:gold,type:P.flame,s:.66,sp:1.34,r:.45,vy:slam?1.25:2.64,s1:.16,life:.58});
    }
    if(!slam)f.helix(x,y,z,1.13,3.29,red,gold,{dur:.49});
    f.light(x,y+1.08,z,red,25,.38);
  }
  frame(dt){
    const b=this.sim.boss;
    if(!b||b.dead&&b.deadTime>1.55){if(this.body)this.dispose();return}
    if(!this.body)this.attach();
    const t=this.time+=dt,body=this.body,cast=b.dead?null:b.cast;
    const progress=cast?clamp(1-b.windup/cast.duration):0;
    const fury=b.fury?1:0,dead=clamp(b.deadTime/1.5),stun=clamp(b.stun*3);
    const recoil=this.recoil=Math.max(0,this.recoil-dt),flash=this.flash=Math.max(0,this.flash-dt);
    this.roaring=Math.max(0,this.roaring-dt);this.impact=Math.max(0,this.impact-dt);
    const roar=Math.sin(this.roaring*Math.PI/1.19),k=1-this.impact/.45;
    const slam=cast?.kind==='slam',breath=cast?.kind==='breath',meteor=cast?.kind==='meteor';
    const gorge=this.impact>0&&this.last.kind==='breath';
    const ground=this.impact>0&&this.last.kind==='slam';
    const dive=ground?Math.sin(Math.PI*Math.sqrt(k)):0;
    const lift=slam?Math.sin(Math.PI*progress**2):0;
    const {root,torso,face,mouth,spine,pairs,state}=body;
    root.position.set(b.x,b.y-dead*.37,b.z);root.rotation.y=b.yaw;
    root.scale.setScalar(1-.985*dead**2);
    const wave=Math.sin(t*3.1),walk=clamp((Math.abs(b.vx)+Math.abs(b.vz))*.32);
    const move=Math.sin(t*8)*walk;
    torso.position.y=1.59+wave*.077+roar*.36+lift*.77-dive*.38-stun*.265+move*.064-dead*.31;
    torso.rotation.set(.068*move+stun*.16+dive*.21+dead*.35-.15*roar-.19*lift-.38*recoil,0,.026*wave-dead*.72);
    const charge=breath?progress:gorge?1-k:0;
    face.position.set(.065*Math.sin(t*2.44),1.16+.04*wave-.32*charge-.17*stun,.761+.126*charge-.36*recoil);
    face.rotation.set(.236+.059*wave-.26*roar+stun*.32-.14*lift-.205*(meteor?progress:0)-.18*recoil,
      Math.sin(t*2.21)*.073,.051*Math.sin(t*3.8)+stun*.18);
    mouth.rotation.x=.09+roar*.51+.68*charge+.065*wave+progress*.17;
    for(const {sign,fin,arm,foot} of pairs){
      const a=.191*Math.sin(t*3.2+.15*sign)+.14*lift+roar*.15+progress*.069;
      fin.rotation.set(.058+.049*wave,-.092*sign,sign*(a-.24*stun-.41*dead));
      arm.rotation.set(-.42*lift-.59*roar+.14*wave-sign*.39*move,sign*.071,sign*(.26*lift+.16*roar));
      foot.rotation.x=-.15*wave+sign*.28*move+.25*lift;
    }
    for(let i=0;i<spine.length;i++){
      const p=spine[i];
      const pitch=i===0?-.112-1.42*torso.rotation.x:i===1?-.13:.147+.083*Math.sin(t*3-i*.46);
      p.rotation.set(pitch,.202+.184*Math.sin(t*1.68-i*.52),.083*Math.cos(t*2-i*.63));
    }
    state.set(progress+roar*.56,flash*(this.fx.flash?2.04:.53),fury,t);
    face.localToWorld(this.muzzle.set(0,-.29,1.38));
    this.zone.visible=!!cast;
    if(cast){
      if(this.cast!==cast){this.cast=cast;mark(this.zone,cast,this.sim)}
      this.zone.material.uniforms.phase.value=progress;
    }
    const o=this.core;
    o.visible=!!(meteor||breath||roar>.39);
    if(o.visible){
      if(meteor){
        o.position.set(cast.x,cast.y+.21+11*(1-progress**3),cast.z);
        o.scale.setScalar(.187+progress*.62);
      }else{
        o.position.copy(this.muzzle);o.scale.setScalar(.064+.275*charge+roar*.11);
      }
      o.rotation.set(t*5,t*3,.1*t);
    }
    this.stream.visible=!!gorge;
    if(gorge){
      const a=this.muzzle,d=this.delta.copy(this.end).sub(a);
      const m=this.stream;
      m.position.lerpVectors(a,this.end,.5);
      m.scale.y=d.length();m.quaternion.setFromUnitVectors(up,d.normalize());
      m.material.uniforms.gain.value=(1-k*k)*.87;
      m.material.uniforms.t.value=t;
    }
    this.embers-=dt;
    if(this.embers<=0&&!b.dead){
      this.embers=.071;
      const f=this.fx,p=o.visible?o.position:this.muzzle;
      if(o.visible||fury){
        f.burst(p.x,p.y,p.z,{n:meteor?6:3,c:gold,c2:red,type:P.spark,s:meteor?.38:.19,vy:meteor?4:1.18,r:meteor?.56:.21,life:.46,sp:1.46});
      }
      if(stun)f.burst(b.x,b.y+2.94,b.z,{n:2,c:'#7fffff',type:P.star,r:.72,s:.29,vy:.65,life:.52,sp:.45});
    }
  }
  dispose(){
    this.group?.removeFromParent();
    this.body?.dispose();
    for(const m of [this.core,this.zone,this.stream]){
      m?.geometry.dispose();m?.material.dispose();
    }
    this.group=this.body=this.core=this.zone=this.stream=null;
  }
}
