/** Brocade carp in the deep pools. One mesh, including the two-lobed
 * tails, pectoral fins and the thin wakes just under the water surface. */
import * as T from 'three';
import { riverOffset, pitDist } from '../sim/map.js';
import { shared, groundY, WATER_Y } from './terrain.js';
import { Rand } from './noise.js';

export function shoals(){
  const pos=[],index=[],uv=[],centres=[],motion=[],R=new Rand(412);
  function add(x,y,z,u,v){pos.push(x,y,z);uv.push(u,v)}
  function strip(start,n,m){
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=start+i*(m+1)+j;
      index.push(a,a+m+1,a+1,a+1,a+m+1,a+m+2);
    }
  }
  const sections=[[.57,.003],[.51,.077],[.42,.125],[.31,.145],[.12,.151],[-.1,.133],[-.31,.071],[-.46,.03]];
  for(const [z,r] of sections){
    for(let i=0;i<=12;i++){
      const a=i*Math.PI/6;
      add(r*Math.sin(a),r*.71*Math.cos(a),z,i/12,0);
    }
  }
  strip(0,sections.length-1,12);
  for(const s of [-1,1]){
    for(const tail of [true,false]){
      const at=pos.length/3;
      for(let j=0;j<=7;j++){
        const a=j/7;
        for(let v=0;v<=1;v++){
          const x=tail?.014+a*(.048+v*.26):.09+a*(.14+v*.11);
          const z=tail?-.4-a*(.28+v*.21):.282-a*.362+v*(.084-.21*a);
          add(x*s,.055*a*(1-a)+.026*v,z,a,1);
        }
      }
      strip(at,7,1);
    }
    const at=pos.length/3;
    for(let j=0;j<=12;j++){
      const t=j/12;
      for(const d of [-1,1])add(s*(.105+.33*t+.015*d),.13,.48-1.14*t,t,2);
    }
    strip(at,12,1);
  }
  // Check the sweep of each elliptical route against the actual bed.
  for(let t=-85;t<89;t+=R.r(5,8.2)){
    const off=riverOffset(t)+R.r(-1.46,1.46);
    const x=(t+off)*Math.SQRT1_2,z=(t-off)*Math.SQRT1_2;
    if(pitDist(x,z)<2)continue;
    const safe=[-1,0,1].every(i=>[-1,0,1].every(j=>groundY(x+i*2,z+j*2)<WATER_Y-.27));
    if(!safe)continue;
    const speed=R.r(.29,.51)*Math.sign(R.n()-.5),base=R.r(0,6);
    for(let j=0;j<4;j++){
      centres.push(x,WATER_Y-.132,z,R.r(.67,1.23));
      motion.push(speed,base+.79*j,1.46+j*.337,j);
    }
  }
  const g=new T.InstancedBufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('pool',new T.InstancedBufferAttribute(new Float32Array(centres),4));
  g.setAttribute('route',new T.InstancedBufferAttribute(new Float32Array(motion),4));
  g.setIndex(index);g.instanceCount=motion.length/4;
  const m=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{time:shared.time},vertexShader:/* glsl */`
      uniform float time;
      attribute vec4 pool,route;
      varying vec2 st;
      varying vec3 local;
      varying float variant;
      void main(){
        float a=route.y+time*route.x;
        vec2 dir=sign(route.x)*normalize(vec2(-sin(a),.48*cos(a)));
        vec2 p=route.z*vec2(cos(a),.48*sin(a));
        vec3 body=position;
        body.x+=sin(time*5.3+body.z*5.+route.y)*pow(max(.0,.46-body.z),1.7)*.099;
        p+=pool.w*(body.z*dir+body.x*vec2(-dir.y,dir.x));
        p=vec2(p.x+p.y,p.x-p.y)*.7071;
        vec3 w=pool.xyz+vec3(p.x,body.y*pool.w,p.y);
        st=uv;local=position;variant=route.w;
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 st;
      varying vec3 local;
      varying float variant;
      void main(){
        vec3 color=variant<.5?vec3(.1,1.7,1.84):vec3(2.85,.67,.037);
        if(st.y>1.5){ gl_FragColor=vec4(.38,.97,1.,.55*sin(st.x*3.14159));return; }
        if(st.y>.5){ gl_FragColor=vec4(color*.87,.86-.55*st.x);return; }
        float fleck=sin(local.z*21.+variant*2.3+sin(local.x*17.))+sin(local.x*12.-variant);
        color=mix(color,vec3(1.53,1.45,.99),smoothstep(.22,.62,fleck));
        float eye=length(vec2(abs(local.x)-.097,local.z-.427));
        color*=.76+local.y*3.7+.06*sin(local.z*157.+sin(local.x*75.));
        gl_FragColor=vec4(mix(vec3(.018),color,smoothstep(.019,.03,eye)),.97);
      }`
  });
  m.forceSinglePass=true;
  const model=new T.Mesh(g,m);
  model.frustumCulled=false;model.renderOrder=0;
  return model;
}
