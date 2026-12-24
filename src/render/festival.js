/** Silk lanterns and baked indirect light for the playable valley.
 * A single lookup per shaded pixel, independent of the number of lanterns.
 * Store the volume x,z,y for good locality looking down at the ground. */
import * as T from 'three';
import { BASES, FOUNTAINS, TOWERS, CAMPS, LANE_KEYS, LANE_LEN, LANE_HW, lanePoint, riverDist, pathDist, walkSdf } from '../sim/map.js';
import { SPOTS } from './landmarks.js';
import { groundY, shared } from './terrain.js';
import { Rand } from './noise.js';
import { tube, place, lathe } from './archkit.js';

const N=320,H=14;
const amber=[1,.275,.038],cyan=[.025,.52,1],ruby=[1,.079,.012],mint=[.02,.82,.56];
class Irradiance {
  constructor(){this.data=new Uint8Array(N*N*H*4)}
  lamp(x,y,z,r,col,power=1){
    const cx=N*.5+x*2-.5,cz=N*.5+z*2-.5,cy=y+1.5;
    const first=(c,h=2)=>Math.max(0,Math.floor(c-r*h));
    const last=(c,h=2)=>Math.min(h===2?N:H,Math.ceil(c+r*h));
    for(let k=first(cy,1);k<last(cy,1);k++){
      const dy=(k-cy)**2;
      for(let j=first(cz);j<last(cz);j++){
        const yz=dy+.25*(j-cz)**2;
        if(yz>=r*r)continue;
        for(let i=first(cx);i<last(cx);i++){
          const t=(yz+.25*(i-cx)**2)/(r*r);
          if(t>=1)continue;
          const f=235*power*(1-t)**2/(1+4.8*t);
          const l=((k*N+j)*N+i)*4;
          for(let c=0;c<3;c++)this.data[l+c]=Math.min(255,this.data[l+c]+col[c]*f+.5);
          this.data[l+3]=Math.min(255,this.data[l+3]+f*.35+.5);
        }
      }
    }
  }
  bake(){
    const t=new T.Data3DTexture(this.data,N,N,H);
    t.minFilter=t.magFilter=T.LinearFilter;
    t.needsUpdate=true;
    return t;
  }
}

function silks(data){
  const group=new T.Group();
  // Tassel, chased collars, silk ribs and the suspension cord share one lathe.
  const shape=[[0,-1.16],[.086,-1.15],[.046,-.81],[.096,-.76],[.045,-.67],[.048,-.57],
    [.195,-.57],[.195,-.486],[.146,-.473],[.28,-.419],[.38,-.34],[.459,-.217],[.49,0],
    [.459,.217],[.38,.34],[.28,.419],[.146,.473],[.195,.486],[.195,.57],[.027,.57],[.021,1.025],[0,1.025]];
  const anchor=new T.InstancedBufferAttribute(new Float32Array(data),4);
  const seed=new T.InstancedBufferAttribute(Float32Array.from({length:data.length/4},(_,i)=>i*2.14),1);
  for(const halo of [false,true]){
    const base=halo?new T.PlaneGeometry():lathe(shape,16);
    const g=new T.InstancedBufferGeometry();
    g.index=base.index;
    g.setAttribute('position',base.attributes.position);
    g.setAttribute('uv',base.attributes.uv);
    g.setAttribute('mount',anchor);g.setAttribute('seed',seed);
    g.instanceCount=anchor.count;
    const m=new T.ShaderMaterial({
      defines:halo?{HALO:1}:{},uniforms:{time:shared.time},
      transparent:halo,depthWrite:!halo,blending:halo?T.AdditiveBlending:T.NormalBlending,
      vertexShader:/* glsl */`
        uniform float time;
        attribute vec4 mount;
        attribute float seed;
        varying vec2 st;
        varying float colorKey,fire;
        void main(){
          colorKey=step(.58,fract(seed*.671));
          float a=time*1.43+mount.x*.27+mount.z*.14;
          fire=1.+.08*sin(a*2.1+seed)+.065*cos(time*6.4+seed);
          vec2 wind=vec2(.123*sin(a)+.046*cos(a*1.5+seed),.044*sin(a*1.8));
          vec3 p=mount.xyz;
          // Let the shoulder camera pass underneath the strand. Retract
          // both the silk and its halo towards the same suspension point.
          float visibility=smoothstep(1.74,3.64,length(p-cameraPosition));
          float size=mount.w*visibility;
          p.y+=mount.w-size;
          #ifdef HALO
            p.xz+=wind*size;
            vec4 q=modelViewMatrix*vec4(p,1.);
            q.xy+=position.xy*size*6.5;
            q.z+=.074;
            st=uv-.5;
            gl_Position=projectionMatrix*q;
          #else
            vec3 local=position;
            st=vec2(uv.x,position.y);
            local.xz+=wind*(1.-local.y);
            local.x+=.115*sin(a*2.+seed)*max(0.,-local.y-.65);
            gl_Position=projectionMatrix*modelViewMatrix*vec4(p+local*size,1.);
          #endif
        }`,
      fragmentShader:/* glsl */`
        varying vec2 st;
        varying float colorKey,fire;
        void main(){
          #ifdef HALO
            float r=dot(st,st);
            gl_FragColor=vec4(mix(vec3(1.,.17,.019),vec3(1.,.45,.066),colorKey)*fire*(.16*exp(-24.*r)+.63*exp(-126.*r)),1.);
          #else
            float h=abs(st.y);
            float rib=smoothstep(.0,.26,abs(sin(st.x*50.2655)));
            float leaf=abs(fract(st.x*8.)-.5);
            float seal=abs(h+leaf*.52-.17);
            float edge=1.-smoothstep(.0,.029,seal);
            float core=max(0.,1.-h*2.05);
            vec3 hot=mix(vec3(3.8,.39,.045),vec3(3.9,1.62,.27),colorKey);
            vec3 c=mix(vec3(.62,.012,.005),hot,sqrt(core))*(.59+.41*rib)*fire;
            c=mix(c,vec3(1.5,.61,.071),edge*.86);
            if(h>.468)c=vec3(.50,.213,.037)*(.55+.35*rib+2.2*step(.93,sin(h*167.)));
            if(st.y<-.8)c=vec3(.83,.069,.018)*(.33+rib);
            if(st.y>.576)c=vec3(.107,.034,.012);
            gl_FragColor=vec4(c,1.);
          #endif
        }`
    });
    const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=halo?5:0;
    group.add(mesh);
  }
  return group;
}

export function festival(B,trees,markers){
  const lights=new Irradiance(),lamps=[],rng=new Rand(205);
  const hang=(x,y,z,size)=>{
    lamps.push(x,y-size,z,size);
    lights.lamp(x,y-size,z,2.8+size*2.4,amber,1.24*size);
  };
  const strand=(a,b,count,sag,scale=1)=>{
    const p=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),a[2]+(b[2]-a[2])*t];
    B.add('bronze',tube([0,.25,.5,.75,1].map(p),.025,12,4));
    for(let i=0;i<count;i++)hang(...p((i+.5)/count),scale*(i%2===0?.58:.41));
  };
  const stand=lathe([[0,-.4],[.32,-.4],[.28,.1],[.21,.2],[.15,.55],[.109,.6],[.073,3.7],[.14,3.74],[.077,3.82],[0,4]],10);
  const band=lathe([[.14,0],[.155,.05],[.16,.116],[.11,.154],[0,.154]],10);
  // Short paired standards keep the sightline across the lane clear.
  function post(x,z){
    const y=groundY(x,z);
    B.add('lacquer',stand,place(x,y,z));
    for(const h of [.55,3.32,3.68])B.add('gold',band,place(x,y+h,z));
    return [x,y+3.7,z];
  }
  for(const lane of LANE_KEYS){
    for(let s=31;s<LANE_LEN[lane].total-27;s+=16){
      for(const sign of [-1,1]){
        const edge=t=>{
          const p=lanePoint(lane,t),q=lanePoint(lane,t+.17);
          const f=sign*(LANE_HW[lane]+.61)/Math.max(.01,Math.hypot(p.x-q.x,p.z-q.z));
          return [p.x+(p.z-q.z)*f,p.z+(q.x-p.x)*f];
        };
        const a=edge(s-3.7),b=edge(s+3.7);
        if([a,b,edge(s)].some(([x,z])=>riverDist(x,z)<7.6||pathDist(x,z)<.35||walkSdf(x,z)<-.1))continue;
        strand(post(...a),post(...b),5,.61);
      }
    }
  }
  for(const [i,b] of BASES.entries()){
    const f=FOUNTAINS[i],tint=i?ruby:cyan;
    lights.lamp(f.x,groundY(f.x,f.z)+.5,f.z,8,tint,.56);
    for(let k=0;k<8;k++){
      const t=k*Math.PI/4+.39,x=f.x+6.6*Math.cos(t),z=f.z+6.6*Math.sin(t);
      lights.lamp(x,groundY(x,z)+1,z,4,tint,.96);
    }
    // The inner court is open on all three exits.
    const at=a=>[b.x+18.24*Math.cos(a),b.z+18.24*Math.sin(a)];
    for(let k=0;k<18;k++){
      const a=k*Math.PI/9,p=at(a),q=at(a+.274);
      if([p,q,at(a+.14)].some(([x,z])=>walkSdf(x,z)<.25||Math.max(Math.abs(x),Math.abs(z))>70||Math.hypot(x-f.x,z-f.z)<9))continue;
      strand(post(...p),post(...q),3,.44,1.18);
    }
  }
  for(const [x,z,type] of SPOTS){
    const y=groundY(x,z);
    if(type==='pavilion'){
      for(let i=0;i<6;i++){
        const at=t=>[x+2.37*Math.cos(t),y+3.97,z+2.37*Math.sin(t)];
        strand(at(i*Math.PI/3),at((i+1)*Math.PI/3),2,.28,.9);
      }
      lights.lamp(x,y+2,z,7,amber,1.05);
    }else if(type==='spirit'||type==='shrine'||type==='stupa'){
      lights.lamp(x,y+1.5,z,6.4,type==='spirit'?[1,.075,.28]:amber,1.12);
    }else{
      lights.lamp(x,y+.84,z,5.4,mint,.72);
    }
  }
  for(const {x,y,z,s,sy} of trees){
    if(s<.57||Math.abs(x)>78||Math.abs(z)>78||rng.n()>.68)continue;
    const a=rng.r(0,6.28);
    for(let j=0;j<3;j++){
      const t=a+j*1.68;
      hang(x+Math.cos(t)*1.26*s,y+(3.61-j*.32)*s*sy,z+Math.sin(t)*1.26*s,rng.r(.4,.68)*s);
    }
  }
  for(const {x,z,team,tier} of TOWERS){
    const b=tier===4;
    lights.lamp(x,groundY(x,z)+(b?3.4:1.64),z,b?11:6,team?ruby:cyan,b?1.12:.78);
  }
  for(const {x,z,type} of CAMPS)lights.lamp(x,groundY(x,z)+.7,z,6.8,type==='azure'?cyan:type==='ember'?amber:mint,.39);
  for(const [x,z] of markers)lights.lamp(x,groundY(x,z)+1.46,z,5.6,amber,1.08);
  return {volume:lights.bake(),group:silks(lamps)};
}
