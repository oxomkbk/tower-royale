/** Three layers in one draw. Local +Z is the direction of the blow.
 * A fan draws less than a full fracture and aims out of the contact point.
 * 'path' is a single segment joining two observed dash positions. */
import * as T from 'three';
import {EXT,WATER_Y} from '../render/terrain.js';

const cache=new Map();
function relief(kind){
  if(cache.has(kind))return cache.get(kind);
  const xyz=[],ink=[],shape=[],idx=[];
  let seed=3191;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function point(x,y,z,layer,u,v,s,a=0,b=0,c=0){
    xyz.push(x,y,z);ink.push(layer,u,v,s);shape.push(a,b,c);
    return xyz.length/3-1;
  }
  function join(i){idx.push(i-2,i-1,i,i-1,i+1,i)}
  // Each cutting line carries its own soft penumbra and tapered hot centre.
  function split(x,z,angle,length,width,n,branch){
    const s=rand();
    let a=angle;
    for(let j=0;j<=n;j++){
      const t=j/n,w=width*(1-.975*t)*(.82+.42*rand());
      const u=Math.cos(a)*w,v=-Math.sin(a)*w;
      const d=Math.hypot(x,z);
      const i=point(x-u,0,z-v,0,-1,d,s);
      point(x+u,0,z+v,0,1,d,s);
      if(j)join(i);
      if(j===n)break;
      if(branch&&(j===3||j===6))split(x,z,angle+(rand()>.5?1:-1)*(.48+rand()*.92),
        length*(.16+rand()*.24),width*.44,5,false);
      a=angle+(rand()-.5)*1.28;
      x+=Math.sin(a)*length/n;z+=Math.cos(a)*length/n;
    }
  }
  const path=kind==='path',fan=kind==='fan',span=fan?2.62:2*Math.PI;
  if(path){
    for(const sign of [-1,1])for(let l=0;l<3;l++){
      const f=rand();
      for(let j=0;j<=9;j++){
        const t=j/9,x=sign*(.128+.077*l+Math.sin(t*3.14)*(.04+.02*l)),w=l?.026:.113;
        const i=point(x-w,0,t,3,-1,t,f,l,sign);
        point(x+w,0,t,3,1,t,f,l,sign);
        if(j)join(i);
      }
    }
  }else{
    const n=fan?7:16;
    for(let j=0;j<n;j++){
      const a=span*((j+.12+.62*rand())/n-.5);
      split(0,0,a,.65+rand()*.51,.029+.032*rand(),10,true);
    }
    // Broken ribbons form foam in the river and scythe-shaped pressure
    // fronts on dry ground. The trailing crest breaks up before the first.
    for(let j=0;j<n*2;j++){
      const s=rand(),a=span*((j+.85*s)/n-.5-(j>=n?1:0));
      const len=(.7+rand()*.85)*span/n,offset=j<n?1:.72;
      for(let k=0;k<=18;k++){
        const t=k/18,b=a+len*(t-.5),x=Math.sin(b),z=Math.cos(b);
        const taper=Math.pow(Math.sin(Math.PI*t),.68);
        const crest=.48+.22*Math.sin(12*t+13*s)+.16*Math.sin(23*t-31*s)+.18*rand();
        for(let h=0;h<=4;h++){
          const i=point(x,h/4,z,1,h/4,t,s,taper,offset,crest);
          if(k&&h)idx.push(i-6,i-5,i-1,i-1,i-5,i);
        }
      }
    }
    // A broken rim of stone rolls up from the inner edge of the fault.
    // The painted dark foot extends past the bevel to anchor each piece.
    if(!fan)for(let j=0;j<22;j++){
      const s=rand(),a=2*Math.PI*(j+.12*rand())/22;
      const d=.38+.28*rand(),w=.106+.122*rand();
      const corners=[[0,d-.062],[w*.93,d-.014],[w,d+.092],[w*.17,d+.135],[-.016,d+.043]];
      const corner=(i,h,face,scale=1)=>{
        const [b,r]=corners[i],ang=a+b;
        return point(Math.sin(ang)*r*scale,h,Math.cos(ang)*r*scale,4,face,r,s,
          i===0?1:i===1?.84:i===4?.6:.18,Math.cos(ang),Math.sin(ang));
      };
      // Faceted top, sunken foot, hot cut edge.
      for(let i=1;i<4;i++){
        idx.push(corner(0,0,0,1.1),corner(i,0,0,1.1),corner(i+1,0,0,1.1));
      }
      for(let i=0;i<5;i++){
        const next=(i+1)%5;
        for(const h of [0,.84,1]){
          const k=corner(i,h,2+h);corner(next,h,2+h);
          if(h)join(k);
        }
      }
      // In a transparent batch the lid must be drawn after the side faces.
      for(let i=1;i<4;i++)idx.push(corner(0,1,1),corner(i,1,1),corner(i+1,1,1));
    }
    // Faceted flakes. Each prism tumbles about its own launch
    // point. Encode local position independently of its ballistic arc.
    const faces=[[0,1,2],[2,3,0],[4,7,6],[6,5,4],[0,4,5],[5,1,0],
      [1,5,6],[6,2,1],[2,6,7],[7,3,2],[3,7,4],[4,0,3]];
    const outline=[[-.85,0],[-.33,-.9],[.71,-.29],[.5,1.18]];
    for(let j=0;j<n*3;j++){
      const a=span*(rand()-.5),s=rand(),d=.18+rand()*.8;
      for(let k=0;k<faces.length;k++)for(const h of faces[k]){
        const [x,z]=outline[h%4];
        const p=point(Math.sin(a),0,Math.cos(a),2,Math.floor(k/2),d,s,x,h<4?-.22:.22,z);
        idx.push(p);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [attr,arr,n] of [['position',xyz,3],['ink',ink,4],['facet',shape,3]])
    g.setAttribute(attr,new T.Float32BufferAttribute(arr,n));
  g.setIndex(idx);cache.set(kind,g);
  return g;
}

const vertexShader=/*glsl*/`
attribute vec4 ink;
attribute vec3 facet;
uniform float age,radius,medium,deck,amp;
uniform sampler2D bank;
uniform vec3 tint;
varying vec4 vInk,vColor;
varying vec3 rock;
const float water=${WATER_Y.toFixed(3)};
void main(){
  float t=age, s=ink.w, v=ink.z;
  bool wet=medium>1.5,leaf=medium>.5&&!wet;
  vec2 p=position.xz*radius;
  float lift=.055;
  vec3 c=tint;
  float a=1.;
  if(ink.x<.5){
    float open=t-v*.14;
    a=smoothstep(-.011,.015,open)*(1.-smoothstep(.54,1.,t+.20*v));
    a*=wet?0.:leaf?.68:1.;
    c*=.44+4.9*exp(-max(open,0.)*6.3);
  }else if(ink.x<1.5){
    float f=clamp((t-(1.-facet.y)*.21)/(wet?.69:.39),0.,1.);
    float up=sin(f*3.14159)*facet.x;
    float curl=up*(wet?.19:(.042+.044*s));
    float edge=wet?(.16*ink.y+.84*pow(ink.y,3.)+sin(ink.y*3.14)*.55):ink.y;
    p*=(.03+(1.-pow(1.-f,2.4))*(.87+.16*s))*facet.y+(edge-.7)*curl;
    lift+=ink.y*up*(wet?(.101+.207*facet.z):(.02+.065*s))*radius;
    lift+=up*.046;
    c=wet?mix(vec3(.008,.147,.38),vec3(.19,.78,1.32),ink.y):
      mix(tint*.26,tint*3.+vec3(.53),ink.y);
    a=smoothstep(.0,.09,f)*(1.-smoothstep(.44,1.,f))*min(1.,facet.x*4.);
  }else if(ink.x<2.5){
    float f=clamp((t-v*.13)/(.36+.29*s),0.,1.);
    float bounce=4.*f*(1.-f);
    vec3 q=facet*(.011+.048*s*s)*radius*(1.-smoothstep(.67,1.,f));
    if(leaf)q.y*=.13;
    float h=s*131.+(4.+11.*s)*f;
    q.yz=mat2(cos(h),-sin(h),sin(h),cos(h))*q.yz;
    vec2 side=vec2(p.y,-p.x);
    lift+=q.y+radius*bounce*(.039+.21*s)*(leaf?1.5:1.);
    p=p*(v*(.34+.61*f))+mat2(side,p)*q.xz/radius+side*(leaf?.15:.034)*bounce;
    float light=dot(normalize(vec2(cos(h),sin(h))),vec2(.6,.8));
    float rim=ink.y>1.5?.53:.1;
    c=(wet?vec3(.32,1.34,2.16):leaf?mix(vec3(.21,.47,.026),vec3(1.,.67,.074),s):
       vec3(.108,.092,.134))*(.83+.52*light)+tint*(rim+.29*bounce);
    a=smoothstep(0.,.08,f)*(1.-smoothstep(.76,1.,f));
  }else if(ink.x<3.5){
    p.x=position.x+facet.y*t*t*(.39+.26*facet.x);
    lift+=.04*facet.x+t*(wet?.39:.104);
    a=(1.-smoothstep(.025,1.,t))*mix(1.,.48,step(.5,facet.x));
    c=wet?vec3(.22,1.55,2.26):tint*2.4;
  }else{
    float f=clamp((t-.107*v)/(.58+.21*s),0.,1.);
    float liftOff=smoothstep(.0,.16,f)*(1.-smoothstep(.32,1.,f));
    p*=1.+.059*liftOff;
    float h=radius*liftOff*facet.x*(.037+.093*s);
    float light=clamp(dot(facet.yz,vec2(.7,-.7))*.37+.54,.1,1.);
    lift=.031+h*position.y;
    vec3 body=mix(vec3(.012,.009,.026),vec3(.071,.078,.13),light);
    c=body*(.37+.86*s)+tint*(.002+.022*light+.036*exp(-f*7.));
    if(ink.y<.5){c=vec3(.007,.005,.016);a=.62;}
    else if(ink.y>1.5){
      c=body*.23+tint*(.006+.53*smoothstep(.91,.99,position.y)+.23*exp(-13.*position.y));
    }
    a*=smoothstep(.0,.12,liftOff)*smoothstep(2.8,4.7,radius);
    if(wet||leaf)a=0.;
  }
  vec3 w=(modelMatrix*vec4(p.x,0.,p.y,1.)).xyz;
  vec2 b=texture2D(bank,w.xz/${(EXT*2).toFixed(1)}+.5).rg;
  float y=deck>0.?w.y:max(water,b.g*7.96875+water);
  float dist=length(w.xz-modelMatrix[3].xz);
  if(deck>0.)a*=1.-smoothstep(deck-.25,deck,dist);
  else {
    a*=1.-smoothstep(.66,1.45,abs(y-w.y));
    if(wet)a*=1.-smoothstep(water-.1,water+.06,b.r*2.5-2.);
    else a*=smoothstep(water-.08,water+.04,b.r*2.5-2.);
  }
  w.y=y+lift;
  rock=vec3(w.xz,lift);
  vInk=ink; vColor=vec4(c,a*amp);
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;

const fragmentShader=/*glsl*/`
varying vec4 vInk,vColor;
varying vec3 rock;
uniform float age,medium;
float quartz(vec2 p){
  vec2 b=floor(p),t=fract(p); t=t*t*(3.-2.*t);
  vec4 z=dot(b,vec2(13.,73.))+vec4(0.,13.,73.,86.);
  vec4 r=fract(sin(z)*29343.58);
  return mix(mix(r.x,r.y,t.x),mix(r.z,r.w,t.x),t.y);
}
void main(){
  float layer=vInk.x,u=abs(vInk.y);
  vec3 c=vColor.rgb;
  float a=vColor.a;
  if(layer<.5){
    float aa=min(.28,fwidth(u));
    float core=1.-smoothstep(.058,.138+aa,u);
    float halo=pow(1.-u,4.);
    float lip=smoothstep(.18,.24,u)*(1.-smoothstep(.24,.31,u));
    c=c*(core+halo*.39+.22*lip)+vec3(.008,.008,.023)+core*vec3(.55,.5,.32)*exp(-age*6.);
    a*=.79*(1.-smoothstep(.27,.5+aa,u))+.2*halo;
  }else if(layer<1.5){
    float edge=smoothstep(.78,.98,u);
    float foam=sin(vInk.z*43.+vInk.w*16.+age*20.+u*13.)*sin(vInk.z*23.-u*6.);
    if(medium>1.5){
      float breaking=smoothstep(.77,.96,u+.18*foam);
      c+=vec3(.69,.84,.92)*(breaking+.17*foam);
      a*=.36+.53*breaking+.18*foam;
    }else{
      c+=edge*vec3(.93,1.1,1.4);
      a*=.067+.5*edge+.26*u*u;
    }
  }else if(layer>3.5){
    float stone=quartz(rock.xy*4.1)+.37*quartz(rock.xy*33.);
    if(vInk.y<1.5&&vInk.y>.5){
      vec3 n=normalize(cross(dFdx(rock),dFdy(rock)));
      float light=abs(dot(n,vec3(.71,.28,.64)));
      float seam=abs(sin(rock.y*4.+rock.x*7.+stone*4.));
      c*=.23+(.36+.94*stone)*light;
      c+=vec3(.059,.056,.09)*(1.-smoothstep(.04,.12,seam));
    }else c*=.53+.48*stone;
  }else if(layer>2.5){
    c*=.27+pow(1.-u,3.)*1.9;
    a*=(1.-smoothstep(.1,1.,u));
  }
  if(a<.015)discard;
  gl_FragColor=vec4(c,a);
}`;

function material(){
  const m=new T.ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{age:{value:0},radius:{value:1},deck:{value:0},medium:{value:0},
      tint:{value:new T.Color()},bank:{value:null},amp:{value:1}},
    depthWrite:false,transparent:true,side:T.DoubleSide});
  m.forceSinglePass=true;
  return m;
}

export function impression(fx,bank,kind,x,y,z,yaw,radius,medium,color,amp,life,deck=0){
  return fx.mesh('terrain-'+kind,relief(kind),material,life,(k,m)=>{
    const u=m.material.uniforms;
    if(k===0){
      m.position.set(x,y,z);m.rotation.y=yaw;
      u.bank.value=bank;u.medium.value=medium;u.tint.value.set(color);
      u.amp.value=amp;u.radius.value=radius;u.deck.value=deck;
    }
    u.age.value=k;
  },{order:2});
}
