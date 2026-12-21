/** Camera-space fades, world-space shapes. All the facets of a spell share one
 * draw, even when each has its own onset, accent and release. Times are seconds
 * from the cast. Curves and colour stops are built once, never during a swing. */
import * as T from 'three';
import { decreeForms } from './decrees.js';

const pi=Math.PI,tau=2*pi,{sin,cos}=Math;
const polar=(a,r,h,w=0)=>[sin(a)*r+cos(a)*w,h,cos(a)*r-sin(a)*w];

function material(){
  const m=new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.DoubleSide,
    uniforms:{time:{value:0},mainTint:{value:new T.Color()},trimTint:{value:new T.Color()},power:{value:1}},
    vertexShader:`
      attribute vec3 source,releasePose,beat;
      attribute vec4 ink;
      uniform float time;
      varying vec4 vInk;
      varying float gain;
      void main(){
        float enter=clamp((time-beat.x)/(beat.y-beat.x),0.,1.);
        float leave=clamp((time-beat.y)/(beat.z-beat.y),0.,1.);
        float k=1.-enter;
        // Negative intensity marks descending, accelerating projectiles.
        vec3 p=mix(position,source,ink.y<0.?1.-enter*enter:k*k*k);
        p=mix(p,releasePose,leave*leave);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        vInk=ink;vInk.y=abs(ink.y);
        // Dissolve the rear sector as the boom approaches a wall.
        vInk.z*=smoothstep(.75,2.65,-view.z)*smoothstep(0.,.54,enter)*(1.-smoothstep(.28,1.,leave));
        gain=1.+.68*enter*(1.-smoothstep(0.,.33,leave));
      }`,
    fragmentShader:`
      uniform vec3 mainTint,trimTint;
      uniform float power;
      varying vec4 vInk;
      varying float gain;
      void main(){
        float line=max(0.,1.-abs(vInk.w));
        vec3 hue=mix(mainTint,trimTint,vInk.x);
        vec3 rgb=hue*vInk.y*gain+vec3(.16,.18,.21)*max(0.,vInk.y-1.);
        gl_FragColor=vec4(rgb,min(.98,power*vInk.z*line));
      }`
  });
  m.forceSinglePass=true;
  return m;
}

class Form{
  constructor(){this.p=[];this.a=[];this.b=[];this.beat=[];this.ink=[];this.index=[]}
  dot(p,from,to,beat,mix,intensity,alpha=1,edge=0){
    this.p.push(...p);this.a.push(...from);this.b.push(...to);
    this.beat.push(...beat);this.ink.push(mix,intensity,alpha,edge);
    return this.p.length/3-1;
  }
  // A ruled strip can have an arbitrary curved centreline and width.
  strip(count,vertex){
    let i=this.p.length/3;
    for(let j=0;j<=count;j++){
      for(const side of [-1,1])vertex(j/count,side,j);
      if(j)this.index.push(i-2,i-1,i,i-1,i+1,i);
      i+=2;
    }
  }
  finish(){
    const geo=new T.BufferGeometry();
    for(const [key,data] of Object.entries({position:this.p,source:this.a,releasePose:this.b,beat:this.beat,ink:this.ink}))
      geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='ink'?4:3));
    geo.setIndex(this.index);return geo;
  }
}

// Thin, folded sword faces, paired swept quillons, pommels and a soft blade
// halo. The point is anchored in the ground while its hilt pitches outwards.
function sword(f,angle,r,height,width,lean,start,hit,end,drop=false){
  const tip=.09;
  const beat=[start,hit,end];
  const place=(w,y,depth,tint,k,opacity,edge)=>{
    const h=height*y,base=r+depth;
    return f.dot(polar(angle,base+lean*h,tip+h,width*w),
      polar(angle,r*.82+depth,tip+h*.36+height*.94,width*w*.52),
      polar(angle,r+lean*height*.5+depth,tip+h*1.17+.51,width*w*.14),
      beat,tint,drop?-k:k,opacity,edge);
  };
  f.strip(12,(t,s)=>{
    const glow=sin(pi*t);
    place(s*(.12+4.28*glow),t*.97,0,.11,1.65,.59*glow,s);
  });
  for(const s of [-1,1]){
    f.strip(3,(_,side,j)=>{
      const h=[0,.29,.63,.69][j],w=[0,.77,1,0][j];
      const face=side>0;
      place(face?s*w:0,h,face?0:-.074,face?.03:.36,face?(s<0?.65:1.22):2.1,.91);
    });
    f.strip(3,(_,side,j)=>{
      const h=[.65,.695,.716,.78][j],w=[.25,1.3,2.56,3.35][j];
      place(w*s,h+side*(j===3?0:.016),-.04,1,side<0?.77:1.73,.94);
    });
    f.strip(5,(t,side)=>{
      const k=sin(pi*t);
      place((.48+2.54*t)*s,.63+.071*t+(.043+.009*side)*k,-.038,.9,1.75,.89);
    });
  }
  f.strip(1,(t,s)=>place(s*.31,.66+.24*t,-.04,.61,1.69,.94));
  for(const [h,radius] of [[.69,.078],[.935,.065]]){
    f.strip(2,(t,s,j)=>place(j===1?s*.97:0,h+(2*t-1)*radius,-.09,j===1?.94:.27,2.26,.96));
  }
}

// Seven echoes erupt beyond the impact point. An open semicircle leaves
// both the targeted character and the central aiming reticle unobstructed.
function garden(f){
  for(let i=-3;i<=3;i++){
    const j=Math.abs(i),a=i*.49;
    sword(f,a,1.6+.17*j,3.56-j*.39,.135,.32,.294+j*.012,.38+j*.019,.92+.031*j);
    for(let n=0;n<4;n++)f.strip(8,(t,s)=>{
      const q=a+(n-1.5)*.11+.22*t,r=.49+2.47*t;
      const h=.04+3.04*(1-.11*n)*t*t;
      const w=.043*s*sin(pi*t);
      f.dot(polar(q,r,h,w),polar(q,r*.22,.58+t,w),polar(q+.23,r,h+.73,w),
        [.362+.073*t,.455+.076*t,.692+.16*t],n%3===0?.85:.13,2.42,.79);
    });
  }
}

// An annulus of broken rock. Each fragment rises from its own footprint,
// lifts at the inner edge, tips away and subsides beneath the floor.
function fault(f){
  for(let i=0;i<28;i++){
    const a=tau*i/28,high=.68+.32*cos(a);
    const h=(.42+.96*(.5+.5*sin(7.7*i)))*high;
    const r=3.82+.43*sin(9.1*i),w=.32+.08*cos(19*i),b=.19+.07*sin(13*i);
    const beat=[.241+.008*(i%3),.366+.036*sin(i*2),.847+.13*cos(i*3)];
    const vertex=(p,j,lit)=>{
      const [dx,dy,dz]=p;
      return f.dot(polar(a,r+dz,dy,dx),polar(a,r+dz,-.28+.067*dy,dx),
        polar(a,r+dz+.57,-.4+.1*dy,dx*.75),beat,
        lit?.84:.016,lit?1.93:j%2?.14:.29,lit?.99:.97);
    };
    const plate=[[-w,.07,-.65],[w,.05,-.65],[w*.69,h*.92,-.14],[-w*.89,h,.04],
      [w*.81,b,.98],[-w*.66,b*.5,1.03]];
    for(const [j,k,l] of [[0,1,2],[2,3,0],[2,4,3],[3,4,5],[0,3,5],[1,4,2]])
      f.index.push(vertex(plate[j],j),vertex(plate[k],j),vertex(plate[l],j));
    f.strip(1,(t,s)=>vertex([w*(.69-1.58*t),h*(.92+.08*t)+.024,-.14+.18*t+s*.045],i,true));
    f.strip(2,(t,s)=>{
      const dx=w*(t-.34)+s*.033*sin(pi*t);
      vertex([dx,.08+t*h*.91,-.677+.65*t],i,true);
    });
    f.strip(9,(t,s,j)=>{
      const q=a+.073*sin(i*11.3+j*3.7),r=.81+4.65*t;
      const w=s*.05*sin(pi*t);
      const p=polar(q,r,.127,w);
      f.dot(p,p,polar(q,r,.107,w*.13),[.19+.08*t,.255+.103*t,.84+.15*t],.84,2.34,.87);
    });
  }
}

// Opposite-coloured ribbons entwine along the full swept dash segment.
// Forward Z is scaled to the actual dash, including a dash stopped by a wall.
function crossing(f){
  for(const s of [-1,1]){
    for(let layer=0;layer<4;layer++)f.strip(54,(t,k)=>{
      const a=t*pi*2.43-.94+.13*layer;
      const r=(1+.08*layer)*(.85+.28*sin(t*pi));
      const w=r+k*(layer===0?.24:.031)*sin(t*pi);
      const x=s*w*cos(a),y=s*w*.92*sin(a);
      const z=t-.032*layer;
      f.dot([x,y,z],[x*.26,y*.26,z],[x*1.6,y*1.6+.36,z],
        [.181*t,.049+.197*t,.36+.23*t],s>0?.04:.94,layer===0?1.2:2.27,layer===0?.68:.74,layer===0?k:0);
    });
    for(let layer=0;layer<2;layer++)f.strip(54,(t,k)=>{
      const a=(t-.5)*3.74,r=2.53-layer*.23,w=k*(layer===0?.219:.038)*sin(pi*t)+layer*.245;
      const x=s*(r*sin(a)*.82-w*.67),y=r*sin(a)*.72+w*.75;
      const z=.94+r*.092*cos(a);
      f.dot([x,y,z],[x*.31,y*.31,z-.24],[x*1.37,y*1.32,z+.04],
        [.125+.095*t,.22+.07*t,.61+.08*t],s<0?.07:.95,layer===0?2.14:1.75,layer===0?.96:.85,k);
    });
  }
}

// A fan of primary feathers opens around the archer and follows the shot.
// Ribs and interleaving vanes follow distinct curves rather than a flat quad.
function pinions(f){
  for(const s of [-1,1])for(let i=0;i<12;i++){
    const u=i/11;
    for(let rib=0;rib<2;rib++)f.strip(16,(t,k)=>{
      const curl=sin(t*pi),edge=(rib?.018:.088+.147*t)*curl*k;
      const x=s*(.27+t*(3.55-1.24*u)+.34*curl-edge*(.71-u));
      const y=.28-.59*u+(2.16-3.05*u)*t-.34*curl+edge;
      const z=.2+.38*curl-.57*t*t+.58*u+.28*rib*edge;
      const lag=.039*u+.018*t;
      f.dot([x,y,z],[.33*x,.56*y,z-.71],[.25*x,.7*y+.56,3.2+.74*t],
        [lag,.117+lag,.45+.04*u],rib?.95:.72-t*.68,rib?2.38:1.38,rib?.91:.91,rib?0:k*.58);
    });
  }
}

const recipes={garden,fault,crossing,pinions,...decreeForms(sword,polar)},forms=new Map();
export function apparition(fx,kind,pos,yaw,duration,tone,trim,strength=1,span=1,pitch=0){
  if(!forms.has(kind)){
    const form=new Form();recipes[kind](form);forms.set(kind,form.finish());
  }
  const e=fx.mesh('wild-form-'+kind,forms.get(kind),material,duration,(k,m,t)=>{
    m.material.uniforms.time.value=t;
  },{order:8});
  const m=e.m,u=m.material.uniforms;
  m.position.copy(pos);m.rotation.set(-pitch,yaw,0,'YXZ');m.scale.z=span;
  u.mainTint.value.set(tone);u.trimTint.value.set(trim);
  u.power.value=strength*(fx.flash===false?.75:1);
  return e;
}

export function prepareApparitions(fx){
  const below=new T.Vector3(0,-100,0);
  for(const kind in recipes)if(!fx.pool['wild-form-'+kind]?.length)
    apparition(fx,kind,below,0,.01,'#ffffff','#ffffff',0);
}
