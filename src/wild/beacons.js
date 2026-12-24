/** Gold supply lanterns, short wayfinding trails, and wind/ground interaction. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {findPath} from '../sim/nav.js';
import {goal} from './trials.js';
import {dist} from './arena.js';
import {P} from '../render/vfx.js';
import {occlude} from '../render/occlude.js';

function lantern(){
  const group=new T.Group(),inlay=[],wood=[],lit=[];
  const box=(x,y,z,w,h,d)=>new T.BoxGeometry(w,h,d).translate(x,y,z);
  const ring=(y,r,t)=>new T.TorusGeometry(r,t,6,32).rotateX(Math.PI/2).translate(0,y,0);
  const cap=(y,a,b,h)=>new T.CylinderGeometry(a,b,h,8).translate(0,y,0);
  // The lantern itself holds the coffer. Gold hoops, hanging tassels and
  // ornamental cloud corners are batched by material so they cast as one.
  wood.push(box(0,.52,0,1.68,.87,1.06),box(0,1.07,0,1.76,.23,1.13),cap(1.4,.5,.32,.14));
  for(const x of [-.75,-.43,.43,.75])inlay.push(box(x,.66,0,.076,1.02,1.14));
  for(const y of [.16,.87,1.16])inlay.push(box(0,y,0,1.81,.065,1.19));
  for(const z of [-.621,.621]){
    inlay.push(new T.BoxGeometry(.4,.4,.05).rotateZ(.785).translate(0,.79,z));
    lit.push(new T.OctahedronGeometry(.17).translate(0,.79,z));
  }
  lit.push(new T.SphereGeometry(.74,24,12).scale(1,1.22,1).translate(0,2.37,0));
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    inlay.push(new T.TorusGeometry(.76,.021,5,22,Math.PI).rotateZ(-Math.PI/2).scale(1,1.225,1).rotateY(a).translate(0,2.37,0));
    const x=Math.cos(a)*.68,z=Math.sin(a)*.68;
    wood.push(new T.CylinderGeometry(.018,.044,.36,6).translate(x,1.65,z));
    inlay.push(new T.SphereGeometry(.048,8,5).translate(x,1.47,z));
  }
  inlay.push(ring(2.38,.76,.026),cap(3.19,.31,.5,.11),cap(1.57,.5,.34,.09),cap(3.35,.07,.32,.22));
  for(const [geo,mat] of [[inlay,new T.MeshStandardMaterial({color:0xffc257,roughness:.28,metalness:.59,emissive:0x582603})],
      [wood,new T.MeshStandardMaterial({color:0x982627,roughness:.46})],
      [lit,new T.MeshBasicMaterial({color:new T.Color(3.7,1.27,.22)})]]){
    const flat=geo.map(g=>g.index?g.toNonIndexed():g);
    // Keep the drop prominent, but let a blade pass visibly behind it.
    const item=new T.Mesh(mergeGeometries(flat),occlude(mat,'supply',.065));
    item.castShadow=true;group.add(item);
    flat.forEach((g,i)=>{if(g!==geo[i])g.dispose()});
    geo.forEach(g=>g.dispose());
  }
  const halo=new T.Mesh(ring(.065,1.5,.036),new T.MeshBasicMaterial({color:new T.Color(3.8,1.9,.34)}));
  group.add(halo);
  return group;
}

export class Beacons {
  constructor(stage,s){
    this.sim=s;this.stage=stage;
    this.root=new T.Group();
    stage.scene.add(this.root);
    this.root.name='引路流萤';
    this.chest=s.free?null:lantern();
    if(this.chest)this.root.add(this.chest);
    const lights=this.lights=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial({color:0xffffff}),42);
    lights.frustumCulled=false;lights.count=0;lights.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // The first falling supply uses vertex colours even before the first pickup.
    // Allocate the attribute now so warm-up links the correct instancing variant.
    lights.setColorAt(0,new T.Color());
    this.root.add(lights);
    this.matrix=new T.Matrix4();this.color=new T.Color();
    this.path=null;this.repath=0;this.t=0;this.step=0;
  }
  frame(dt){
    const s=this.sim,m=s.me,t=this.t+=dt,d=s.delivery,fx=this.stage.vfx;
    const q=this.lights;q.count=0;
    const target=goal(s);
    if(this.chest){
      this.chest.visible=!!d;
      if(d){
        this.chest.position.set(d.x,d.y+d.remaining**2*.88,d.z);
        this.chest.rotation.y=t*.84;
        this.chest.rotation.z=d.available?0:.085*Math.sin(t*2);
      }
    }
    // Recompute only a few times a second. Trace the walkable path rather
    // than sending the player directly into a cliff.
    if(target&&!target.boss&&!target.gate&&s.free&&!m.combat&&!m.dead&&!m.aim&&s.time){
      if(target!==this.last||this.repath<t){
        this.last=target;this.repath=t+.46;
        this.path=[{x:m.x,z:m.z},...findPath(m.x,m.z,target.x,target.z)];
      }
      const path=this.path;
      let index=1,along=1.72+(t*2.35)%1.02;
      this.color.set(target.color).multiplyScalar(3.8);
      while(index<path.length&&q.count<13){
        const a=path[index-1],b=path[index],len=dist(a,b);
        if(along>len||!len){along-=len;index++;continue}
        const x=a.x+(b.x-a.x)*along/len,z=a.z+(b.z-a.z)*along/len;
        this.light(x,s.floor(x,z)+.19+.07*Math.sin(along*1.4-t*4),z,.054,.105);
        along+=1.02;
      }
    }
    if(d){
      this.color.setRGB(4.5,2.25,.32);
      for(let i=0;i<19;i++){
        const a=t*1.85+i*2.4,h=(i*.41+1.82*t)%7;
        this.light(d.x+Math.cos(a)*1.38,d.y+h,d.z+Math.sin(a)*1.38,.048,.19);
      }
    }
    if(s.souls){
      this.color.setRGB(3.6,1.45,.17);
      for(let j=0;j<3;j++)for(let i=0;i<6;i++){
        const angle=t*2+j*2.094-i*.084,r=.69+.08*Math.sin(t*2),k=(6-i)/6;
        this.light(m.x+r*Math.cos(angle),m.y+.9+.31*Math.sin(angle*2+t),m.z+r*Math.sin(angle),.069*k,.19*k);
      }
    }
    q.visible=!!q.count;
    if(q.visible){q.instanceMatrix.needsUpdate=true;q.instanceColor.needsUpdate=true}
    this.step-=dt;
    if(m.speed>1&&!m.dead&&!m.air&&this.step<0){
      this.step=m.sprinting?.14:.245;
      if(m.y<-.2){
        fx.onSplash?.(m.x,m.z,.85);
        fx.burst(m.x,m.y+.35,m.z,{type:P.drop,n:8,c:'#a5ecff',s:.13,sp:1.8,life:.34,g:-8,vy:1.8});
      }
    }
  }
  light(x,y,z,r,h){
    const q=this.lights;
    q.setMatrixAt(q.count,this.matrix.makeScale(r,h,r).setPosition(x,y,z));q.setColorAt(q.count++,this.color);
  }
  event(e){
    const v=this.stage.vfx;
    if(e.type==='arrived'||e.type==='cache'){
      v.ring(e.x,e.z,4.5,'#ffc260','#fff3b7',{y:e.y+.1,dur:.8});
      v.burst(e.x,e.y+1,e.z,{type:P.star,n:31,c:'#ffca66',c2:'#fff3b1',sp:4,s:.26,life:.74,g:-5,vy:1.8});
    }
    if(e.type==='lift'){
      v.helix(e.x,e.y,e.z,1.48,6.7,'#56ffed','#c6fff6',{dur:.9});
      v.burst(e.x,e.y+.3,e.z,{type:P.feather,n:24,c:'#96fffa',s:.38,sp:2.6,vy:7,g:-3,life:1.1});
    }
    if(e.type==='death'&&e.u.boss)this.stage.world.salute.launch(this.stage.cam);
  }
  dispose(){
    this.root.removeFromParent();
    this.root.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose();if(m.isInstancedMesh)m.dispose()}});
  }
}
