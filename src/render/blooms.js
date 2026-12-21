/** Lilies in small drifts and cascading blossom clusters. The same folded
 * petals are shaded face by face, with a translucent ridge and a gold eye. */
import * as T from 'three';
import { groundY, shared } from './terrain.js';
import { Rand } from './noise.js';
import { laneDist, riverDist, RIVER_HW, walkSdf, bushAt, baseDist } from '../sim/map.js';
import { SPOTS } from './landmarks.js';

export function blooms(boughs){
  const R=new Rand(32435),pos=[],uv=[],indices=[],data=[],state=[];
  const put=(x,y,z,s,color,seed=0,angle=0)=>{
    data.push(x,y,z,s);state.push(color,seed,angle,R.r(0,6.28));
  };
  // Petal edges curl back towards the centre.
  for(let i=0;i<5;i++){
    const start=pos.length/3;
    const a=i*Math.PI*.4,ca=Math.cos(a),sa=Math.sin(a);
    for(const [r,w,h] of [[0,0,.17],[.62,-.42,.42],[.61,0,.29],[.62,.42,.42],[1.05,0,.56]]){
      pos.push(r*ca-w*sa,h,r*sa+w*ca);
      uv.push(r,w*2.34);
    }
    for(const j of [0,1,2,0,2,3,1,4,2,2,4,3])indices.push(start+j);
  }
  const root=pos.length/3;
  for(let i=0;i<3;i++){
    const a=i*2.094;
    pos.push(.065*Math.sin(a),-1.8,.065*Math.cos(a),.072*Math.sin(a),.21,.072*Math.cos(a));
    uv.push(-1.,0.,-1.,0.);
    const t=root+i*2,k=root+(i+1)%3*2;
    indices.push(t,k,t+1,k,k+1,t+1);
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  // Choose one tint for each drift, leaving the walkable lane and stealth
  // volumes completely clear. Vary scale and inclination within the drift.
  const bed=(x,z,count,color)=>{
    for(let j=0;j<count;j++){
      const a=j*2.4,r=R.r(.1,1.68),u=x+r*Math.cos(a),v=z+r*Math.sin(a);
      if(bushAt(u,v)||laneDist(u,v)<.09||baseDist(u,v)<-1.5)continue;
      const y=groundY(u,v);
      if(y<-.27)continue;
      put(u,y+R.r(.058,.138),v,R.r(.090,.16),color,0,R.r(-.52,.52));
    }
  };
  for(let i=0;i<1400;i++){
    const x=R.r(-71,71),z=R.r(-71,71),lane=laneDist(x,z),rd=riverDist(x,z);
    if(lane<.15 || (lane>3.2 && walkSdf(x,z)<.12 && Math.abs(rd-RIVER_HW)>1.35))continue;
    if(rd<RIVER_HW-1)continue;
    bed(x,z,13,rd<RIVER_HW+1.5?1:R.pick([0,1,2,3]));
  }
  for(const [x,z] of SPOTS)for(let k=0;k<8;k++){
    bed(x+3*Math.cos(k*.785),z+3*Math.sin(k*.785),15,k%3?1:0);
  }
  for(const {x,y,z,s,sy} of boughs){
    if(Math.max(Math.abs(x),Math.abs(z))>76||R.n()>.61)continue;
    const phase=R.r(0,6.28),color=R.pick([0,0,2]);
    for(let j=0;j<13;j++){
      const a=phase+R.r(-1.2,1.2),length=R.r(.62,2.36);
      const r=R.r(1.32,2.08);
      for(let i=0;i<11;i++){
        const t=i*.1,q=a+t*.056,d=s*(r+.095*Math.sin(i*2.4));
        put(x+Math.cos(q)*d,y+(4.15*sy-length*t)*s,z+Math.sin(q)*d,
          s*(.19-.109*t),color,t+.01,1.23+t*.63);
      }
    }
  }
  const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{time:shared.time,sun:shared.sunCol,wind:shared.wind,light:shared.sunDir},
    vertexShader:/* glsl */`
      attribute vec4 bud,param; uniform float time,wind;uniform vec3 light;
      varying vec3 tint; varying vec2 st;
      void main(){
        vec3 p=position;
        float a=param.w,r=param.z;

        p.yz=mat2(cos(r),sin(r),-sin(r),cos(r))*p.yz;
        p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
        if(uv.x<0.) {
          p=position;
          if(param.y>0.) p.y=-p.y;
        }
        if(param.y==0.) p.x+=wind*.096*sin(1.82*time+bud.x+bud.z*.41)*clamp(position.y+1.,0.,1.);
        float facing=dot(normalize(p+vec3(.0,1.36,.0)),light);
        p=bud.xyz+bud.w*p;
        p.x+=param.y*.17*sin(time*1.41+bud.x*.44+bud.z*.41);
        p.z+=param.y*.11*cos(time*.94+bud.x*.4);
        tint=param.x<.5?vec3(1.04,.19,.42):param.x<1.5?vec3(.067,.82,1.34):
             param.x<2.5?vec3(.52,.23,1.1):vec3(1.21,.51,.082);
        tint*=(.78+.19*sin(a*3.)+.22*param.y)*(.82+.36*facing);
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 tint; varying vec2 st;uniform vec3 sun;
      void main(){
        vec3 c=mix(tint,vec3(1.27,1.04,.89),.41*st.x*st.x);
        c*=.62+.18*st.y+.19*sun;
        float veins=sin(st.y*17./max(.32,st.x+.21));
        c*=.86+.11*veins+.15*smoothstep(.53,.99,abs(st.y));
        c+=vec3(.27,.17,.13)*(1.-smoothstep(.01,.07,abs(st.y)))*st.x;
        c+=vec3(1.43,.74,.1)*(1.-smoothstep(.16,.31,st.x));
        gl_FragColor=vec4(st.x<0.?vec3(.04,.164,.072):c,1.);
      }`
  });
  // Subdivide instances geographically for CPU frustum culling. Do not
  // submit the entire forest to draw the closest bank.
  const chunks=new Map(),group=new T.Group();
  for(let i=0;i<data.length;i+=4){
    const key=Math.floor(data[i]/27)+','+Math.floor(data[i+2]/27);
    if(!chunks.has(key))chunks.set(key,{a:[],b:[],bounds:new T.Box3()});
    const bucket=chunks.get(key);
    bucket.a.push(...data.slice(i,i+4));bucket.b.push(...state.slice(i,i+4));
    bucket.bounds.expandByPoint(new T.Vector3(data[i],data[i+1],data[i+2]));
  }
  for(const {a,b,bounds} of chunks.values()){
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute('position',g.attributes.position);geo.setAttribute('uv',g.attributes.uv);
    geo.setIndex(g.index);
    geo.setAttribute('bud',new T.InstancedBufferAttribute(new Float32Array(a),4));
    geo.setAttribute('param',new T.InstancedBufferAttribute(new Float32Array(b),4));
    geo.instanceCount=a.length/4;
    geo.userData.cellBounds=bounds.clone();
    geo.boundingSphere=bounds.expandByScalar(.7).getBoundingSphere(new T.Sphere());
    const mesh=new T.Mesh(geo,m);
    group.add(mesh);
  }
  return group;
}
