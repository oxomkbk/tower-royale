/** Sew in avatar space so trims deform with the original body and skirt.
 * Dimensions use metres, before the character's world scale. */
import * as T from 'three';
import { Tailor, F } from '../render/tailor.js';
import { TR } from '../render/wardrobe.js';

const metal=[.9,.29,.09], enamel=[.28,.34,.08], silk=[.062,.52,.052];
const light=[.21,.22,.85], bright=[.12,.19,1.58];
const V=(...a)=>new T.Vector3(...a), lerp=T.MathUtils.lerp;
const PI=Math.PI, arc=t=>Math.sin(Math.PI*t), flick=t=>Math.sin(2*Math.PI*t);
const prism=new T.OctahedronGeometry(1);
const facet=new T.IcosahedronGeometry(1);
const bead=new T.SphereGeometry(1,7,4);
const band=new T.TorusGeometry(1,.116,5,12);

export const outfits={
  jianchen:{name:'寒碧',base:'#0b3764',fill:'#007b98',gem:'#36fff3',ice:'#dcffff',trim:'#ffda8c',
    motif:F.bamboo,tip:F.wave,span:.211,rise:.115,panels:3,width:.115,len:1.12,split:.39},
  yueying:{name:'月蚀',base:'#291243',fill:'#852f99',gem:'#ff7dd9',ice:'#efdfff',trim:'#ede0ff',
    motif:F.lotus,tip:F.star,span:.162,rise:.143,panels:2,width:.105,len:.94,split:.47},
  lingxiao:{name:'赤麟',base:'#073443',fill:'#008f91',gem:'#ffad48',ice:'#fff0b7',trim:'#ffd261',
    motif:F.dragon,tip:F.scale,span:.239,rise:.092,panels:4,width:.156,len:1.08,split:.33},
  zhuguang:{name:'逐日',base:'#103d33',fill:'#139760',gem:'#ffc337',ice:'#fff9c9',trim:'#ffd681',
    motif:F.feather,tip:F.brocade,span:.202,rise:.128,panels:3,width:.112,len:.84,split:.34},
  zhenyue:{name:'玄武',base:'#192231',fill:'#a34327',gem:'#ff9b42',ice:'#ffe0aa',trim:'#ffc471',
    motif:F.lamellar,tip:F.plate,span:.255,rise:.071,panels:4,width:.17,len:.905,split:.39},
  leisun:{name:'惊蛰',base:'#1d183e',fill:'#5049c8',gem:'#65edff',ice:'#ebeaff',trim:'#dbd2ff',
    motif:F.flame,tip:F.star,span:.19,rise:.157,panels:3,width:.085,len:.79,split:.49}
};

// Three nested cuts form a setting, a dark recess and a luminous gemstone.
// Back plates are turned over, not mirrored through their depth.
function jewel(t,p,w,s,size=1){
  const shape=(g,z,r,h,b,col,pbr)=>t.add(g,p.clone().multiply(TR(0,0,z*size,0,0,0,
    [r*size,h*size,b*size])),w,{col,pbr});
  shape(prism,0,.037,.058,.021,s.trim,metal);
  shape(facet,.011,.026,.038,.014,s.base,enamel);
  shape(prism,.023,.017,.03,.014,s.gem,light);
  shape(prism,.033,.006,.015,.007,s.ice,bright);
}

// Folded lapels cut from the animated torso. Both sides bend independently
// on a twisting lunge. The outer braid follows exactly the same surface.
function yoke(t,s) {
  const n=t.J.neck_01.y, y=t.J.spine_01.y+.055;
  const armor=t.L.top==='armor', moon=t.L.top==='fitted';
  const off=armor?.06:moon?.045:.04;
  for(const sign of [-1,1]){
    const point=(u,v)=>{
      const a=.012+u*1.67;
      const dip=Math.cos(a*.89)**2;
      const top=n-.008-(moon?.034:.021)*dip;
      const depth=(armor?.138:moon?.111:.136)*(.72+.28*dip);
      const arch=(.016+Math.sin(v*PI)*.024)*Math.sin(u*PI);
      return [sign*a,top-v*depth+arch,off+.008*arc(v)+.01*arc(u)];
    };
    const layer=(lo,hi,nv,lift,options)=>t.patch('t',(u,v)=>{
      const pt=point(u,lerp(lo,hi,v));pt[2]+=lift;return pt;
    },{nu:14,nv,flip:sign<0,...options});
    layer(0,1,8,0,{col:s.fill,col2:s.base,lay:armor?F.scale:F.brocade,pbr:enamel});
    layer(.59,.92,3,.004,{col:s.base,lay:F.trim,uvs:[2,1],pbr:silk});
    layer(.57,.61,1,.0065,{col:s.gem,pbr:light});
    for(const v of [0,.94])layer(v,v+.059,1,.005,{col:s.trim,pbr:metal});
    const strand=Array.from({length:10},(_,i)=>{
      const p=point(i/9,.48+.16*arc(i/9));p[2]+=.012;return p;
    });
    t.cord('t',strand,.0035,{rad:4,col:s.trim,pbr:metal});
  }
  const p=t.S.at('t',0,n-.095,off+.021,t.o).p;
  jewel(t,TR(p.x,p.y,p.z,-.07),'spine_03',s,armor?1.16:.9);
  t.ring('t',y,.063,.041,{lay:F.belt,col:s.base,pbr:silk,tilt:-.01,rep:6,nu:36});
  for(const dy of [-.031,.031])
    t.ring('t',y+dy,.0075,.043,{lay:-1,col:s.trim,pbr:metal,tilt:-.01,nu:36,nv:2,bulge:.002});
  for(const sign of [-1,1]){
    const at=t.S.at('t',sign*.91,y-.007,.055,t.o).p;
    jewel(t,TR(at.x,at.y,at.z,0,sign*.91,-sign*.1),'spine_01',s,.78);
  }
}

// Overlapping ridged lamellae wrap the shoulder. Each layer changes length,
// slope and pitch. The inner border stays on the clavicle as the arm swings.
function mantle(t,s,side) {
  const j=t.J.upperarm_l, armor=t.L.top==='armor', bow=t.L.top==='light';
  const foot=j.x-(armor?.032:.025), z=j.z+(armor?.099:.072);
  const high=j.y+(armor?.087:.063);
  const hand=side===1?'l':'r';
  const weight=u=>[['clavicle_'+hand,.89-.33*u],['upperarm_'+hand,.11+.33*u]];
  for(let i=0;i<s.panels;i++){
    const f=i/(s.panels-1), dx=s.span*(.94+.15*arc(f)-.28*f);
    const edge=(u,v,q,lift)=>{
      const r=2*u-1, bulge=arc(v);
      const half=(armor?.104:.078)*(.58+.52*bulge-.547*v);
      const ridge=(1-Math.abs(r))*(.009+.013*bulge);
      q[0]=side*(foot+dx*v+.016*bulge+r*half*.16);
      q[1]=high-.052*i+s.rise*(1-1.67*f)*v+.02*bulge
          -.068*r*r*(1-v)+ridge+lift;
      q[2]=z-.087-.11*v+half*r+.016*f;
    };
    const part=(a,b,lo,hi,lift,col,col2,pbr,lay=-1)=>{
      t.sheet(6,8,(u,v,q)=>edge(lerp(a,b,u),lerp(lo,hi,v),q,lift),
        (u,v)=>weight(lerp(lo,hi,v)),{col,col2,pbr,lay,flip:side<0});
    };
    const plate=t.d.ix.length;
    part(0,1,0,1,0,s.trim,s.trim,metal);
    part(.071,.929,.025,.915,.006,s.base,i%2?s.fill:s.ice,enamel,s.tip);
    if(!i)t.keep(plate);
    part(.453,.547,.164,.816,.009,i%2?s.trim:s.gem,s.ice,light);
    if(bow||!i){
      const q=[];
      edge(.5,.79,q,.009);
      t.add(prism,TR(...q,.16,0,-side*1.1,[.011,.04,.012]),weight(.79),{col:s.gem,pbr:bright});
    }
  }
  const w=weight(.38);
  jewel(t,TR(side*(foot+.052),high-.072,z+.029,.16,side*.42,-side*.25),w,s,armor?1.17:.97);
  jewel(t,TR(side*(foot+.058),high-.079,-.164,-.3,PI-side*.39,side*.37),w,s,.93);
}

// Curved hairpins inlaid on both sides. Their bases lie behind the temples,
// leaving the eyes, brows and masks free at the portrait camera distance.
function comb(t,s,side) {
  const h=t.J.Head, moon=t.L.top==='fitted', bow=t.L.top==='light';
  const base=h.y+(moon?.16:.146), start=moon?.101:.087;
  const w=()=>[['Head',1]];
  if(t.L.weapon==='spear'){
    // The dragon's fluted antlers turn away from the brows before rising.
    const crown=new T.CatmullRomCurve3([[.09,.136,.028],[.119,.163,.011],
      [.162,.205,-.054],[.173,.278,-.092],[.187,.31,-.138]]
      .map(([x,y,z])=>V(x*side,h.y+y,h.z+z)));
    const shape=k=>Math.max(.025,(1-k)**.78*(1+.12*Math.sin(k*27)));
    const antler=t.d.ix.length;
    t.tube(crown.getPoints(16),.026,w,{col:s.trim,pbr:metal,rad:7,taper:shape});
    t.keep(antler);
    t.tube(crown.getPoints(16).map((p,i)=>p.add(V(side*.007,0,.018).multiplyScalar(shape(i/16)))),
      .011,w,{col:s.base,col2:s.fill,pbr:enamel,rad:5,taper:shape});
    const spur=[crown.getPoint(.39),V(side*.194,h.y+.204,h.z-.068),V(side*.222,h.y+.247,h.z-.128)];
    t.tube(new T.CatmullRomCurve3(spur).getPoints(6),.013,w,{col:s.trim,pbr:metal,rad:5,taper:shape});
  }
  for(let i=0;i<(bow?3:2);i++){
    const ray=(u,v,q,relief)=>{
      const a=arc(v), width=(u-.5)*(a+.04)*.035;
      q[0]=side*(start+.054*v+.018*a+width+relief);
      q[1]=base-i*.016+(.077-.036*i)*v+.013*a-width*.43;
      q[2]=h.z+.013-(.18-.012*i)*v+.021*a+relief;
    };
    t.sheet(4,9,(u,v,q)=>ray(u,v,q,0),w,{col:s.trim,pbr:metal});
    t.sheet(2,8,(u,v,q)=>ray(.17+.66*u,.09+.78*v,q,.003),w,
      {col:s.fill,col2:s.gem,pbr:light});
  }
  jewel(t,TR(side*(start+.019),base-.006,h.z+.012,.25,side*.71,-side*.55),'Head',s,.52);
  const length=moon?.144:.108;
  const pts=Array.from({length:9},(_,i)=>{
    const k=i/8;
    return V(side*(start+.04+.049*k),base-.014+.014*k-.047*arc(k),h.z-.089-k*.082);
  });
  t.tube(pts,.0027,w,{col:s.trim,pbr:metal,rad:4});
  const p=pts[4];
  for(let k=1;k<=3;k++){
    const l=k*length*.094;
    t.add(k===3?prism:bead,TR(p.x,p.y-l,p.z,0,0,0,k===3?[.008,.017,.008]:.0045),
      'Head',{col:k===1?s.trim:s.gem,pbr:k===1?metal:light});
  }
}

// Six existing sword bones orbit independently of the cape. A bright fuller
// with a ferrule on each grip separates polished steel from the white silk.
function scabbards(t,s){
  t.orbAt=0;
  for(let i=0;i<6;i++) {
    const w=[[i,1]];
    const color=i===2||i===3?s.ice:s.gem;
    t.add(band,TR(0,-.088,-.015,0,0,0,[.03,.033,.021]),w,{col:s.trim,pbr:metal});
    t.add(prism,TR(0,-.089,-.021,0,0,0,[.019,.034,.012]),w,{col:color,pbr:bright});
    t.add(prism,TR(0,.082,0,0,0,0,[.018,.038,.018]),w,{col:s.trim,pbr:metal});
    t.add(facet,TR(0,.088,-.012,0,0,0,.014),w,{col:s.gem,pbr:light});
    for(const sign of [-1,1]){
      t.add(prism,TR(sign*.039,-.076,-.011,.09,0,sign*.94,[.011,.04,.008]),w,{col:s.trim,pbr:metal});
    }
    t.add(prism,TR(0,-.413,-.016,0,0,0,[.011,.32,.006]),w,{col:color,pbr:light});
  }
}

// The original skirt has dedicated simulated bones. Reuse its exact weights
// under the shaped front panels rather than running a second skirt solver.
function tabard(t,m,s) {
  const skirt=m.a.chains.filter(o=>o.type==='skirt');
  if(skirt.length!==8)return;
  const armor=t.L.top==='armor', moon=t.L.top==='fitted', robe=t.L.top==='robe';
  const sk=t.L.sk, y=t.J.spine_01.y+.06-(robe?0:moon?.02:.01);
  const k=t.skirtRig(y,sk.len,sk.flare*(armor?.75:1));
  k.ch=skirt;
  t.chains.length=0;
  // This panel separates when the leg comes up. Its short side stays clear
  // of the forward knee, and only the trailing edge reaches the hem.
  for(const side of [-1,1]){
    const long=side===1;
    const span=armor?.52:moon?.32:.45;
    const len=sk.len*(robe?.83:armor?.61:moon?.48:.71)*(long?1:.86);
    const center=armor?.72:moon?1.02:.745;
    const angle=(u,v)=>side*(center+u*span+.058*Math.sin(v*PI)-.094*v);
    const point=(u,v,q,lift)=>{
      const a=angle(u,v);
      const drape=len+(u-.5)*(armor?.071:.15);
      const p=k.pos(a,y-v*drape,(armor?.059:.046)+.012*arc(u)+lift,1);
      q[0]=p.x;q[1]=p.y;q[2]=p.z;
    };
    const applique=(a,b,lo,hi,lift,nu,nv,opts)=>t.sheet(nu,nv,
      (u,v,q)=>point(lerp(a,b,u),lerp(lo,hi,v),q,lift),
      (u,v,x,y)=>k.w(angle(lerp(a,b,u),lerp(lo,hi,v)),y),
      {flip:side<0,...opts});
    applique(0,1,0,1,0,7,13,{col:s.base,col2:s.fill,lay:s.motif,pbr:silk,uvs:[1,2]});
    for(const i of [0,.924])
      applique(i,i+.076,0,1,.003,1,13,{col:s.trim,pbr:metal});
    applique(.077,.923,.746,.928,.003,6,3,{col:s.fill,col2:s.base,lay:F.trim,pbr:enamel});
    applique(.077,.923,.928,.962,.004,6,1,{col:s.gem,pbr:light});
  }
}

// The over-the-shoulder view sees the back of the costume for most of a
// match. Sew a different folded profile on each mantle, with the outer
// points weighted to the first two simulated silk links. The gilded rim,
// recessed inlay and raised spine share their vertices' exact skin weights.
function crest(t,s,side,chain) {
  const {weapon}=t.L;
  const moon=weapon==='daggers',bow=weapon==='bow',dragon=weapon==='spear';
  const origin=chain.pts[0],count=bow?5:dragon?4:moon?2:3;
  for(let i=0;i<count;i++){
    const q=i/(count-1);
    const span=moon?.295-.063*q:bow?.38-.112*q:dragon?.33-.11*q:.187-.044*q;
    const rise=moon?.224-.42*q:bow?.215-.392*q:dragon?.148-.318*q:.064-.224*q;
    const width=moon?.065:dragon?.083:bow?.061:.043;
    const back=moon?.154:bow?.118:dragon?.108:.085;
    const at=(u,v,p,lift)=>{
      const wave=arc(v),taper=Math.pow(Math.max(.0001,wave),dragon?.45:.84);
      const hook=moon?(.118*wave):bow?-.032*wave:.021*wave;
      const r=(2*u-1)*width*(.58+.43*v)*taper;
      p[0]=origin.x+side*(-.067+v*span+hook-r*rise*.84);
      p[1]=origin.y+.058-.178*q+rise*v+r+
        (moon?(.067*(2*q-1)):dragon?.044:.074)*wave;
      p[2]=origin.z-.048-.065*q-v*back-.048*wave+.28*r-lift-
        .019*taper*(1-Math.abs(2*u-1));
    };
    const weight=(u,v)=>{
      const loose=v*v*(bow?.44:moon?.32:.22);
      return [['spine_03',1-loose],...t.cw(chain,1.38*v,loose)];
    };
    const layer=(a,b,c,d,h,n,opts)=>t.sheet(n,10,(u,v,p)=>at(lerp(a,b,u),lerp(c,d,v),p,h),
      (u,v)=>weight(u,lerp(c,d,v)),{flip:side>0,...opts});
    const plume=t.d.ix.length;
    layer(0,1,0,1,0,4,{col:s.trim,col2:s.ice,pbr:metal});
    layer(.067,.933,.022,.94,.003,4,{col:s.base,col2:i%2?s.fill:s.base,pbr:enamel,lay:s.tip});
    if(!i||i===count-1)t.keep(plume);
    layer(.445,.555,.12,.87,.007,2,{col:s.fill,col2:s.gem,pbr:light});
    if(bow||dragon)for(let k=1;k<4;k++){
      const v=.24+.144*k,points=[];
      for(let n=0;n<=4;n++){
        const p=[];
        at(.5+n*.09,v+.024*n,p,.007);
        points.push(V(...p));
      }
      t.tube(points,.0027,j=>weight(.5,v+.024*j),{rad:4,col:s.trim,pbr:metal});
    }
  }
  const clasp=TR(origin.x-side*.041,origin.y-.025,origin.z-.127,.12,PI-.37*side,-.2*side);
  t.add(band,clasp.clone().multiply(TR(0,0,0,0,0,0,[.075,.097,.069])),'spine_03',{col:s.trim,pbr:metal});
  jewel(t,clasp,'spine_03',s,1.36);
  // Double suspended braid joining the clavicle clasp to the spine.
  for(let i=0;i<2;i++){
    const pts=[];
    for(let j=0;j<=14;j++){
      const v=j/14;
      pts.push(V((origin.x-side*.041)*(1-v),origin.y-.08-(.084+.042*i)*arc(v)-.051*v,
        origin.z-.112-.027*arc(v)-.02*v));
    }
    t.tube(pts,.0044,()=>[['spine_03',1]],{rad:4,col:i?s.gem:s.trim,pbr:i?light:metal});
  }
}

// Split greaves remain clear of the ankle and kneecap while bending.
function greave(t,s,side){
  const name=side===1?'ll':'lr',knee=t.J.calf_l.y,heel=t.J.foot_l.y;
  const armor=t.L.top==='armor',length=knee-heel;
  for(let i=0;i<(armor?3:2);i++){
    const top=knee-length*(.12+i*.22);
    t.plate(name,-1.4,1.4,top,top-length*.265,.031-.002*i,{
      top:u=>.04*arc(u),bot:u=>-.047*arc(u),nu:10,nv:5,bulge:.018,
      col:i?s.base:s.fill,lay:s.tip,pbr:enamel,rim:.0043,rimc:s.trim
    });
  }
  for(const h of [.235,.78]){
    const y=knee-length*h;
    t.ring(name,y,.033,.022,{nu:18,nv:3,col:s.base,pbr:silk,lay:F.belt});
    t.ring(name,y-.014,.006,.024,{nu:18,nv:2,col:s.trim,pbr:metal,lay:-1});
  }
}

// Streamers are bound to two extra chains, not to the swinging wrists. Each
// has a root clasp, embroidered border, narrow luminous piping and a fishtail.
function pennant(t,s,side){
  const armor=t.L.top==='armor', moon=t.L.top==='fitted', bow=t.L.top==='light';
  const j=t.J.upperarm_l;
  const span=s.split*(side>0?1:.94);
  const drop=s.len*(side>0||armor?1:moon?.63:.86);
  const root=j.x+.017, shoulder=j.y+.015;
  const x=v=>side*(root+span*(.89*v+.28*arc(v))+.04*flick(v));
  const y=v=>shoulder-drop*v;
  const z=v=>-.155-.32*v-.11*arc(v)-.058*flick(v);
  const seg=7;
  const chain=t.chain('spine_03',Array.from({length:seg+1},(_,i)=>{
    const v=i/seg;
    return V(x(v),y(v),z(v));
  }),{type:'cape'});
  crest(t,s,side,chain);
  const point=(u,v,q,lift)=>{
    const wave=(u-.5)*2;
    const width=s.width*(.82+.15*arc(v)+.14*arc(3*v));
    const twist=.4*flick(v)-.26;
    const offset=(u-.5)*width;
    q[0]=x(v)+side*offset*Math.cos(twist);
    q[1]=y(v)+(.5-Math.abs(wave))*(moon?.102:.068)*v**5;
    q[2]=z(v)-lift+.011*Math.cos(PI*wave)+offset*Math.sin(twist);
  };
  const binding=v=>{
    const bias=Math.max(0,1-10*v);
    const w=t.cw(chain,v*seg,1-bias);
    if(bias)w.push(['spine_03',bias]);
    return w;
  };
  const sew=(u0,u1,v0,v1,lift,n,m,o)=>t.sheet(n,m,
    (u,v,q)=>point(lerp(u0,u1,u),lerp(v0,v1,v),q,lift),
    (u,v)=>binding(lerp(v0,v1,v)),{flip:side>0,...o});
  const fill=t.L.weapon==='spear'?'#b93829':t.L.weapon==='daggers'?'#ae348f':s.fill;
  const tip=armor?'#f4822b':bow?'#6adeaa':s.gem;
  const edge=t.d.ix.length;
  sew(0,1,0,1,0,7,24,{col:s.base,col2:fill,lay:s.motif,pbr:silk,uvs:[1,4]});
  for(const k of [0,.933])
    sew(k,k+.067,0,1,.003,1,24,{col:s.trim,pbr:metal});
  t.keep(edge);
  sew(.104,.172,.08,.96,.003,1,22,{col:fill,col2:tip,pbr:light});
  sew(.18,.931,.72,.932,.005,6,5,{col:fill,col2:s.base,lay:s.tip,pbr:enamel});
  sew(.18,.931,.932,.959,.006,6,1,{col:tip,pbr:light});
}

// The different outer contours remain legible from behind and in silhouette.
// Build the fittings into the skinned outfit, without separate Mesh children.
const shaft=new T.CylinderGeometry(1,1,1,8);
const disk=new T.CylinderGeometry(1,.86,1,8).rotateX(PI/2);
function badge(t,s){
  const {weapon}=t.L;
  const y=t.J.spine_03.y+.019, z=weapon==='hammer'?-.275:-.248;
  const root=TR(0,y,z,.095);
  const mount=(g,x,h,b,rz,scale,col,pbr=metal)=>
    t.add(g,root.clone().multiply(TR(x,h,b,0,0,rz,scale)),'spine_03',{col,pbr});
  const arm=(a,b,width,colour,pbr)=>{
    const [x,y]=a,dx=b[0]-x,dy=b[1]-y;
    mount(shaft,x+dx*.5,y+dy*.5,-.039,Math.atan2(-dx,dy),[width,Math.hypot(dx,dy),width],colour,pbr);
  };
  const start=t.d.ix.length;
  if(weapon==='bow'){
    // Angled quiver with a flared mouth, ferrules and staggered fletching.
    const frame=root.clone().multiply(TR(.032,-.022,-.017,0,0,-.55));
    const set=(g,x,h,b,r,scale,col,pbr=metal)=>
      t.add(g,frame.clone().multiply(TR(x,h,b,0,0,r,scale)),'spine_03',{col,pbr});
    set(shaft,0,0,0,0,[.079,.518,.071],s.base,enamel);
    for(const h of [-.253,-.181,.17,.251])set(shaft,0,h,0,0,[.085,.021,.077],s.trim);
    for(let i=-2;i<=2;i++){
      const x=i*.027,h=.411+.041*Math.cos(2.6*i),r=-i*.088;
      set(shaft,x,.338,-.014,r,[.005,h-.19,.005],s.trim);
      for(const side of [-1,1])set(prism,x+(side+i)*.01,h,-.014,r-.21*side,[.009,.054,.008],
        side>0?s.gem:s.ice,side>0?light:enamel);
    }
  }else if(weapon==='hammer'){
    for(const [r,d,c,p] of [[.25,0,s.trim,metal],[.229,-.012,s.base,enamel],[.166,-.03,s.fill,enamel],[.123,-.041,s.trim,metal]]){
      mount(disk,0,0,d,PI/8,[r,r*1.15,.037],c,p);
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4;
      mount(facet,.199*Math.sin(a),.229*Math.cos(a),-.038,0,.018,s.trim);
    }
  }else if(weapon==='crossbow'){
    for(const sign of [-1,1])for(let j=0;j<2;j++){
      const points=[[0,-.21],[sign*(.23-.064*j),.035],[sign*(.123-.051*j),.04],[sign*(.319-.094*j),.352-.107*j]];
      for(let i=1;i<4;i++)arm(points[i-1],points[i],j?.009:.021,j?s.gem:s.trim,j?light:metal);
    }
  }else if(weapon==='daggers'){
    // Twin hammered crescents, broad at the shoulder and knife-thin at the tips.
    for(const sign of [-1,1])for(const inset of [false,true]){
      t.sheet(4,18,(u,v,p)=>{
        const a=(v-.5)*4.29,w=1-2*u,r=.178+w*(inset?.026:.039)*arc(v);
        p[0]=sign*(.042+r*Math.cos(a));
        p[1]=y+r*Math.sin(a)*1.42;
        p[2]=z-.018-.055*arc(v)+.024*Math.abs(w)-(inset?.013:0);
      },()=>[['spine_03',1]],{col:inset?s.fill:s.trim,col2:inset?s.gem:s.ice,pbr:inset?light:metal,flip:sign<0});
    }
  }else if(weapon==='spear'){
    // Stepped dorsal scales and the two flared sides of a dragon mask.
    for(let i=0;i<4;i++)mount(prism,0,-.052-.071*i,-.062+.008*i,0,
      [.108-.018*i,.153-.017*i,.05],i%2?s.fill:s.trim,i%2?enamel:metal);
    for(const side of [-1,1])for(let i=0;i<3;i++){
      mount(prism,side*(.117+.028*i),.112-.065*i,-.036,-side*(.56+.31*i),
        [.046,.153-.014*i,.033],i===1?s.gem:s.trim,i===1?light:metal);
    }
  }else{
    // Jade sword guard. The six scabbards pass behind this fitting.
    for(const sign of [-1,1]){
      arm([0,-.16],[.189*sign,.038],.012,s.trim,metal);
      arm([0,.165],[.189*sign,.038],.012,s.trim,metal);
      mount(prism,.16*sign,.051,0,-sign*.81,[.032,.121,.027],s.gem,light);
    }
    mount(prism,0,-.091,-.022,0,[.054,.243,.031],s.fill,enamel);
  }
  mount(disk,0,0,-.076,PI/8,[.092,.101,.027],s.base,enamel);
  mount(band,0,0,-.091,0,[.087,.095,.071],s.trim);
  mount(prism,0,0,-.112,0,[.051,.084,.047],s.gem,light);
  t.keep(start);
  for(let i=0;i<8;i++){
    const a=PI*.25*i;
    mount(prism,.079*Math.cos(a),.086*Math.sin(a),-.107,a,[.013,.007,.009],i%2?s.ice:s.trim,i%2?bright:metal);
  }
}

function bracer(t,s,side){
  const joint=side>0?'al':'ar',hand=t.J.hand_l.x;
  const heavy=t.L.top==='armor',raise=heavy?.041:.024;
  for(let i=0;i<(heavy?3:2);i++){
    const x=hand-.078-.056*i;
    t.plate(joint,-1.52,1.52,x+.044,x-.042,raise+.003*i,{
      top:u=>.017*arc(u),bot:u=>-.029*arc(u),nu:9,nv:4,bulge:.012,
      col:i?s.fill:s.base,lay:s.tip,pbr:enamel,rim:.0036,rimc:s.trim
    });
  }
  t.ring(joint,hand-.042,.008,raise+.004,{nu:14,nv:2,col:s.gem,pbr:light,lay:-1});
}

export function cut(m,s) {
  const t=new Tailor(m.a.av,m.L,m.P);
  const medium=[];
  t.keep=start=>{for(let i=start;i<t.d.ix.length;i++)medium.push(t.d.ix[i])};
  badge(t,s);
  yoke(t,s);
  tabard(t,m,s);
  if(m.L.orb==='swords')scabbards(t,s);
  for(const side of [-1,1]){
    mantle(t,s,side);
    comb(t,s,side);
    greave(t,s,side);
    bracer(t,s,side);
  }
  // Geometry below uses additional bones after the base outfit and hair.
  t.nb=m.skel.bones.length;
  for(const side of [-1,1])pennant(t,s,side);
  const geometry=t.build(),outline=new T.BufferGeometry();
  for(const [name,buffer] of Object.entries(geometry.attributes))outline.setAttribute(name,buffer);
  outline.setIndex(medium);
  return {geometry,outline,chains:t.chains};
}
