/** Two instanced flocks. Wings hinge at the shoulder, then bend toward
 * the tips. The body, neck, trailing legs and antennae stay rigid. */
import * as T from 'three';
import {shared} from './terrain.js';

function model(crane){
  const pos=[],tint=[],bend=[],ids=[];
  const tmp=new T.Color(),v=new T.Vector3();
  function point(x,y,z,color,flex=0){
    pos.push(x,y,z);
    tmp.set(color);
    tint.push(tmp.r,tmp.g,tmp.b);
    bend.push(flex);
    return pos.length/3-1;
  }
  // A curved fan of primary and secondary feathers on a common leading edge.
  function sheet(side,n,m,sample){
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,c]=sample(i/n,j/m);
      const a=point(side*x,y,z,c,1);
      if(i&&j){
        let b=a-n-1;
        if(side<0)ids.push(a,b-1,b,a,a-1,b-1);
        else ids.push(a,b,b-1,a,b-1,a-1);
      }
    }
  }
  function oval(x,y,z,w,h,d,color,pitch=0){
    const g=new T.SphereGeometry(1,8,5);
    g.scale(w,h,d);g.rotateX(pitch);g.translate(x,y,z);
    const start=pos.length/3,p=g.attributes.position;
    for(let i=0;i<p.count;i++)point(...v.fromBufferAttribute(p,i).toArray(),color);
    for(const i of g.index.array)ids.push(start+i);
    g.dispose();
  }
  const pearl=0xfff9e9,ink=0x152338,gold=0xf8ba64;
  if(crane){
    oval(0,0,-.03,.061,.057,.163,pearl);
    oval(0,.012,-.15,.05,.028,.104,ink,-.13);
    oval(0,.027,.175,.021,.022,.127,pearl,-.2);
    oval(0,.047,.24,.017,.016,.074,ink,-.19);
    oval(0,.06,.31,.033,.031,.045,pearl);
    oval(0,.081,.312,.024,.013,.03,0xe42c28);
    oval(0,.051,.379,.014,.012,.06,gold,.096);
    for(const s of [-1,1]){
      oval(.028*s,.063,.327,.007,.008,.009,ink);
      oval(.022*s,-.019,-.257,.006,.006,.147,ink,-.028);
      sheet(s,14,5,(u,t)=>[
        .024+.396*u,.012+Math.sin(u*3.14)*.045+.018*Math.sin(t*Math.PI),
        .092+.024*Math.sin(u*4)-.04*u-(.20-.103*u*u)*t,t>.89?0xbabdbd:pearl
      ]);
      for(let i=0;i<14;i++){
        const a=i/14,b=Math.max(0,a-.51)*2.4;
        sheet(s,4,4,(u,t)=>{
          const w=(u-.5)*(.8+Math.sin(t*3.14)*.53-.74*t*t)*.043;
          const l=.168-.018*Math.cos(a*9);
          return [.053+.37*a+w+Math.sin(b)*l*t,
            .009+.04*Math.sin(a*3.14)-.052*t*t+.01*Math.sin(u*3.14)+.005*a,
            .007+.044*Math.sin(a*4)-Math.cos(b)*l*t+w*b+.012*i/14,
            t<.26?pearl:t<.5?0xc2cdda:i<6?0x435775:ink];
        });
      }
    }
  }else{
    oval(0,.007,0,.024,.026,.184,0x785144);
    for(const s of [-1,1]){
      oval(.023*s,.041,.174,.004,.005,.08,ink,-.4);
      for(const hind of [false,true]){
        sheet(s,20,12,(u,t)=>{
          const a=(u-.5)*(hind?2.04:1.67)+(hind?-.87:.51);
          const curve=Math.sin(Math.PI*u);
          const r=t*((hind?.17:.23)+curve*.18+Math.cos(u*31)*.012);
          const x=.009+Math.cos(a)*r,z=(hind?-.032:.032)+Math.sin(a)*r;
          const eye=Math.hypot(u-.56,t-.73);
          const shade=t>.95||u<.02||u>.98?0x393754:
            eye<.115?eye<.065?pearl:ink:t>.83&&Math.sin(u*30)>.45?pearl:
            t<.23||t>.82?0x4f7ca5:Math.sin(u*30)>.81?0x88aecc:0xfff5df;
          return [x,.04*curve*t+.01*Math.sin(u*11),z,shade];
        });
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(ids);
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(tint,3));
  g.setAttribute('wing',new T.Float32BufferAttribute(bend,1));
  g.computeVertexNormals();
  return g;
}
export function wingedFlock(n,crane){
  const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.78});
  mat.customProgramCacheKey=()=>crane?'silk-crane':'garden-butterfly';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.flyTime=shared.time;
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>',`#include <common>
        attribute float wing, birdPhase;
        uniform float flyTime;`)
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float reach=abs(position.x);
        float a=flyTime*`+(crane?'4.7':'19.')+`+birdPhase-reach*1.34;
        float theta=wing*(`+(crane?'.09+sin(a)*(.33+.25*sin(flyTime*.89))':'.48+sin(a)*.87')+`);
        float cs=cos(theta),sn=sin(theta)*sign(position.x);
        mat2 hinge=mat2(cs,sn,-sn,cs);
        objectNormal.xy=hinge*objectNormal.xy;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.xy=hinge*position.xy;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*'+(crane?'.19;':'.62;'));
  };
  const mesh=new T.InstancedMesh(model(crane),mat,n);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const phase=new T.InstancedBufferAttribute(new Float32Array(n),1);
  mesh.geometry.setAttribute('birdPhase',phase);
  const tints=[0x91ebff,0xffb3e0,0xffce69,0xf9ffef].map(c=>new T.Color(c));
  const fade=new T.Vector3();
  const bounds=new T.Sphere(new T.Vector3(),crane?2.55:.27);
  // Do not pay the feather geometry cost for out-of-frame birds. Keep
  // each animal's phase independent of its slot in the visible batch.
  mesh.userData.update=(fn,t,frustum,eye)=>{
    let count=0;
    for(let i=0;i<n;i++){
      const m=fn(t,i);
      bounds.center.setFromMatrixPosition(m);
      if(frustum && !frustum.intersectsSphere(bounds))continue;
      if(crane&&eye){
        const distance=eye.distanceToSquared(bounds.center);
        if(distance<10)continue;
        if(distance<36)m.scale(fade.setScalar(T.MathUtils.smoothstep(distance,10,36)));
      }
      if(!crane)mesh.setColorAt(count,tints[i%4]);
      phase.setX(count,i*2.38);
      mesh.setMatrixAt(count++,m);
    }
    mesh.count=count;
    mesh.visible=count>0;
    phase.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  };
  return mesh;
}
