/** Close photography layer. A small moving window over the same planting
 * coordinates used by the landscape prevents grass growing on the lane.
 * One GPU instance buffer, reused on cell changes, no extra shadow pass. */
import * as T from 'three';
import { shared } from './terrain.js';
import { Rand } from './noise.js';

function geometry(instanced=false) {
  const p=[],col=[],n=[],idx=[];
  const vertex=(x,y,z,c,a,tilt=.6)=>{
    const i=p.length/3;
    p.push(x,y,z);col.push(c.r,c.g,c.b);
    n.push(Math.cos(a)*tilt,Math.sqrt(1-tilt*tilt),Math.sin(a)*tilt);
    return i;
  };
  const finish=()=>{
    const g=instanced?new T.InstancedBufferGeometry():new T.BufferGeometry();
    for(const [name,array] of Object.entries({position:p,normal:n,color:col}))
      g.setAttribute(name,new T.Float32BufferAttribute(array,3));
    g.setIndex(idx);
    return g;
  };
  return {vertex,idx,finish};
}

function blades(){
  const {vertex,idx,finish}=geometry(true);
  const R=new Rand(490);
  for(let i=0;i<13;i++){
    const a=i*2.4, angle=a+R.r(-.94,.94), cx=Math.cos(angle),cz=Math.sin(angle);
    const d=R.r(.13,.59), x=d*Math.cos(a), z=d*Math.sin(a);
    const broad=i%4===0, h=broad?R.r(.16,.25):R.r(.19,.54);
    const w=broad?.044:R.r(.009,.024), length=R.r(.17,.41);
    const tip=new T.Color(R.pick([0x7fc279,0x5da874,0xb8d764,0x8aba52,0xa7ca63]));
    const curl=R.r(.23,.48), root=new T.Color(0x16382e);
    let prev;
    // Lean progressively along the stem instead of meeting at a hinge.
    // A four-row ribbon costs seven triangles including the tapered point.
    for(const t of [0,.31,.60,.82,1]){
      const u=t*t*length, y=h*(t+(broad?1.83:.83)*t*(1-t)-(broad?curl:.08)*t*t)-.05*(1-t);
      const half=w*(.31+.73*Math.sin(t*3.14))*(1-t*.38);
      if(t===1){
        const k=vertex(x+cx*u,y,z+cz*u,tip,angle,.27);
        idx.push(prev,prev+1,k);
        continue;
      }
      let k;
      for(const v of [-1,1]){
        const tone=root.clone().lerp(tip,t*(v>0?.89:.51));
        k=vertex(x+u*cx-v*half*cz,y,z+u*cz+v*half*cx,tone,angle+v*.78,.79-.38*t);
      }
      if(t>0)idx.push(prev,prev+1,k-1,prev+1,k,k-1);
      prev=k-1;
    }
  }
  return finish();
}

export function meadow(group,sites){
  const capacity=1280, radius=16;
  const g=blades(),packed=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4);
  packed.setUsage(T.DynamicDrawUsage);
  g.setAttribute('bladePatch',packed);
  g.instanceCount=0;
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,side:T.DoubleSide});
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{t:shared.time,wind:shared.wind});
    s.vertexShader=s.vertexShader
      .replace('#include <common>',`#include <common>
        attribute vec4 bladePatch;
        uniform float t,wind;`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float a=bladePatch.w*33.;
        mat2 rotateBlade=mat2(cos(a),sin(a),-sin(a),cos(a));
        objectNormal.xz=rotateBlade*objectNormal.xz;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 dp=bladePatch.xyz-cameraPosition;
        float density=1.-smoothstep(64.,196.,dot(dp,dp));
        transformed.xz=rotateBlade*transformed.xz;
        float gust=sin(1.7*t+dot(bladePatch.xz,vec2(.43,.55))+.85*position.y);
        float wave=gust*.75+.35*sin(3.5*t+a+position.x*4.);
        transformed.xz+=vec2(.61,.37)*wave*wind*position.y*position.y;
        transformed*=density;
        transformed=bladePatch.xyz+transformed*bladePatch.w;
        transformed.y-=.08*(1.-density);`);
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',
      T.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.13,.21,.24);`);
  };
  m.customProgramCacheKey=()=>'nearGrass';
  const mesh=new T.Mesh(g,m);
  mesh.name='garden-closeup';
  mesh.visible=false;mesh.frustumCulled=false;mesh.receiveShadow=true;
  group.add(mesh);

  const bins=new Map();
  for(const p of sites){
    const key=Math.floor(p.x/8)*256+Math.floor(p.z/8);
    if(!bins.has(key))bins.set(key,[]);
    bins.get(key).push(p);
  }
  const last=new T.Vector3(Infinity,Infinity,Infinity);
  return camera=>{
    if(last.distanceToSquared(camera)<1)return;
    last.copy(camera);
    let n=0;
    const u=Math.floor(camera.x/8),v=Math.floor(camera.z/8);
    // Consume central regions first so the rare density cap only drops
    // the outermost blades, which are already under the fade threshold.
    outer:for(let r=0;r<=2;r++)for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      const bin=bins.get((u+i)*256+v+j);
      if(!bin)continue;
      for(const {x,y,z,s} of bin){
        if((x-camera.x)**2+(y-camera.y)**2+(z-camera.z)**2>radius*radius)continue;
        packed.setXYZW(n++,x,y,z,s);
        if(n===capacity)break outer;
      }
    }
    mesh.visible=n>0;g.instanceCount=n;
    if(n){
      packed.clearUpdateRanges();
      packed.addUpdateRange(0,n*4);packed.needsUpdate=true;
    }
  };
}

/** Three flowering stems with bent leaves and a ring of folded petals
 * replace five unconnected flat flowers, at the same triangle budget. */
export function crocus(hue){
  const {vertex,idx,finish}=geometry(),R=new Rand(383);
  const stem=new T.Color(0x648545), petal=new T.Color(hue);
  const edge=petal.clone().lerp(new T.Color(0xfff2df),.62);
  const pollen=new T.Color(0xffbb46).multiplyScalar(1.8);
  for(let i=0;i<3;i++){
    const a=i*2.4, x=Math.sin(a)*.26,z=Math.cos(a)*.26,h=R.r(.29,.58);
    for(const angle of [a,a+1.571]){
      const c=Math.cos(angle),s=Math.sin(angle);
      const b=vertex(.3*x-c*.014,-.084,.3*z-s*.014,stem,a);
      vertex(.3*x+c*.014,-.084,.3*z+s*.014,stem,a);
      vertex(x-c*.01,h,z-s*.01,stem,a);vertex(x+c*.01,h,z+s*.01,stem,a);
      idx.push(b,b+1,b+2,b+1,b+2,b+3);
      const l=vertex(.43*x,.13*h,.43*z,stem,angle);
      for(const v of [-1,0,1])
        vertex(x*.67+c*.11-s*.039*v,h*(v===0?.57:.52),z*.67+s*.11+c*.039*v,
          new T.Color(v===0?0xaace66:0x559350),angle+v);
      vertex(x+c*.23,h*.67,z+s*.23,new T.Color(0x9ebd54),angle);
      for(const j of [0,1,2,0,2,3,1,4,2,2,4,3])idx.push(l+j);
    }
    for(let j=0;j<6;j++){
      const q=a+j*Math.PI/3,c=Math.cos(q),s=Math.sin(q);
      const b=vertex(x,h,z,pollen,q,.31);
      for(const v of [-1,0,1]){
        vertex(x+.10*c-.055*s*v,h+(v===0?.045:.072),z+.10*s+.055*c*v,
          v===0?petal:edge,q+v*.8);
      }
      vertex(x+.152*c,h+.096,z+.152*s,edge,q);
      for(const k of [0,1,2,0,2,3,1,4,2,2,4,3])idx.push(b+k);
    }
  }
  return finish();
}
