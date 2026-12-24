/** Hero-specific solid silhouettes. One instanced pass for all visible attacks.
 * Strokes use ordinary alpha so the dark facets survive overlapping glows. */
import * as T from 'three';
import { SEAL } from './vfxkit.js';

const LIMIT = 10;
const RELEASE = 0, CONTACT = 1, DASH = 2, ULT = 3, FINISH = 4;
const vertexShader = `
attribute vec4 anchor; // xyz, elapsed fraction
attribute vec4 axis;   // directed scale in xz, hero seal, phase
attribute vec4 paint;
varying vec4 pigment;
varying vec2 uvStroke;
void main(){
  float t=anchor.w, hero=axis.z, phase=axis.w;
  float u=position.x, side=position.y, lane=position.z;
  float signX=mod(lane,2.)*2.-1., pairId=floor(lane*.5);
  float a=lane*1.04719755, belly=4.*u*(1.-u);
  float spread=1.-pow(1.-t,4.), throwY=4.*t*(1.-t);
  // Local right, up, forward. Each lane is a folded strip with a raised spine.
  vec3 path;
  vec3 across=vec3(1.,.18,0.);
  float w;
  if(hero<.5){
    // Dragon spear: long central leaf and two twisting pairs of barbs.
    float angle=3.7*u-2.2*t+1.57*pairId;
    float curl=signX*pairId*(.052+.066*belly);
    path=vec3(cos(angle)*curl,sin(angle)*curl,u*(1.-pairId*.115));
    if(lane<.5)path.x=-.012;
    if(lane>.5&&lane<1.5)path.x=.012;
    w=(.021+.086*max(0.,1.-abs(u-.74)*4.))*(1.-.25*pairId);
  }else if(hero<1.5){
    // The paired knives cut across one another in opposite planes.
    float s=1.95*(u-.5);
    path=vec3(signX*s*.75,.28*s+.052*pairId,.16+.58*belly-pairId*.108);
    across=vec3(.06*signX,.44,1.);
    w=belly*(.085-.028*pairId);
  }else if(hero<2.5){
    // Six pointed star with alternating long and short rays.
    a+=t*.81;
    vec2 ray=vec2(sin(a),cos(a));
    vec2 p=ray*(.07+u*(.55+signX*.115));
    path=vec3(p.x,p.y*.41,.42+p.y);
    across=vec3(ray.y,0.,-ray.x);
    w=.163*max(0.,min(3.*u,(1.-u)*1.33));
  }else if(hero<3.5){
    // Fletching opens behind the solar arrow, then snaps shut.
    float j=pairId+.6;
    path=vec3(signX*(.034+(1.-u)*j*(.16-.11*t)),.07*j*belly,u*.8+.2-.18*pairId);
    w=(.052+.032*pairId)*belly;
  }else if(hero<4.5){
    // Stone chips on ballistic arcs, angular chipped shoulders.
    vec2 normal=vec2(sin(a),cos(a));
    vec2 p=normal*(.17+.49*spread+.17*u);
    path=vec3(p.x,(.21+.087*pairId)*throwY+.29*u-.26*t*t,.42+p.y);
    across=vec3(normal.y,.21,-normal.x);
    w=.129*min(1.,min(7.*u,(1.-u)*3.5));
  }else if(hero<5.5){
    // Lotus petals unfurl from a shared root.
    vec2 normal=vec2(sin(a),cos(a));
    vec2 p=normal*(.07+u*(.25+.43*spread));
    path=vec3(p.x,.47*u*u+.13*belly,.31+p.y);
    across=vec3(normal.y,.12,-normal.x);
    w=.19*belly*u*1.5;
  }else if(hero<6.5){
    // Phoenix pinions, each pair offset along the swept wing.
    path=vec3(signX*(.04+u*(.94-pairId*.16)),.28*u*u+.19*belly*throwY,
              .43+.34*belly-u*(.22+.17*pairId));
    across=vec3(.15*signX,.37,1.);
    w=.092*belly;
  }else if(hero<7.5){
    // Three swords. Left/right halves join on each raised centre line.
    float fan=pairId-1.;
    path=vec3(fan*(.16+.34*u),.06*abs(fan),u-.19*abs(fan));
    w=.058*min(1.,min(u*6.,(1.-u)*5.))+.101*max(0.,1.-abs(u-.1875)*16.);
    path.x+=signX*w*.5;
    w*=.5;
  }else if(hero<8.5){
    // Branching bolts. Keep the joints fixed for the life of a bolt.
    float knot=fract(sin(floor(u*8.+.01)*8.+lane*11.)*93.52)-.5;
    path=vec3(signX*u*(.078+.19*pairId)+.205*knot*belly,.18*knot+.09*pairId,u);
    w=(.037-.008*pairId)*(1.-u*.67);
  }else{
    // Unequal facets crown the ice cleave.
    path=vec3(signX*(.05+pairId*.13)*(1.+u),u*(.48-.085*pairId),
              (.13+u*(.86-.17*pairId)));
    w=.109*min(1.,min(u*5.,(1.-u)*3.2));
  }
  w*=1.-.8*smoothstep(.52,1.,t);
  path+=across*side*w;
  path.y+=w*(1.-abs(side))*.68;
  if(phase<.5){
    path.z=path.z*(.5+.5*spread)+.115*t;
  }else if(phase<1.5){
    path.z-=.31;
    path.xz*=.61+.49*spread;
    path.y+=.17*throwY;
  }else if(phase<2.5){
    path.x*=.68;
    path.z=-.18-abs(path.z)*(1.08+.37*t);
  }else if(phase<3.5){
    path.z-=.33;
    path.xz*=.36+.7*spread;
    path.y+=.49*spread;
  }else{
    // On the actual last hit, the crest splits into six asymmetric plates.
    // They travel away from a hollow centre, then fall under gravity.
    float speed=1.-.09*pairId;
    vec2 outward=vec2(sin(a+.39),cos(a+.39));
    path.z-=.31;
    path.xz=path.xz*(.21+.41*spread)+outward*(.27+.56*spread)*speed;
    path.z+=.17*spread;
    path.y=path.y*.59+(.16+.037*pairId)*throwY-.34*t*t;
  }
  vec3 offset=vec3(dot(axis.yx,path.xz),length(axis.xy)*path.y,
                   dot(vec2(-axis.x,axis.y),path.xz));
  pigment=vec4(paint.rgb,paint.a*(1.-smoothstep(.29,1.,t)));
  uvStroke=vec2(u,side);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(anchor.xyz+offset,1.);
}`;
const fragmentShader = `
varying vec4 pigment;
varying vec2 uvStroke;
void main(){
  float side=uvStroke.y;
  float edge=abs(side);
  float spine=1.-smoothstep(0.,.25,edge);
  float bevel=smoothstep(.65,.92,edge);
  vec3 face=pigment.rgb*(.31+smoothstep(-.1,.1,side)*.73);
  vec3 shine=mix(pigment.rgb,vec3(1.),.73);
  vec3 c=mix(face,shine,spine*.8+bevel*.89);
  gl_FragColor=vec4(c,pigment.a*(1.-smoothstep(.9,1.,edge)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class CanyonWakes {
  constructor(scene) {
    const g=this.geom=new T.InstancedBufferGeometry(), points=[], indices=[];
    for(let lane=0;lane<6;lane++)for(let i=0;i<=16;i++){
      const n=points.length/3;
      for(let side=-1;side<=1;side++)points.push(i/16,side,lane);
      if(i)for(const j of [n,n+1])indices.push(j-3,j-2,j,j,j-2,j+1);
    }
    g.setIndex(indices);
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    for(const key of ['anchor','axis','paint'])
      g.setAttribute(key,new T.InstancedBufferAttribute(new Float32Array(4*LIMIT),4).setUsage(T.DynamicDrawUsage));
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,transparent:true,depthWrite:false});
    mat.forceSinglePass=true;
    const m=this.mesh=new T.Mesh(g,mat);
    m.frustumCulled=false;
    m.renderOrder=8;
    scene.add(m);
    this.slots=Array.from({length:LIMIT},()=>({color:new T.Color()}));
    this.clear();
  }
  clear(){
    for(const s of this.slots){s.left=0;s.follow=s.owner=null;}
    this.next=new WeakMap();
    this.geom.instanceCount=0;
    this.mesh.visible=false;
  }
  release(v,u,y,dir,r,x=u.x,z=u.z){
    return this.emit(v,u,RELEASE,x,y,z,dir,r,u.hero.melee?.24:.19);
  }
  impact(v,u,x,y,z,dir,r){
    if(this.next.get(u)?.[FINISH]>v.time)return false;
    return this.emit(v,u,CONTACT,x,y,z,dir,r,.28+Math.min(.21,r*.053));
  }
  finish(v,u,x,y,z,dir){
    // An area hit is reported just before dmg. Reuse its slot instead of
    // stacking two bursts at the same point on the same frame.
    for(const s of this.slots){
      if(s.phase===CONTACT&&s.owner===u&&s.left===s.dur)s.left=0;
    }
    return this.emit(v,u,FINISH,x,y,z,dir,3.85,.57);
  }
  dash(v,h,y,t){
    const u=h.u;
    this.emit(v,u,DASH,u.x,y+1,u.z,u.dir,2.7,t+.07,h);
  }
  ultimate(v,u,y,e){
    const dir=Math.hypot(e.dx,e.dz)>.01?Math.atan2(e.dx,e.dz):u.dir;
    return this.emit(v,u,ULT,u.x,y+.37,u.z,dir,3.9,Math.min(.92,.52+(e.t||0)));
  }
  emit(v,u,phase,x,y,z,dir,r,dur,follow=null){
    const hero=SEAL[u?.hero?.id];
    if(hero===undefined||!Number.isFinite(x+y+z+dir+r+dur)||dur<=0||v.q<=0)return false;
    let next=this.next.get(u);
    if(!next)this.next.set(u,next=[0,0,0,0,0]);
    // Only one wake per volley or penetrating hit cluster. Reserve room for ultimates.
    if(next[phase]>v.time)return false;
    const base=Math.min(LIMIT-3,Math.ceil(7*v.q*v.crowd));
    const cap=base+(phase>=ULT?3:phase===CONTACT?1:0);
    let s;
    for(let i=0;i<cap;i++)if(this.slots[i].left<=0){s=this.slots[i];break;}
    if(!s)return false;
    next[phase]=v.time+(phase===CONTACT?.16:phase===FINISH?.24:.1);
    const calm=v.resonance.calm;
    const scale=r*(calm?.73:1);
    s.x=x;s.y=y;s.z=z;s.follow=follow;s.owner=u;
    s.dx=Math.sin(dir)*scale;s.dz=Math.cos(dir)*scale;
    s.hero=hero;s.phase=phase;s.left=s.dur=dur;
    s.color.set(v.colors(u)[0]);
    s.alpha=(phase===DASH?.67:.93)*v.crowd*(v.flash&&!calm?1:.43);
    return true;
  }
  update(dt){
    const a=this.geom.attributes;
    let n=0;
    for(const s of this.slots){
      if(s.left<=0)continue;
      const h=s.follow;
      if((s.left-=dt)<=0||(h&&(!h.vis||!h.u.alive))){
        s.left=0;s.follow=s.owner=null;continue;
      }
      if(h&&h.x!==undefined){s.x=h.x;s.y=h.y+1;s.z=h.z;}
      a.anchor.setXYZW(n,s.x,s.y,s.z,1-s.left/s.dur);
      a.axis.setXYZW(n,s.dx,s.dz,s.hero,s.phase);
      a.paint.setXYZW(n++,s.color.r,s.color.g,s.color.b,s.alpha);
    }
    this.geom.instanceCount=n;
    this.mesh.visible=n>0;
    if(n)a.anchor.needsUpdate=a.axis.needsUpdate=a.paint.needsUpdate=true;
  }
}
