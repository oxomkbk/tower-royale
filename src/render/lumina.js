/** Lantern procession for the valley. The installation is static in world
 * space. Fish tails, candle flames and small butterflies move on the GPU.
 * Each cell shares one opaque mesh and one additive mesh. */
import * as T from 'three';
import { shared, groundY, WATER_Y } from './terrain.js';
import { CAMPS, TOWERS, FOUNTAINS, riverOffset, riverDist, laneDist,
  pitDist, bushAt, walkSdf, baseDist } from '../sim/map.js';
import { Rand } from './noise.js';

const PI=Math.PI, TAU=2*PI, gold=[2.13,.816,.092], fire=[4.37,1.759,.33];
const ruby=[2.72,.093,.039], peach=[2.6,.37,.041], jade=[.034,1.50,1.68];
const tint=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);

function material(halo,noise){
  return new T.ShaderMaterial({
    defines:halo?{AURA:1}:{}, uniforms:{time:shared.time,light:shared.lampPower,grain:{value:noise},focus:{value:shared.occ.value[0]}},
    transparent:halo,depthWrite:!halo,side:T.DoubleSide,
    blending:halo?T.AdditiveBlending:T.NormalBlending,
    vertexShader:/* glsl */`
      uniform float time;
      uniform vec4 focus;
      attribute vec2 shoal;
      attribute vec3 pigment;
      attribute vec4 motion;
      varying vec3 col;
      varying vec2 st;
      varying float kind, phase;
      void main(){
        vec3 p=position;
        col=pigment; st=uv; kind=motion.x;
        phase=motion.y;
        float t=phase+time;
        // A passing carp should not fill the over-the-shoulder camera.
        // Move the entire lantern (including its light) from one anchor.
        // Distance to the player keeps the lift stable while turning.
        if(kind!=0.&&kind<3.5&&focus.w>0.){
          float closeUp=1.-smoothstep(9.,14.,length(focus.xyz-cameraPosition));
          p.y+=3.15*closeUp*(1.-smoothstep(6.6,13.5,distance(shoal,focus.xz)));
        }
        float fade=1.-smoothstep(35.,62.,length(p-cameraPosition));
        #ifdef AURA
          vec4 q=modelViewMatrix*vec4(p,1.);
          q.xy+=st*motion.z;
          q.z+=.08;
          col*=fade*(.903+.097*cos(t*3.43));
          gl_Position=projectionMatrix*q;
        #else
          // 1 scales, 2 fins and ribbon, 3 jewellery, 4 petal, 5 flame, 6 butterfly.
          if(kind<3.5){
            float wave=sin(2.05*time+phase-motion.z*4.35);
            p.y+=motion.w*(.14*sin(t*1.37)+.15*motion.z*wave);
            p.xz+=motion.w*motion.z*motion.z*.19*vec2(wave,cos(t*1.49));
          }else if(kind<5.5){
            p.y+=.028*sin(1.8*time+phase);
            if(kind>4.5) {
              p.y+=motion.w*.053*sin(t*6.43);
              p.x+=motion.w*.03*sin(3.1*t);
            }
          }else{
            p+=vec3(.42*sin(t*1.473),.411*cos(t*1.57),.48*sin(t*.858));
            p.y+=motion.w*sin(time*15.5+phase);
          }
          col*=mix(.49,1.,fade);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        #endif
      }`,
    fragmentShader:/* glsl */`
      uniform float time,light;
      uniform sampler2D grain;
      varying vec3 col;
      varying vec2 st;
      varying float kind,phase;
      void main(){
        #ifdef AURA
          float r=dot(st,st);
          float vig=max(0.,1.-r);
          vec3 c=col*vig*vig*(.068+.233*exp(-13.*r));
        #else
          vec3 c=col;
          if(kind<1.5){
            // Scalloped scales, gilt mouth, silk ribs and painted eyes.
            float s=st.x, a=st.y*6.283185;
            float v=fract(st.y*12.)-.5;
            float band=abs(fract(s*9.+.23*v*v*4.)-.5);
            float edge=1.-smoothstep(.036,.096+min(fwidth(band),.2),band);
            c=mix(c,vec3(2.9,1.4,.31),edge*.71*(1.-smoothstep(.57,.7,s)));
            c*=.919+.163*sin(a*14.)+.134*sin(28.*s-time*1.62+phase);
            c*=.83+.31*texture2D(grain,st*1.72).r;
            float eye=length(vec2((s-.803)*2.48,cos(a)*.56));
            if(eye<.172)c=vec3(4.7,2.61,.59);
            if(eye<.123)c=vec3(.021,.012,.024);
            if(eye<.045)c=vec3(2.1,.99,.48);
            if(s>.961||abs(s-.652)<.017)c=vec3(3.39,1.47,.072);
            if(abs(s-.69)<.014)c=vec3(.592,.094,.01);
            if(eye<.162)c*=.86;
            c*=.66;
          }else if(kind<2.5){
            float strand=sin(st.y*19.+st.x*7.);
            c*=.61+.112*strand;
            if(abs(st.y)>.8)c=vec3(2.59,1.045,.196);
          }else if(kind>3.5){
            c*=.916+.119*sin(3.46*time+phase);
            if(kind<4.5){
              float vein=pow(abs(st.y),4.);
              c*=.34+.288*vein;
              c+=vec3(.48,.126,.028)*pow(st.x,7.);
            }
          }
        #endif
        gl_FragColor=vec4(c*clamp(.52+.44*light,.59,1.26),1.);
      }`
  });
}

function geometry(){
  const pos=[],color=[],uv=[],motion=[],shoal=[],idx=[];
  function vertex(x,y,z,c,u,v,k,seed,flex=0,size=0,anchorX=0,anchorZ=0){
    shoal.push(anchorX,anchorZ);
    color.push(...c);uv.push(u,v);motion.push(k,seed,flex,size);
    return pos.push(x,y,z)/3-1;
  }
  function quad(a,b,c,d){idx.push(a,b,c,c,b,d);}
  function mesh(mat,halo){
    if(!idx.length)return;
    const g=new T.BufferGeometry();
    for(const [name,v,size] of [['position',pos,3],['pigment',color,3],['uv',uv,2],['motion',motion,4],['shoal',shoal,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(v,size));
    g.setIndex(idx);
    g.computeBoundingBox();g.boundingBox.expandByScalar(halo?3.4:1.35);
    g.boundingBox.max.y+=3.15;
    g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
    const m=new T.Mesh(g,mat);m.renderOrder=halo?7:0;
    return m;
  }
  return {vertex,idx,quad,mesh};
}

export function lumina(noise){
  const group=new T.Group(), cells=new Map(), rng=new Rand(3174);
  group.name='lumina';
  const solid=material(false,noise), halo=material(true,noise);
  function cell(x,z){
    const k=Math.floor((x+12)/24)+','+Math.floor((z+12)/24);
    if(!cells.has(k))cells.set(k,[geometry(),geometry()]);
    return cells.get(k);
  }
  function aura(x,y,z,c,size,seed,carpLight=false){
    const h=cell(x,z)[1];
    const emit=(u,v)=>h.vertex(x,y,z,c,u,v,carpLight?-1:0,seed,size,0,x,z);
    h.quad(emit(-1,-1),emit(1,-1),emit(-1,1),emit(1,1));
  }
  function carp(x,y,z,yaw,size,silk){
    const a=Math.cos(yaw),b=Math.sin(yaw),seed=rng.n()*TAU;
    const g=cell(x,z)[0];
    const point=(u,v,w,c,s,t,k=1)=>g.vertex(x+size*(a*u-b*w),y+v*size,z+size*(a*w+b*u),
      c,s,t,k,seed,Math.max(0,-u*.632),size,x,z);
    const rings=16, sides=16;
    for(let i=0;i<=rings;i++){
      const t=i/rings,u=1.98*t-.953;
      const width=.52*Math.pow(Math.sin(t*PI),.612)*(.753+.43*t);
      for(let j=0;j<=sides;j++){
        const q=j/sides,angle=q*TAU;
        const body=tint(silk,fire,.045+.412*Math.pow((1-Math.cos(angle))*.5,3));
        const v=point(u,width*Math.cos(angle)+.08*Math.sin(t*PI),width*Math.sin(angle),body,t,q);
        if(i&&j)g.quad(v-sides-2,v-sides-1,v-1,v);
      }
    }
    // Twin swallow tails and folded side fins. The narrow inner strands
    // extend past the broad lobes and trail behind the fish in the breeze.
    for(const d of [-1,1])for(let k=0;k<3;k++){
      for(let i=0;i<=9;i++){
        const t=i/9,q=Math.sin(t*PI);
        const len=k===0?1.05:k===1?1.88:.754;
        const width=k===1?.048*(1-t*.72):.195*q+.033*(1-t);
        for(const e of [-1,0,1]){
          const u=(k===2?.37:-.727)-t*len;
          const w=d*(k===2?.341+.532*t:k===1?.14+t*.57:.092+t*.39)+width*e;
          const h=(k===2?-.09+.13*q:.051+.31*t+.174*d*q)+.403*e*width;
          const v=point(u,h,w,tint(k===1?gold:silk,gold,t*.81),t,e,2);
          if(i&&e>-1)g.quad(v-4,v-3,v-1,v);
        }
      }
    }
    // Pleated dorsal crest and a knotted pendant distinguish the flying
    // lanterns from the small live fish in the water.
    for(let i=0;i<=10;i++){
      const t=i/10,u=-.58+.813*t, rise=Math.sin(t*PI)**.55;
      const lower=.461+.15*t;
      const v=point(u,lower,.018,silk,t,-1,2);
      point(u-.216*rise,lower+.298*rise,.048,tint(silk,gold,.59),t,1,2);
      if(i)g.quad(v-2,v-1,v,v+1);
    }
    for(const [offset,radius,dye] of [[.328,.041,gold],[.5,.036,gold],
      [.537,.091,fire],[.632,.039,gold],[.664,.05,ruby],[.994,.089,ruby],[1.027,.092,gold]]){
      for(let i=0;i<=6;i++){
        const a=TAU*i/6;
        const v=point(.319+radius*Math.sin(a),-offset,radius*Math.cos(a),dye,0,0,3);
        if(i&&offset>.33)g.quad(v-8,v-7,v-1,v);
      }
    }
    for(let i=0;i<6;i++) {
      const s=i/6,u=-1.58-s*2.1;
      const c=point(u,.124+s*.32,.06,gold,0,0,3),w=.071*(1-s*.65);
      for(const [a,b] of [[-1,0],[0,1],[1,0],[0,-1]])point(u+a*w,.124+s*.32+b*w,.06+b*w,fire,0,0,3);
      g.quad(c+1,c+2,c+4,c+3);
    }
    aura(x,y,z,silk,2.846*size,seed,true);
  }

  function lotus(x,z,r,rose){
    const y=WATER_Y+.052,seed=rng.n()*TAU;
    const g=cell(x,z)[0];
    for(let tier=0;tier<2;tier++)for(let j=0;j<8;j++){
      const a=seed+(j+tier*.5)*TAU/8,c=Math.cos(a),s=Math.sin(a);
      for(let i=0;i<=4;i++){
        const t=i/4, bend=t*t;
        const u=.04+t*(tier?.621:.922)-bend*(tier?.216:.102);
        const w=.26*Math.sin(t*PI)**.61+.031*(1-t);
        const h=.027+t*.111+bend*(tier?.51:.22);
        for(const k of [-1,0,1]){
          const pigment=tint(rose,fire,Math.min(1,(1-t)**3+.081*tier+(k===0?.062:0)));
          const v=g.vertex(x+(u*c-k*w*s)*r,y+(h-.08*Math.abs(k)*w)*r,z+(u*s+k*w*c)*r,
            pigment,t,k,4,seed);
          if(k>-1&&i)g.quad(v-4,v-3,v-1,v);
        }
      }
    }
    for(const [dy,d] of [[0,.12],[.4,.221],[.673,.103],[.928,0]]){
      for(let j=0;j<=7;j++){
        const a=j*TAU/7;
        const v=g.vertex(x+Math.sin(a)*r*d,y+dy*r,z+Math.cos(a)*r*d,fire,0,0,5,seed,0,dy);
        if(dy&&j)g.quad(v-9,v-8,v-1,v);
      }
    }
    aura(x,y+.367*r,z,tint(rose,gold,.391),2.37*r,seed);
  }
  function moths(x,y,z,count){
    for(let i=0;i<count;i++){
      const seed=rng.r(0,TAU),a=seed*1.78,c=Math.cos(a),s=Math.sin(a);
      const u=x+rng.r(-1.64,1.64),v=y+rng.r(-.242,1.022),w=z+rng.r(-1.28,1.28);
      const g=cell(u,w)[0],scale=rng.r(.105,.246);
      for(const sign of [-1,1]){
        const wing=(p,q,col)=>g.vertex(u+scale*(p*c-sign*q*s),v+scale*q*.42,w+scale*(p*s+sign*q*c),
          col,0,0,6,seed,0,scale*q*.72);
        const k=wing(-.38,0,gold);
        wing(.01,.76,fire);wing(.82,.94,fire);wing(.31,.26,gold);
        wing(-.31,.72,gold);wing(-.71,.65,peach);
        g.idx.push(k,k+1,k+2,k,k+2,k+3,k,k+5,k+4,k,k+4,k+1);
      }
      aura(u,v,w,[.72,.319,.037],.964,seed);
    }
  }

  // Preserve the creek's crossing, neutral camps and the stealth patches.
  // Offset successive coves so players can still read the river in silhouette.
  for(const sign of [-1,1]){
    for(let t=-89+(sign===1?0:3);t<90;t+=rng.r(5.61,10.4)){
      const rose=rng.n()<.63?[1.937,.034,.419]:[.063,.921,1.288];
      for(let i=0;i<4;i++){
        const v=t+i*1.61, u=riverOffset(v)+sign*rng.r(2.487,4.98);
        const x=(v+u)*Math.SQRT1_2,z=(v-u)*Math.SQRT1_2;
        if(bushAt(x,z)||laneDist(x,z)<1.04||pitDist(x,z)<1.16||groundY(x,z)>WATER_Y-.045)continue;
        lotus(x,z,i===1?.973:rng.r(.428,.743),rose);
        if(i===1)moths(x,.5,z,3);
      }
    }
  }

  for(const [i,f] of FOUNTAINS.entries()){
    const side=i?-1:1;
    // The procession curves round the rear escarpment of the fountain.
    // Its centre, the three exits and the camera approach remain open.
    for(const [dx,dz,root,size] of [[-5.89,-4.66,3.806,1.428],[-7.14,-2.3,4.71,.903],
      [-5.19,-8.9,2.67,.819],[10.61,6.41,3.16,1.062],[13.23,6.23,3.51,.736]]){
      const x=f.x+dx*side,z=f.z+dz*side;
      const y=Math.max(root+1.26,groundY(x,z)+1.742);
      carp(x,y,z,(dx<0?-.99:-.183)+(i?PI:0),size,i?(size>1?ruby:peach):(size>1?jade:peach));
      moths(x,y-.86,z,5);
    }
  }
  function margin(x,z,r,pattern,angle){
    let best=Infinity,point;
    for(let i=0;i<24;i++){
      const a=angle+i*TAU/24,u=x+Math.cos(a)*r,v=z+Math.sin(a)*r;
      if(walkSdf(u,v)<.43||laneDist(u,v)<.12||baseDist(u,v)<-.5||
         bushAt(u,v)||riverDist(u,v)<6.96||Math.max(Math.abs(u),Math.abs(v))>69)continue;
      const h=groundY(u,v);
      const score=Math.abs(h-2.625)+Math.sin(a)*1.42;
      if(score<best){best=score;point=[u,h,v,a];}
    }
    if(!point)return;
    const [u,h,v,a]=point;
    const yaw=a+PI*.5;
    carp(u,h+2.24,v,yaw,1.102,pattern);
    carp(u-Math.cos(yaw)*2.45,h+1.34,v-Math.sin(yaw)*2.45,yaw-.212,.651,peach);
    moths(u,h+.924,v,7);
  }
  for(const c of CAMPS)if(!c.epic)margin(c.x,c.z,c.r+1.15,c.type==='azure'?jade:ruby,.124);
  for(const t of TOWERS)if(t.tier<4)margin(t.x,t.z,7.383,t.team?ruby:jade,1.24);
  // The scene is also rendered by a separate free-flight camera. Measure
  // range from the camera in each pass, independently of the player's hero.
  for(const pair of cells.values()){
    const pairGroup=new T.Group(), lod=new T.LOD();
    const center=new T.Box3();
    pair.forEach((g,i)=>{
      const m=g.mesh(i?halo:solid,!!i);
      if(m){pairGroup.add(m);center.union(m.geometry.boundingBox);}
    });
    if(!pairGroup.children.length)continue;
    center.getCenter(lod.position);
    pairGroup.position.copy(lod.position).negate();
    lod.addLevel(pairGroup,0);
    lod.addLevel(new T.Group(),65,.08);
    group.add(lod);
  }
  return group;
}

