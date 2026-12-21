/** The clearing motifs share three materials. Static local silhouettes are
 * assembled once per species and reused across its two camps. */
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {P} from '../render/vfx.js';
import {OCC_HEAD,occUniforms} from '../render/occlude.js';
const PI=Math.PI, TAU=PI*2, {sin,cos}=Math;
const v=(x,y,z)=>new T.Vector3(x,y,z);
const dyes={wolf:0x6dbaff,golem:0xff661b,bird:0x45f6bc};
const gold=0xf0bf6c, bronze=0x754119, jade=0x173947;
const seed=n=>()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);

function batch(){
  const lists=[[],[]];
  const paint=(g,tone,hot=0)=>{
    const a=g.index?g.toNonIndexed():g;
    if(g!==a)g.dispose();
    a.deleteAttribute('uv');
    const p=a.attributes.position,colors=new Float32Array(p.count*3),c=new T.Color(tone);
    for(let i=0;i<p.count;i++){
      const w=hot||(.66+.32*Math.min(1,p.getY(i)*1.47));
      colors[i*3]=w*c.r;colors[i*3+1]=w*c.g;colors[i*3+2]=w*c.b;
    }
    a.setAttribute('color',new T.BufferAttribute(colors,3));lists[hot?1:0].push(a);
  };
  return {paint,finish:()=>lists.map(parts=>{
    const g=mergeGeometries(parts);
    for(const part of parts)part.dispose();
    g.computeBoundingSphere();return g;
  })};
}
const cylinder=(x,y,z,rt,rb,h,s=8)=>new T.CylinderGeometry(rt,rb,h,s).translate(x,y,z);
const ring=(r,w,y,arc=TAU)=>new T.TorusGeometry(r,w,5,Math.ceil(13*r*arc/TAU)+8,arc).rotateX(-PI/2).translate(0,y,0);
function shrine(kind){
  const {paint,finish}=batch(),random=seed(dyes[kind]),hot=dyes[kind];
  const shine=kind==='wolf'?0xb0eaff:kind==='golem'?0xffdf77:0xceffb9;
  // Broken arcs inset into the floor. Leave the centre free for enemy tells.
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    paint(ring(3.75,.026,.049,.6).rotateY(a),gold);
    paint(ring(3.65,.014,.053,.46).rotateY(a+.07),hot,1.35);
    paint(new T.OctahedronGeometry(.15).scale(1,.16,2.4).translate(0,.063,3.7).rotateY(a+.09),shine,1.65);
  }
  for(let j=0;j<7;j++){
    const t=j*TAU/7+.17,rad=4.55+random()*.31,x=sin(t)*rad,z=cos(t)*rad;
    const at=(g)=>g.rotateY(t).translate(x,0,z);
    if(kind==='golem'){
      // Smouldering basalt, inlaid caps and floating ember beacons.
      for(let i=-1;i<=1;i++){
        const h=(i===0?1.4:.44)*(.64+random()*.65),d=i*.5,r=i?.26:.35;
        paint(at(cylinder(d,h*.5,0,r,r*1.18,h,6)),0x3b3039);
        for(let k=0;k<3;k++)paint(at(cylinder(d,h-.04-k*.106,0,r+.02,r+.02,.045,6)),k===1?hot:bronze,k===1?2:0);
        paint(at(cylinder(d,h+.033,0,r*.78,r+.046,.112,6)),gold);
        paint(at(cylinder(d,h+.108,0,r*.67,r*.68,.038,6)),hot,2);
        if(!i){
          for(const side of [-1,1]){
            const path=new T.CatmullRomCurve3([v(0,h,0),v(side*.32,h+.19,0),v(side*.42,h+.49,0),v(side*.37,h+.68,0)]);
            paint(at(new T.TubeGeometry(path,9,.029,6)),gold);
          }
          paint(at(new T.OctahedronGeometry(.22).scale(1,1.7,.9).translate(0,h+.49,0)),hot,2.9);
          paint(at(new T.TorusGeometry(.27,.019,4,24).translate(0,h+.49,0)),shine,1.84);
        }
      }
    }else if(kind==='wolf'){
      // Tilted clusters of hexagonal frosted quartz with gold inclusions.
      paint(at(new T.DodecahedronGeometry(.7,0).scale(1,.45,.75)),0x365177);
      for(let i=-2;i<=2;i++){
        const H=(1.47-Math.abs(i)*.46)*(.62+random()*.68),r=.16+random()*.107;
        const shard=g=>at(g.rotateZ(i*.32).rotateY(.72*random()).translate(-.14*i,.05,.14*i));
        const axis=random()*PI;
        const align=g=>at(g.rotateZ(i*.34).rotateY(axis*.18).translate(-.14*i,.05,.14*i));
        const gem=new T.LatheGeometry([[.56,0],[1,.19],[.73,.73],[.02,1]].map(([w,h])=>new T.Vector2(w*r,h*H)),6);
        const facet=gem.toNonIndexed();facet.computeVertexNormals();gem.dispose();
        const vert=facet.attributes.position;
        for(let n=0;n<vert.count;n++)vert.setX(n,vert.getX(n)+.16*vert.getY(n)**2);
        paint(align(facet),i===0?0x4194cf:0x80d4ef);
        paint(align(new T.OctahedronGeometry(.11).scale(.72,1.49,.72).translate(.16*H*H,H+.18,0)),shine,1.9);
        if(i)paint(shard(new T.OctahedronGeometry(.055).scale(1,2,1).translate(.1,H+.36,.18)),hot,2);
      }
    }else{
      // Broad, recurved leaves, bell-shaped lilies and gold pollen.
      for(let i=0;i<13;i++){
        const a=TAU*i/13,h=.56+random()*.76;
        const leaf=new T.PlaneGeometry(.32,h,4,8),p=leaf.attributes.position;
        for(let k=0;k<p.count;k++){
          const u=p.getX(k)/.16,l=Math.min(1,Math.max(0,.5+p.getY(k)/h));
          p.setXYZ(k,.17*u*(.03+sin(l*PI)**.6),h*l*(1.5-l*.74)+u*u*.042,l*l*.83);
        }
        leaf.computeVertexNormals();
        paint(at(leaf.rotateY(a)),[0x3ab68b,0x13685f,0x7cbd68][i%3]);
      }
      for(let i=-1;i<=1;i++){
        const l=i===0?1.75:.98,d=i*.42;
        const vine=new T.CatmullRomCurve3([v(0,.1,0),v(d*.51,l*.68,.03),v(d*.93,l,.09),v(d,l-.08,.18)]);
        paint(at(new T.TubeGeometry(vine,10,.021,6)),jade);
        for(let a=0;a<5;a++){
          const glow=new T.SphereGeometry(.126,7,5).scale(.52,1.72,.36).translate(0,-.15,.1).rotateX(-.18).rotateY(TAU*a/5);
          paint(at(glow.translate(d,l-.08,.18)),a%2?0xfc929c:0xffc278,1.3);
        }
        paint(at(new T.SphereGeometry(.084,7,5).translate(d,l-.42,.18)),shine,3);
      }
    }
  }
  return finish();
}

function skyHoop(){
  const {paint,finish}=batch();
  paint(new T.TorusGeometry(2.59,.102,8,80),jade);
  for(const r of [2.49,2.7])paint(new T.TorusGeometry(r,.034,6,80),gold);
  paint(new T.TorusGeometry(2.43,.034,6,80),0x56fadb,3.2);
  for(let j=0;j<16;j++){
    const a=j*TAU/16,g=new T.OctahedronGeometry(.17).scale(1,j%4?1.4:3.3,.67).translate(0,2.66,0).rotateZ(a);
    paint(g,j%4?gold:0xfeec86,j%4?0:2.2);
    paint(new T.TorusGeometry(2.59,.032,6,9,.201).rotateZ(a+.096).translate(0,0,.102),0x82ffef,2.4);
  }
  for(const sign of [1,-1])for(let i=0;i<5;i++){
    const wing=new T.OctahedronGeometry(.335).scale(2.9-i*.28,.36,.27)
      .rotateZ(.61-i*.132).translate(3.12,.66-i*.29,0).scale(sign,1,1);
    paint(wing,i%2?gold:0x77fbdf,i%2?0:1.85);
  }
  return finish();
}

// Thin the near side of a clearing if the camera backs into a foreground
// lantern. The far side, including the boss and telegraphs, stays opaque.
function clearLens(mat){
  mat.alphaToCoverage=true;
  mat.customProgramCacheKey=()=>'wild-clearing-v1';
  mat.onBeforeCompile=shader=>{
    occUniforms(shader.uniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sitePos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nsitePos=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 sitePos;\n'+OCC_HEAD)
      .replace('#include <dithering_fragment>',`#include <dithering_fragment>
        float a=smoothstep(.85,1.75,length(sitePos-cameraPosition));
        occApply(gl_FragColor,a*occFade(sitePos,.07));`);
  };
  return mat;
}
// Keep a CPU template across restarts. Each instance owns its GPU buffers.
const templates=new Map();
export class Highlands {
  constructor(stage,sim){
    this.s=sim;this.fx=stage.vfx;this.t=0;
    const root=this.root=new T.Group();stage.scene.add(root);
    this.dens=[];this.hoops=[];this.models={};
    this.mat=[new T.MeshStandardMaterial({vertexColors:true,metalness:.34,roughness:.42,side:T.DoubleSide}),
      new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})].map(clearLens);
    const pair=(key,make)=>{
      if(!templates.has(key))templates.set(key,make(key));
      const grp=new T.Group(),geo=this.models[key]??=templates.get(key).map(g=>g.clone());
      for(let i=0;i<geo.length;i++){
        const part=new T.Mesh(geo[i],this.mat[i]);part.receiveShadow=!i;grp.add(part);
      }
      root.add(grp);return grp;
    };
    for(const b of sim.beasts){
      const g=pair(b.kind,shrine);
      g.position.set(b.home.x,sim.floor(b.home.x,b.home.z),b.home.z);
      this.dens.push(g);
    }
    const w=sim.winds;
    w.gates.forEach((p,i)=>{
      const prev=i?w.gates[i-1]:w.launch,g=pair('wind',skyHoop);
      g.position.set(p.x,p.y,p.z);g.rotation.order='YXZ';
      g.rotation.y=Math.atan2(prev.x-p.x,prev.z-p.z);
      this.hoops.push(g);
    });
    const dust=this.dust=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),192);
    dust.frustumCulled=false;dust.count=0;root.add(dust);
    dust.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.mat4=new T.Matrix4();this.color=new T.Color();
  }
  frame(dt){
    const t=this.t+=dt,s=this.s,m=s.me,w=s.winds,q=this.dust;
    q.count=0;
    for(let i=0;i<this.hoops.length;i++){
      const g=this.hoops[i];
      g.visible=s.guide===2&&(!s.boss||s.boss.dead)&&(!w.active||i>=w.index);
      if(g.visible){
        g.rotation.z=.055*Math.sin(1.6*t+i);
        g.scale.setScalar(1+.019*Math.sin(t*4-i*1.2));
      }
    }
    for(let i=0;i<this.dens.length;i++){
      const g=this.dens[i],b=s.beasts[i],p=g.position;
      const d=Math.hypot(p.x-m.x,p.z-m.z);
      g.visible=d<34;
      if(d>22||b.dead)continue;
      this.color.set(dyes[b.kind]).multiplyScalar(3.6);
      for(let j=0;j<30;j++){
        const a=4.82*j+t*(.095+.055*Math.sin(j)),f=(j*.137+t*.24)%1;
        const r=3.95+Math.sin(j*21+f*4)*1.12,h=.16+f*3.1;
        const sz=.032*sin(f*PI)*(.7+.4*sin(t*3+j));
        q.setMatrixAt(q.count,this.mat4.makeScale(sz,sz*2.2,sz).setPosition(p.x+r*sin(a),p.y+h,p.z+r*cos(a)));
        q.setColorAt(q.count++,this.color);
      }
    }
    q.visible=q.count>0;
    if(q.count){q.instanceMatrix.needsUpdate=true;q.instanceColor.needsUpdate=true}
  }
  event(e){
    const f=this.fx,{x,y,z}=e;
    if(e.type==='gate'||e.type==='windWin'){
      f.burst(x,y+1,z,{type:P.feather,n:26,c:'#80ffe8',c2:'#ffd267',sp:5,s:.28,life:.69,g:-2});
      f.ring(x,z,3.2,'#63f5d2','#fff6ce',{y:y+.04,dur:.41});
    }
    if(e.type==='tame'){
      const b=e.prey,c=b.color;
      f.helix(b.x,b.y,b.z,.79,3.5,c,'#fffde7',{dur:.88});
      f.bolt(v(b.x,b.y+1.5,b.z),v(x,y+1,z),c,{w:.31,dur:.48});
      f.lotus(x,y,z,1.7,c,'#ffe39a',1.18);
    }
  }
  dispose(){
    this.dust.dispose();this.dust.geometry.dispose();this.dust.material.dispose();
    this.root.removeFromParent();
    for(const list of Object.values(this.models))for(const g of list)g.dispose();
    for(const mat of this.mat)mat.dispose();
  }
}
