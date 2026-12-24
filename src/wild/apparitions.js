/** Camera-space fades, world-space shapes. All the facets of a spell share one
 * draw, even when each has its own onset, accent and release. Times are seconds
 * from the cast. Curves and colour stops are built once, never during a swing. */
import * as T from 'three';
import { decreeForms } from './decrees.js';
import { crestForms } from './crests.js';
import { stormForms } from './storm-forms.js';
import {duelView,duelMask} from '../render/duel-view.js';

const pi=Math.PI,tau=2*pi,{sin,cos}=Math;
const polar=(a,r,h,w=0)=>[sin(a)*r+cos(a)*w,h,cos(a)*r-sin(a)*w];

function material(){
  const m=new T.ShaderMaterial({
    depthWrite:false,transparent:true,side:T.DoubleSide,
    uniforms:{duel:duelView,time:{value:0},mainTint:{value:new T.Color()},trimTint:{value:new T.Color()},power:{value:1}},
    vertexShader:`
      ${duelMask}
      attribute vec3 source,releasePose,beat;
      attribute vec4 ink;
      attribute vec2 ripple;
      attribute vec4 joint;
      uniform float time;
      varying vec4 vInk;
      varying vec3 vView;
      varying vec2 sheen;
      vec2 turn(vec2 p,float a){
        float s=sin(a),c=cos(a);
        return mat2(c,s,-s,c)*p;
      }
      void main(){
        float enter=clamp((time-beat.x)/(beat.y-beat.x),0.,1.);
        float leave=clamp((time-beat.y)/(beat.z-beat.y),0.,1.);
        float k=1.-enter;
        // Negative intensity marks descending, accelerating projectiles.
        vec3 p=mix(position,source,ink.y<0.?1.-enter*enter:k*k*k);
        p=mix(p,releasePose,leave*leave);
        // One phase per feather/scale. The wing root never moves, while
        // the tips beat independently and a glint chases the wave.
        float wave=sin(ripple.x-time*13.);
        p.y+=ripple.y*wave*enter*(1.-leave);
        float settle=enter*(1.-leave*leave);
        // Local joints are attached to the casting pose. They never move
        // the ground mark, the paths of falling arrows or the damage zone.
        if(joint.x>0.){
          if(joint.x<1.5){
            // Nested orrery wheels share an axle, with opposite gearing.
            float sweep=(time-beat.y)*joint.z;
            p.xy=turn(p.xy-vec2(0.,joint.y),sweep)+vec2(0.,joint.y);
            p.z+=joint.w*sin(sweep)*p.x;
          }else if(joint.x<2.5){
            // Dragon: a travelling bend catches up with the crest and
            // the jaw. Both sides draw in, pause at the pearl and part.
            float arc=joint.z*10.-time*12.;
            float neck=smoothstep(.68,1.,joint.z);
            float pulse=settle*joint.z;
            p.x+=joint.y*pulse*(.32*sin(arc)+.57*neck*leave);
            p.y+=pulse*(.26*cos(arc)-.36*neck*leave);
            p.z+=pulse*(.37*sin(arc-1.)-.16);
          }else if(joint.x<3.5){
            // A butterfly folds around its tilted body axis. The dash
            // axis is normalised so its depth excursion is small.
            float beatPhase=joint.w+time*21.;
            float fold=(.64+.57*sin(beatPhase))*settle;
            p.xy+=joint.yz*(cos(fold)-1.);
            p.z-=length(joint.yz)*.057*sin(fold);
          }else if(joint.x<4.5){
            // Phoenix shoulder, elbow and wrist. Sweep and downstroke
            // have different phases to give the stroke real depth.
            float flap=sin(15.*time-joint.z);
            float a=joint.y*settle*(.235*flap-.19*leave);
            vec2 pivot=vec2(.22*joint.y,joint.w);
            p.xy=turn(p.xy-pivot,a)+pivot;
            p.z+=.23*abs(p.x)*cos(15.*time-joint.z)*settle;
          }else{
            // The overhead discharge coils share a vertical axis.
            p.xz=turn(p.xz,joint.y*time);
          }
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        vView=view.xyz;
        gl_Position=projectionMatrix*view;
        vInk=ink;vInk.y=abs(ink.y);
        // Dissolve the rear sector as the boom approaches a wall.
        vInk.z*=smoothstep(.75,2.65,-view.z)*smoothstep(0.,.54,enter)*(1.-smoothstep(.28,1.,leave));
        // In a tight shoulder view, let the edges melt out before the
        // viewport clips them. Keep projection and depth testing intact.
        vec2 screen=abs(gl_Position.xy)/max(.08,gl_Position.w);
        vInk.z*=1.-.84*smoothstep(.83,1.08,max(screen.x,screen.y));
        float focus=1.-smoothstep(.04,.33,length(screen*vec2(1.55,1.)));
        vInk.z*=1.-.52*focus*(1.-smoothstep(3.,7.,-view.z));
        vInk.z*=duelClear(view.xyz);
        sheen.x=1.+.37*enter*(1.-smoothstep(0.,.33,leave))
          +min(1.,abs(ripple.y)*5.)*pow(max(0.,wave),8.)*.41;
        sheen.y=dot(position,vec3(1.3,3.8,-.8))-time*10.7;
      }`,
    fragmentShader:`
      uniform vec3 mainTint,trimTint;
      uniform float power;
      varying vec4 vInk;
      varying vec3 vView;
      varying vec2 sheen;
      void main(){
        // A cut-metal response from the moving surface itself. Screen
        // derivatives keep it valid after joint bending or Z stretching.
        vec3 face=cross(dFdx(vView),dFdy(vView));
        vec3 n=face*inversesqrt(max(1.e-16,dot(face,face)));
        vec3 eye=vView*inversesqrt(max(.0001,dot(vView,vView)));
        float bevel=1.-abs(dot(n,eye));
        float light=abs(dot(n,vec3(.33,.67,.66)));
        float polish=sin(sheen.y)*.5+.5;
        float glint=polish*polish*polish*polish;
        float line=max(0.,1.-abs(vInk.w));
        float edge=bevel*bevel;
        float tint=clamp(vInk.x+(glint-.39)*.12+edge*.08,0.,1.);
        vec3 hue=mix(mainTint,trimTint,smoothstep(.05,.96,tint));
        float value=vInk.y*sheen.x*(.57+.4*light+.38*edge+.36*glint);
        // Preserve the palette through the HDR pass. Only narrow glints
        // exceed 1.0, with no additive white lift on broad facing facets.
        value=value/(1.+.29*value);
        vec3 rgb=hue*value+trimTint*(.09*glint+.12*edge)*min(1.,vInk.y);
        // The ridge and the moving caustic can cross bloom threshold
        // without whitening the main wing or the blade's shaded plane.
        float crest=max(glint*.81,edge)*smoothstep(.92,1.79,vInk.y);
        rgb+=(hue*1.06+vec3(.28,.23,.18))*crest;
        gl_FragColor=vec4(rgb,min(.98,power*vInk.z*line));
      }`
  });
  m.forceSinglePass=true;
  return m;
}

class Form{
  constructor(){this.p=[];this.a=[];this.b=[];this.beat=[];this.ink=[];this.index=[];this.ripple=[];this.joint=[]}
  dot(p,from,to,beat,mix,intensity,alpha=1,edge=0,phase=0,lift=0,mode=0,x=0,y=0,z=0){
    this.p.push(...p);this.a.push(...from);this.b.push(...to);
    this.beat.push(...beat);this.ink.push(mix,intensity,alpha,edge);
    this.ripple.push(phase,lift);
    this.joint.push(mode,x,y,z);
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
    geo.setAttribute('ripple',new T.Float32BufferAttribute(this.ripple,2));
    geo.setAttribute('joint',new T.Float32BufferAttribute(this.joint,4));
    // The longest-lived facet owns the pool release time, including its
    // quiet tail. This does not change the simulation's strike schedule.
    let release=0;
    for(let i=2;i<this.beat.length;i+=3)release=Math.max(release,this.beat[i]);
    geo.userData.release=release;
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
    place(s*(.12+3.44*glow),t*.97,0,.035,1.41,.49*glow,s);
  });
  for(const s of [-1,1]){
    f.strip(3,(_,side,j)=>{
      const h=[0,.29,.63,.69][j],w=[0,.77,1,0][j];
      const face=side>0;
      place(face?s*w:0,h,face?0:-.113,face?.02:.2,face?(s<0?.17:.76):2.1,.94);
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
    for(let n=0;n<3;n++)f.strip(8,(t,s)=>{
      const q=a+(n-1.5)*.11+.22*t,r=.49+2.47*t;
      const h=.04+3.04*(1-.11*n)*t*t;
      const w=.029*s*sin(pi*t);
      f.dot(polar(q,r,h,w),polar(q,r*.22,.58+t,w),polar(q+.23,r,h+.73,w),
        [.362+.073*t,.455+.076*t,.692+.16*t],n===0?.85:.13,1.96,.69);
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

// A translucent wake peels off the primary feathers just after release,
// folding behind the arrow as the phoenix opens at the impact point.
function pinions(f){
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const u=i/6;
    for(let rib=0;rib<2;rib++)f.strip(16,(t,k)=>{
      const curl=sin(t*pi),edge=(rib?.018:.088+.147*t)*curl*k;
      const x=s*(.27+t*(3.55-1.24*u)+.34*curl-edge*(.71-u));
      const y=.28-.59*u+(2.16-3.05*u)*t-.34*curl+edge;
      const z=.2+.38*curl-.57*t*t+.58*u+.28*rib*edge;
      const lag=.039*u+.018*t;
      f.dot([x,y,z],[.33*x,.56*y,z-.71],[.25*x,.7*y+.56,3.2+.74*t],
        [.104+lag,.204+lag,.45+.04*u],rib?.95:.72-t*.68,rib?1.81:1.21,rib?.7:.27,rib?0:k);
    });
  }
}

const recipes={garden,fault,crossing,pinions,...decreeForms(sword,polar),...stormForms(polar)},forms=new Map();
const crests=crestForms(polar);
export function apparition(fx,kind,pos,yaw,duration,tone,trim,strength=1,span=1,pitch=0){
  if(!forms.has(kind)){
    const form=new Form();
    // Transparent facets are painted in index order. Mirror butterflies
    // should emerge from the cuts, and the wing should obscure its wake.
    const front=kind==='lunar'||kind==='crossing'||kind==='pinions';
    if(front)recipes[kind](form);
    crests[kind]?.(form);
    if(!front)recipes[kind](form);
    forms.set(kind,form.finish());
  }
  const geo=forms.get(kind);
  const life=strength>0?Math.max(duration,geo.userData.release):duration;
  const e=fx.mesh('wild-form-'+kind,geo,material,life,(k,m,t)=>{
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
