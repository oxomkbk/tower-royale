/** Carved ornaments have a common PBR vertex layout with the suspended decks.
 * One buffer per moving piece, including the gold thread and jewel inlays. */
import * as T from 'three';

const {sin, cos, PI} = Math, tau = PI*2;
const gold = [0xffc564,.72,.26,.26], amber = [0xb36a22,.64,.38,.13];
const jade = [0x0b8179,.36,.24,.2], dark = [0x152b49,.27,.25,.14];
const shine = [0xffefd0,.19,.23,1.18], lamp = [0xffad38,.09,.32,2.4];
export const HUES = [0xff8028,0x42ffe7,0xe89bff,0xffc765];
const enamel = id => [HUES[id],.21,.19,1.62];
const body = [0x1f9092,.39,.29,.1];
const vec = (x,y,z) => new T.Vector3(x,y,z);

class Carver {
  constructor(){
    this.v=[];this.c=[];this.f=[];this.ix=[];
    this.col=new T.Color();
  }
  vertex(p,surface) {
    const [hex,m,r,l]=surface;
    if(this.hex!==hex){this.col.set(hex);this.hex=hex}
    this.c.push(this.col.r,this.col.g,this.col.b);
    this.f.push(m,r,l);this.v.push(p.x,p.y,p.z);
  }
  // A swept bevel with a parallel-transported frame, used for all curled
  // ornaments. Width tapers independently of depth for blades and feathers.
  sweep(mat,path,width,depth=width,n=6,axis=vec(0,0,1)){
    const start=this.v.length/3;
    const a=vec(),b=vec(),v=vec(),p=vec();
    axis=axis.clone();
    for(let j=0;j<path.length;j++){
      v.subVectors(path[Math.min(path.length-1,j+1)],path[Math.max(0,j-1)]).normalize();
      if(Math.abs(axis.dot(v))>.999)axis.set(v.y>.9?1:0,v.y>.9?0:1,0);
      a.crossVectors(axis,v).normalize();b.crossVectors(v,a).normalize();axis.copy(b);
      const t=j/(path.length-1);
      const w=typeof width==='function'?width(t):width;
      const d=typeof depth==='function'?depth(t):depth;
      for(let i=0;i<n;i++){
        const k=tau*i/n;
        this.vertex(p.copy(path[j]).addScaledVector(a,w*cos(k)).addScaledVector(b,d*sin(k)),mat);
        if(!j)continue;
        const lo=start+(j-1)*n,ix=lo+i,next=lo+(i+1)%n;
        this.ix.push(ix,next,ix+n,ix+n,next,next+n);
      }
    }
  }
  flourish(mat,ps,width,depth=width,n=6,steps=14){
    const points=ps.map(p=>vec(...p));
    const path=ps.length>2?new T.CatmullRomCurve3(points).getPoints(steps):points;
    this.sweep(mat,path,width,depth,n);
  }
  circle(mat,x,y,z,r,w,vertical=false,steps=56){
    const path=[];
    for(let i=0;i<=steps;i++){
      const a=tau*i/steps;
      path.push(vec(x+r*sin(a), y+(vertical?r*cos(a):0), z+(vertical?0:r*cos(a))));
    }
    this.sweep(mat,path,w,w,6,vertical?vec(0,0,1):vec(0,1,0));
  }
  jewel(mat,x,y,z,w,h=w,d=w,a=0,n=8,bands=1){
    const base=this.v.length/3,ca=cos(a),sa=sin(a);
    for(let j=0;j<=bands*2;j++){
      const b=PI*j/(bands*2),v=-cos(b)*h;
      for(let i=0;i<n;i++){
        const u=cos(tau*i/n)*sin(b)*w;
        this.vertex(vec(x+u*ca-v*sa,y+u*sa+v*ca,z+d*sin(tau*i/n)*sin(b)),mat);
        if(!j)continue;
        const k=base+(j-1)*n,ix=k+i,next=k+(i+1)%n;
        if(j>1)this.ix.push(ix,ix+n,next);
        if(j<bands*2)this.ix.push(ix+n,next+n,next);
      }
    }
  }
  lantern(x,y,z,k,mat){
    const stem=y-k;
    this.flourish(gold,[[x,y,z],[x,stem,z]],.009,.009,4);
    this.jewel(gold,x,stem,z,.1,.07,.1);
    this.jewel(mat,x,stem-.136,z,.116,.167,.116,0,8,3);
    this.circle(amber,x,stem-.136,z,.116,.009,false,10);
    this.jewel(gold,x,stem-.284,z,.085,.059,.085);
    this.jewel(mat,x,stem-.419,z,.029,.145,.029);
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.v,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setAttribute('alloy',new T.Float32BufferAttribute(this.f,3));
    g.setIndex(this.ix);g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}

/** Floating feather vanes taper from a lacquered ridge to a lit edge. */
function vane(c,id,ps,size){
  const w=t=>.002+size*Math.pow(Math.sin(PI*t),.72)*(1.4-.8*t);
  c.flourish(gold,ps,w,t=>w(t)*.37,6,10);
  const inset=ps.map(([x,y,z])=>[x,y,z+.015]);
  c.flourish(id===0?[0xe13511,.31,.29,.47]:id===1?jade:[0x90237c,.32,.25,.48],
    inset,t=>w(t)*.79,t=>w(t)*.46,6,10);
  c.flourish(enamel(id),inset,t=>w(t)*.23,t=>w(t)*.54,4,10);
}

/** Each emblem is readable through its silhouette at map scale. */
export function sealArt(id){
  const c=new Carver(),stone=enamel(id);
  if(id===0){
    // Dawn: phoenix wings curling out from a solar wheel.
    for(const s of [-1,1]){
      for(let j=0;j<5;j++){
        vane(c,id,[[.39*s,-.29,.018*j],[s*(.86+.064*j),-.28+.14*j,.01*j],
          [s*(1.2+.17*j),-.34+.19*j,-.15],[s*(1.49+.19*j),-.3+j*.30,-.32]],.115+.015*j);
      }
      c.flourish(gold,[[s*.23,-.54,.13],[s*.76,-.54,.095],[s*1.12,-.66,.002],
        [s*1.31,-.87,-.02],[s*1.68,-.84,-.05]],t=>.055*(1-t)+.008);
      c.lantern(s*1.68,-.84,-.05,.21,stone);
      c.flourish(gold,[[s*.49,.15,.19],[s*1.16,.61,.13],[s*1.38,.92,.05],
        [s*1.69,.98,-.05],[s*1.68,.82,-.07],[s*1.56,.84,-.07]],t=>.046*(1-t)+.012);
    }
    c.circle(amber,0,0,0,.59,.099,true);
    c.circle(gold,0,0,.055,.62,.044,true);
    c.circle(shine,0,0,.11,.535,.014,true);
    c.jewel(lamp,0,0,0,.421,.421,.29,0,22,6);
    for(let i=0;i<16;i++){
      const a=tau*i/16;
      c.jewel(i%2?lamp:gold,.725*sin(a),.725*cos(a),.12,.054,i%4?.133:.236,.062,-a,5);
    }
    c.jewel(shine,0,0,.277,.094,.26,.066);
    c.jewel(shine,0,0,.277,.26,.094,.066);
  }else if(id===1){
    // Wind: asymmetric crescent with dangling chimes and a compass rose.
    const bow=[],rail=[];
    for(let j=0;j<=58;j++){
      const a=1.15+4.26*j/58;
      bow.push(vec(.98*cos(a),.98*sin(a),0));
      rail.push(vec(1.32*cos(a),1.32*sin(a),0));
    }
    c.sweep(gold,bow,t=>.004+.27*sin(PI*t),t=>.005+.15*sin(PI*t),10);
    c.sweep(jade,bow,t=>.002+.218*sin(PI*t),t=>.004+.175*sin(PI*t),10);
    c.sweep(stone,bow,t=>.08*sin(PI*t),t=>.186*sin(PI*t),8);
    c.sweep(gold,rail,.019,.021);
    for(const side of [-1,1])c.jewel(gold,.18,0,0,.53,.073,.063,side*PI/4);
    c.jewel(shine,.18,0,0,.81,.113,.103);
    c.jewel(shine,.18,0,0,.12,.73,.12);
    c.jewel(stone,.18,0,.02,.26,.35,.26);
    for(let i=0;i<3;i++)c.lantern(-1.17+i*.45,-.53-i*.26,0,.36+.28*(i===1),stone);
    for(let j=0;j<4;j++){
      vane(c,id,[[.49,-.92,-.02],[1.1,-.73+j*.15,.02],[1.4+.12*j,-.55+j*.21,-.05],[1.54+.17*j,-.35+j*.32,-.1]],.12);
    }
  }else{
    // Water: two curving whorls of upward-facing petals, thick tinted glass.
    const n=11;
    for(let i=0;i<n;i++){
      const a=i*tau/n;
      for(let j=0;j<2;j++){
        const k=a+j*PI/n,rad=j?.95:1.65,dx=sin(k)*rad,dz=cos(k)*rad*.73;
        vane(c,id,[[0,-.51,0],[dx*.45,-.58+j*.17,dz*.45],[dx*.76,-.23+j*.4,dz*.76],
          [dx,.1+j*.68,dz]],j?.17:.204);
      }
    }
    c.circle(gold,0,-.537,0,.72,.044);
    c.jewel(shine,0,.27,0,.3,.57,.3,0,9,3);
    c.jewel(stone,0,.44,0,.36,.81,.36);
    c.circle(gold,0,.35,-.24,1.21,.034,true);
    c.circle(stone,0,.35,-.24,1.12,.017,true);
    for(let i=0;i<9;i++){
      const a=(i-4)*.37;
      c.jewel(i%2?gold:shine,1.22*sin(a),.35+1.22*cos(a),-.24,.045,.135,.05,-a);
    }
    for(const s of [-1,1])c.lantern(s*1.21,.35,-.24,.49,stone);
  }
  return c.geometry();
}

export function prayerRing(id,r){
  const c=new Carver(),stone=enamel(id);
  c.circle(gold,0,.044,0,r,.026,false,80);
  c.circle(stone,0,.065,0,r-.12,.019,false,80);
  c.circle(gold,0,.056,0,r*.72,.018,false,72);
  const count=id===3?12:8;
  for(let i=0;i<count;i++){
    const a=i*tau/count;
    const path=[];
    for(let j=0;j<=16;j++){
      const t=j/16, k=a+(t-.5)*tau/count, d=r*(.718+.17*Math.sin(PI*t));
      path.push(vec(d*sin(k),.055,d*cos(k)));
    }
    c.sweep(i%2?gold:stone,path,.014,.014,4,vec(0,1,0));
    const x=sin(a),z=cos(a);
    c.jewel(gold,x*r*.958,.095,z*r*.958,.115,.103,.115,0,5);
    c.jewel(stone,x*r*.958,.2,z*r*.958,.058,.094,.058);
    if(i%2===0){
      c.jewel(dark,x*r,.19,z*r,.143,.226,.143,0,6,2);
      c.circle(gold,x*r,.235,z*r,.153,.021,false,10);
      c.jewel(stone,x*r,.43,z*r,.105,.225,.105,0,8);
    }
  }
  return c.geometry();
}

/** A matched pair of sculpted dragons pursuing the same pearl. The tail,
 * spines and antlers silhouette the arch without intruding into the path. */
export function dragonGate(){
  const c=new Carver();
  for(const s of [-1,1]){
    const path=[[3.3,1.5,.05],[4.3,2.74,.51],[3.73,4.15,.72],[3.5,5.7,.29],
      [2.56,6.38,-.16],[1.67,6.35,.14],[1.31,6.02,.44]].map(([x,y,z])=>vec(s*x,y,z));
    const curve=new T.CatmullRomCurve3(path);
    const spine=curve.getPoints(55);
    const thickness=t=>.035+.306*Math.pow(t,.63);
    c.sweep(body,spine,thickness,thickness,12);
    for(const side of [-1,1]){
      const ridge=spine.map((p,i)=>{
        const t=i/55,off=curve.getTangent(t),r=thickness(t);
        return vec(p.x+off.y*r*.82*side,p.y-off.x*r*.82*side,p.z+.56*r);
      });
      c.sweep(gold,ridge,.031,.032,5);
    }
    for(let i=1;i<29;i++){
      const t=i/29,q=curve.getPoint(t),v=curve.getTangent(t),r=thickness(t);
      const a=Math.atan2(v.y,v.x);
      c.jewel(i%3?gold:shine,q.x,q.y,q.z+r,.095,r*.53,.053,a+.4,5);
      const dx=s*v.y,dy=-s*v.x;
      c.jewel(i%2?jade:gold,q.x+dx*r,q.y+dy*r,q.z,.127,.21*(.3+t),.14,a+s*.4,5);
    }
    // Split tail, suspended lanterns.
    for(let j=0;j<3;j++){
      c.flourish(j===1?gold:jade,[[s*3.7,1.9,.25],[s*3.04,1.27,.11],
        [s*(3.44+.25*j),.86+.25*j,-.09],[s*(4.12+.22*j),.91+.31*j,-.27]],t=>.01+.124*sin(PI*t));
      c.lantern(s*(3.67+.35*j),4.91-j*.18,.29,.76+j*.24,lamp);
    }
    // Golden brow, lacquered snout, fangs and two pairs of swept-back horns.
    c.jewel(jade,s*1.26,5.98,.57,.59,.478,.391,s*.36,14,5);
    c.jewel(gold,s*.94,5.786,.605,.436,.196,.323,s*.3,11,3);
    c.jewel(amber,s*.97,5.494,.605,.337,.109,.234,s*.18,11,3);
    for(const face of [-1,1]){
      c.jewel(shine,s*.74,5.53,.6+face*.19,.054,.142,.056,-s*.29);
      c.jewel(dark,s*1.068,6.037,.57+face*.349,.158,.121,.068,s*.38);
      c.jewel(lamp,s*1.052,6.037,.57+face*.409,.096,.066,.045,s*.38);
      c.flourish(gold,[[s*.81,6.03,.57+face*.32],[s*1.12,6.18,.57+face*.38],
        [s*1.47,6.25,.57+face*.37],[s*1.83,6.59,.57+face*.42]],t=>.128*(1-t)+.007);
      const z=face*.21+.57;
      c.flourish(gold,[[s*1.39,6.27,z],[s*1.67,6.81,z],[s*2.29,7.22,z+.1],[s*2.78,7.6,z+.15]],t=>.132*(1-t)+.008);
      c.flourish(gold,[[s*1.97,7.02,z],[s*2.05,7.46,z],[s*2.31,7.74,z]],t=>.085*(1-t)+.006);
      c.flourish(gold,[[s*.73,5.84,z],[s*1.01,5.32,z+face*.3],[s*1.75,5.08,z+face*.5],
        [s*2.05,5.26,z+face*.7],[s*1.92,5.62,z+face*.76]],t=>.047*(1-t)+.009);
    }
    for(let i=0;i<4;i++){
      c.flourish(i%2?gold:jade,[[s*1.31,5.88+i*.073,.79],[s*1.94,5.53+i*.21,.77],
        [s*2.31,5.25+i*.257,.64],[s*(2.48+i*.14),5.35+i*.32,.48]],t=>.012+.128*sin(PI*t));
    }
  }
  c.circle(gold,0,5.67,.46,.738,.051,true);
  c.circle(jade,0,5.67,.46,.617,.028,true);
  return c.geometry();
}

export function pearl(){
  const c=new Carver();
  c.jewel(lamp,0,0,0,.41,.41,.41,0,20,8);
  c.circle(shine,0,0,0,.471,.029,true);
  c.circle(gold,0,0,0,.54,.032);
  return c.geometry();
}
