import * as T from 'three';
import {CurtainMotif} from './curtain-motifs.js';

import {CourtSeal} from './curtain-seal.js';
import {sparks} from './curtain-sparks.js';

const smooth=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
// Bent leaf, split blossom or fletching; the midrib catches the key light.
function confetti(id){
  const g=new T.BufferGeometry(),xyz=[],ix=[];
  const feather=id==='zhuguang',bloom=id==='yueying';
  for(let i=0;i<=10;i++){
    const u=i*.1;
    const z=2*u-1;
    let w=Math.pow(Math.sin(Math.PI*u),.64);
    if(bloom)w=Math.sqrt(u)*(1.1+.38*Math.sin(u*Math.PI));
    if(feather)w*=i%2?.43:.85;
    const curve=.48*z*z;
    xyz.push(-w,curve+.32*w,z, 0,curve,z-(bloom&&i===10?.25:0), w,curve-.12*w,z);
    if(i){
      const k=i*3;
      ix.push(k-3,k-2,k, k,k-2,k+1, k-2,k-1,k+1, k+1,k-1,k+2);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

function trailBand(){
  const geometry=new T.BufferGeometry(),positions=new T.BufferAttribute(new Float32Array(6*18),3);
  const colors=[],index=[];
  for(let i=0;i<18;i++){
    const k=1-i/17;
    colors.push(.35,.65,1,.04*k, 1,1,1,.84*k*k);
    const a=i*2;
    if(i)index.push(a-2,a-1,a,a,a-1,a+1);
  }
  geometry.setAttribute('position',positions.setUsage(T.DynamicDrawUsage));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  geometry.setIndex(index);
  return geometry;
}
export class CurtainFX{
  constructor(scene,won,id,color,lite,geos){
    this.won=won;this.id=id;this.lite=lite;
    this.owned=[];
    const mesh=(g,mat)=>{
      const m=new T.Mesh(g,mat);this.owned.push(m);
      scene.add(m);return m;
    };
    const gold=won?'#ffd282':'#abdfff';
    const beam=(tint,other)=>new T.MeshBasicMaterial({color:tint,transparent:true,depthWrite:false,
      blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,...other});
    this.motif=new CurtainMotif(scene,id,won,lite,geos);
    this.seal=new CourtSeal(scene,id,won,lite,this.motif);
    this.flare=mesh(new T.RingGeometry(.991,1,96),beam(won?color:gold));
    this.flare.rotation.x=-Math.PI/2;this.flare.position.y=.039;
    this.trail=mesh(trailBand(),beam(color,{vertexColors:true}));
    this.trail.frustumCulled=false;
    this.trailTimes=new Float32Array(18);
    this.stars=sparks(lite,won,id,color);this.owned.push(this.stars);scene.add(this.stars);
    this.tmp=new T.Object3D();
    const leaves=new T.InstancedMesh(confetti(id),new T.MeshStandardMaterial({side:T.DoubleSide,
      color:this.motif.c,emissive:this.motif.shade,emissiveIntensity:.36,roughness:.44,metalness:.38}),lite?10:23);
    leaves.frustumCulled=false;this.owned.push(leaves);this.leaves=leaves;scene.add(leaves);
    leaves.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.light=new T.PointLight(won?color:gold,1,4);
    scene.add(this.light);
  }
  frame(t,pose,glow){
    const {won,flare,stars,leaves,tmp,trail,light}=this;
    light.position.copy(pose.hilt);light.position.z+=.24;
    if(this.time===t&&this.glow===glow)return;
    this.time=t;this.glow=glow;
    const h=t-pose.beat,k=smooth(h,-.06,.32),fade=1-smooth(h,.33,1.24);
    const answer=smooth(t,2.91,3.46)*(1-smooth(t,3.56,4.33));
    const rest=smooth(t,3.29,4.45);
    this.seal.frame(t,h,glow,answer,pose.lensKey?.[2]??0);
    const ripple=t>2.89?t-3.4:h;
    flare.scale.setScalar(.25+2.25*smooth(ripple,-.04,1.09));
    flare.material.opacity=glow*(t>2.89?.39:.71)*smooth(ripple,-.04,.11)*(1-smooth(ripple,.15,.83));
    flare.visible=flare.material.opacity>.001;
    const resolve=smooth(t,2.22,2.54)*(1-smooth(t,2.61,3.31));
    light.intensity=(won?.08:.05)+glow*(.84*k*fade+.26*resolve+.38*answer);
    this.motif.frame(h,glow,t,answer);
    trail.material.opacity=glow*(won?.9:.4)*smooth(h,-.47,-.09)*(1-smooth(h,.07,.57));
    trail.visible=trail.material.opacity>.001;
    if(trail.visible&&t!==this.last){
      const {position:data,color}=trail.geometry.attributes;
      const times=this.trailTimes,reset=!this.last||t<this.last||t-this.last>.19;
      data.array.copyWithin(6,0,-6);times.copyWithin(1,0,-1);times[0]=t;
      data.setXYZ(0,pose.hilt.x,pose.hilt.y,pose.hilt.z);
      data.setXYZ(1,pose.tip.x,pose.tip.y,pose.tip.z);
      // Fade by elapsed time instead of smearing 18 frames across slow GPUs.
      for(let i=1;i<18;i++){
        if(reset){data.array.copyWithin(6*i,0,6);times[i]=t}
        const weight=1-smooth(t-times[i],0,.168);
        color.setW(2*i,.04*weight);color.setW(2*i+1,.84*weight*weight);
      }
      data.needsUpdate=true;color.needsUpdate=true;
    }
    this.last=trail.visible?t:0;
    const u=stars.material.uniforms;
    u.t.value=t;u.h.value=h;u.glow.value=glow;
    u.hilt.value.copy(pose.hilt);u.tip.value.copy(pose.tip);
    stars.geometry.instanceCount=stars.geometry.attributes.seed.count*(t>4.36?.25:1);
    for(let i=0;i<leaves.count;i++){
      const age=(i*.412+t*(.087+.022*(i%4)))%1;
      const x=(i%2?-1:1)*(.69+i%6*.34)+Math.sin(age*7+i)*.33;
      tmp.position.set(x,2.95-3*age,i%3*.68-.88-.94*(1-smooth(Math.abs(x),.55,.89)));
      tmp.rotation.set(i+t*2.8,t*.94+i,age*9+i);
      const w=(won?.021:.015)*Math.sin(Math.PI*age)*(1-.54*rest);
      tmp.scale.set(w,w,2.17*w);tmp.updateMatrix();leaves.setMatrixAt(i,tmp.matrix);
    }
    leaves.instanceMatrix.needsUpdate=true;
  }
  dispose(){
    this.motif.dispose();
    for(const m of this.owned){m.geometry.dispose();m.material.dispose();m.dispose?.()}
    this.seal.dispose();this.light.dispose();
  }
}
