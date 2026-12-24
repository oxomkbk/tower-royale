/** Contact shapes use normal alpha. Thin inlaid edges may bloom, but
 * overlapping steel never adds up to an opaque white screen. Each event
 * is a single pooled draw and all fragments are animated on the GPU. */
import * as T from 'three';

const {sin,cos,PI:pi}=Math,tau=2*pi,sides=[-1,1];
const paints={
  jianchen:[0x0872ba,0x78ffea],lingxiao:[0xb52d06,0xffc441],
  yueying:[0x541acb,0xff7cd8],zhuguang:[0xca140f,0xff9e23],
  zhenyue:[0x64200c,0xffab29],leisun:[0x372ccd,0x4effff],
  parry:[0x076998,0xffd578],perfect:[0x0961b8,0x61ffe4]
};
const cache=new Map();
const polar=(a,r,w,h)=>[r*cos(a)-w*sin(a),r*sin(a)+w*cos(a),h];

// Each ruled surface can fold against an independently delayed neighbour.
// xyz, colour stop, value and opacity live in the same local frame.
function shape(kind){
  if(cache.has(kind))return cache.get(kind);
  const p=[],foil=[],flight=[],ix=[];
  function strip(n,a,lag,speed,emit){
    for(let i=0;i<=n;i++){
      const id=p.length/3;
      for(const side of sides){
        const [x,y,z,hue,k,opacity]=emit(i/n,side,i);
        p.push(x,y,z);foil.push(hue,k,opacity);
        flight.push(cos(a)*speed,sin(a)*speed,lag);
      }
      if(i)ix.push(id-2,id-1,id,id,id-1,id+1);
    }
  }
  designs[kind](strip);
  const g=new T.BufferGeometry();
  for(const [name,arr] of Object.entries({position:p,foil,flight}))
    g.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  g.setIndex(ix);cache.set(kind,g);
  return g;
}

// Sharp double-edged shards and separated guards, pointing outwards.
function crystals(strip){
  for(let i=0;i<8;i++){
    const a=i*pi/4,r=i%2?1.15:1.64;
    for(const sign of sides){
      strip(5,a,.023*(i%3),.31,(t,k,j)=>{
        const w=k<0?0:[0,.07,.122,.063,.034,0][j];
        return [...polar(a,.35+t*r,sign*w,.22*t+(k<0?.095:0)),
          .16+.75*t,k<0?1.95:sign<0?.13:.61,.91];
      });
      strip(3,a,.061,.37,(t,k)=>[
        ...polar(a,.43+.21*t+.025*k,sign*t*.26,.13),.92,1.94,.92]);
    }
  }
}
// A full thrust leaves a pair of gilded, interlocking dragon flanks.
function scales(strip){
  for(const sign of sides)for(let j=0;j<6;j++){
    const a=sign*1.28+j*.16,b=(j+.3)*.21;
    for(let layer=0;layer<2;layer++)strip(14,a,.019*j,.23+.04*j,(t,k)=>{
      const s=sin(t*pi),width=(layer?.023:.127)*k*s;
      const x=sign*(.54+.26*j+.21*s+width);
      const y=.41+.07*j-t*(.74+b*.55)+.48*s;
      return [x,y,.23*s-.14*j+.04*layer,layer?.96:.42*t,
        layer?2.07:k<0?.96:.28,.91];
    });
    strip(5,sign>0?0:pi,.019*j,.41,(t,k)=>[
      sign*(.62+j*.25+.38*t),.385+.075*j+k*.047*sin(t*pi),-.14*j+.11,.87,1.47,.81]);
  }
}
// Two full leaf lobes and small lower wings open around an empty centre.
function moth(strip){
  for(const s of sides)for(const q of sides){
    const a=(s<0?pi:0)+s*q*.47;
    for(let layer=0;layer<3;layer++)strip(24,a,q>0?0:.074,.48,(t,k)=>{
      const u=sin(t*pi),d=layer===0?.24:layer===1?.025:.052;
      const x=.28+(q>0?1.62:1.12)*t+u*(d*k+.16-.096*layer);
      const y=t*(q>0?1.22:.81)+u*(.48-.18*layer-d*k);
      return [s*x,q*y,.13+.38*u-.04*layer,layer===1?.93:.27*t,
        layer===0?k<0?.61:.19:layer===1?2.09:1.23,.77];
    });
    strip(15,a,.093,.69,(t,k)=>[s*(.83+.44*t),q*(.21+.194*sin(t*pi)+k*.084*sin(t*pi)),
      .71,.94,1.58,.88]);
  }
}
function quills(strip){
  for(const s of sides)for(let j=0;j<5;j++){
    const a=(s<0?pi:0)+s*(.24*j-.39),r=1.17+.39*cos(1.34*j);
    strip(16,a,.024*j,.61,(t,k)=>[
      ...polar(a,.26+t*r,s*(.23*t*t+.116*k*sin(pi*t)),.4*t-.13*j),
      .13+.62*t,k===s?.28:1.12,.83]);
    for(let i=0;i<4;i++)strip(4,a,.024*j,.61,(t,k)=>{
      const b=.22+.139*i+.26*t;
      return [...polar(a,.26+b*r,s*(.23*b*b+.17*t+k*.024*sin(pi*t)),.4*b-.13*j+.04),
        .92,1.86,.9];
    });
  }
}
function basalt(strip){
  for(let i=0;i<10;i++){
    const a=i*tau/10,r=.61+.32*sin(i*2.2);
    for(let face=0;face<5;face++)strip(4,a,.024*(i%4),.4+.17*sin(8*i),(t,k,j)=>{
      const b=(face+(k+1)*.5)*tau/5,w=[.11,.173,.14,.11,0][j];
      return [...polar(a,r+.79*t,w*sin(b),.17*t+w*cos(b)),j===2?1:.19,
        j===2?2.28:face%2?.48:.13,.91];
    });
    strip(8,a,.018,.62,(t,k,j)=>[
      ...polar(a,.27+1.6*t,.09*sin(11.76*j)+k*.026,.22),.91,2.33,.91]);
  }
}
function forks(strip){
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    for(let layer=0;layer<2;layer++)strip(12,a,.037*(i%3),.59,(t,k,j)=>{
      const w=.173*sin(7.81*j+2.18*i)*sin(t*pi)+(layer?.028:.112)*(1.-.86*t)*k;
      return [...polar(a,.28+1.59*t,w,.21*cos(7*t)+.21*layer),
        layer?.96:.14,layer?2.17:.77,.87];
    });
    strip(7,a+.12,.084,.5,(t,k,j)=>[
      ...polar(a,.8+.77*t,.43*t+.103*cos(4.82*j)+k*.019,.17+t*.27),
      .7,1.64,.89]);
  }
}
function mirror(strip){
  // Broken mirror scales expand away from a convex guard. Two hot seams
  // peel from the rim, then the larger facets pass the incoming blade.
  for(let j=0;j<12;j++){
    const a=j*pi/6,d=.48+.24*sin(8.2*j);
    for(let layer=0;layer<3;layer++)strip(8,a,.019*(j%3),d,(t,k)=>{
      const b=a+(t-.5)*.44;
      const r=layer===0?.53+k*.24*sin(pi*t):layer===1?.82+.032*k:1.05-.34*sin(pi*t)+k*.026;
      return [...polar(b,r,0,.32-.39*r*r),
        layer===1?.94:.17,layer===0?k<0?.69:.29:1.94,layer?.91:.54];
    });
    strip(3,a,.083,.88,(t,k)=>[
      ...polar(a,.9+t*.61,.084*k*sin(t*pi),-.21+.63*t),.83,1.88,.83]);
  }
}
function slip(strip){
  for(const s of sides)for(let j=0;j<4;j++){
    const a=s<0?pi:0;
    strip(32,a,.018*j,.69-.09*j,(t,k)=>{
      const y=t*2.03-1.04,w=sin(t*pi);
      const x=s*((.48+.13*j)*w+.04+.17*t+k*(j?.019:.077)*w);
      return [x,y,.36*cos(pi*t)-.28*j,j%2?.81:.14,j?1.75:.49,.89];
    });
    for(let i=0;i<6;i++)strip(2,a,.014*i,.65,(t,k)=>[
      s*(.49+.066*j+.23*t),.35*i-1+.043*k*sin(pi*t),.11-.33*j,.9,1.38,.74]);
  }
}
const designs={jianchen:crystals,lingxiao:scales,yueying:moth,zhuguang:quills,
  zhenyue:basalt,leisun:forks,parry:mirror,perfect:slip};

function material(){
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{age:{value:0},tint:{value:new T.Color()},trim:{value:new T.Color()},
      gain:{value:1},lift:{value:0},mode:{value:0}},
    vertexShader:`
      attribute vec3 foil,flight;
      uniform float age,gain,lift,mode;
      uniform vec3 tint,trim;
      varying vec4 ink;
      void main(){
        float t=clamp((age-flight.z)/(1.-flight.z),0.,1.);
        float grow=1.-pow(1.-smoothstep(0.,.63,t),2.);
        float fling=t*t;
        float split=mode>1.5?.98:mode>.5?.79:.38;
        vec3 p=position;
        float twist=sin(t*3.14159)*.27*sign(p.x);
        p.xy+=twist*vec2(-p.y,p.x);
        p.xy*=mix(split,1.,grow);
        p.xy+=flight.xy*fling;
        p.z+=sin(t*3.14159)*length(flight.xy)*.65;
        p.y+=lift*grow-fling*.51;
        if(mode>1.5){
          p.z-=1.39*t;
          p.x+=sign(position.x)*grow*.31;
          p.y+=t*.49;
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        float k=smoothstep(0.,.09,t)*(1.-smoothstep(.39,1.,t));
        float light=.85+.22*sin(13.*position.x+7.*position.y-21.*t);
        vec3 rgb=mix(tint,trim,foil.x)*foil.y*light;
        rgb+=max(0.,foil.y-1.32)*vec3(.43,.31,.21)*grow;
        ink=vec4(rgb,gain*foil.z*k*smoothstep(.71,2.64,-view.z));
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`varying vec4 ink; void main(){ gl_FragColor=ink; }`});
  m.forceSinglePass=true;
  return m;
}
export function prepareMarks(f){
  for(const kind in designs){
    const key='wild-contact-'+kind;
    if(!f.pool[key]?.length)f.mesh(key,shape(kind),material,.01,(_,m)=>{m.position.y=-80});
  }
}

export function mark(f,kind,x,y,z,yaw,size,bank=0,lift=0,delay=0){
  if(!designs[kind])return;
  const [base,edge]=paints[kind];
  const mode=kind==='perfect'?2:kind==='parry'?1:0;
  const e=f.mesh('wild-contact-'+kind,shape(kind),material,mode?.47:.43,
    (k,m)=>{m.material.uniforms.age.value=k},{delay,order:8});
  const m=e.m,p=m.material.uniforms;
  p.mode.value=mode;p.lift.value=lift;p.tint.value.set(base);p.trim.value.set(edge);
  p.gain.value=(f.flash===false?.42:1)*(f.q<.7?.77:1)*(.64+.36*(f.crowd??1));
  m.position.set(x,y,z);m.rotation.set(0,yaw,bank,'YXZ');m.scale.setScalar(size);
  return e;
}
