/** 烬霄. Geometry authored in local joints, in metres. A single indexed mesh
 * per moving part shares the same gold, lacquer, horn and ember shader. */
import * as T from 'three';

const TAU = Math.PI * 2, V = (x,y,z)=>new T.Vector3(x,y,z);
const onyx = [0x19162a,.31,.44,.07], black = [0x190e19,.12,.57,.01];
const skin = [0x612334,.34,.37,.11], hide = [0xa9232f,.26,.43,.13];
const scale = [0xd64331,.48,.35,.11], copper = [0x9d4620,.62,.33,.08];
const gold = [0xfbaf42,.67,.23,.23], ivory = [0xffe0ac,.28,.35,.24];
const flame = [0xff5819,.1,.25,1.86], sun = [0xffc751,.12,.25,2.25];
const heat = [0xff290d,.14,.26,.66], wine = [0x52091e,.15,.48,.21];
const colors = new Map();
const rgb = s=>{
  if(!colors.has(s))colors.set(s,new T.Color(s[0]));
  return colors.get(s);
};
const axis = V(0,0,1);
const mix = (a,b,t)=>a+(b-a)*t;
function offset(v,vector,scale){return v.clone().addScaledVector(vector,scale)}
class Body {
  pos=[];rgb=[];finish=[];index=[];
  v(p,a,b=a,k=0){
    const u=rgb(a),v=rgb(b);
    this.pos.push(p.x,p.y,p.z);
    this.rgb.push(mix(u.r,v.r,k),mix(u.g,v.g,k),mix(u.b,v.b,k));
    for(let i=1;i<4;i++)this.finish.push(mix(a[i],b[i],k));
    return this.pos.length/3-1;
  }
  grid(m,n,point,wrap=true){
    const count=wrap?n:n+1;
    for(let i=0;i<=m;i++)for(let j=0;j<count;j++){
      const q=point(i/m,j/n,i,j);
      if(i===0||(!wrap&&j===n))continue;
      const b=q+(j+1)%count-j;
      this.index.push(q-count,b-count,q,b-count,b,q);
    }
  }
  // Variable aspect sweeps. The broad axis is projected normal to the spine
  // so tapered plates, tusks and ridges follow the same curved centreline.
  plume(path,r,a,b=a,flat=1,N=7,W=8,normal=axis){
    const curve = new T.CatmullRomCurve3(path.map(p=>V(...p)));
    let center, x, y, radius;
    this.grid(N,W,(s,h,i,j)=>{
      if(!j){
        center=curve.getPoint(s);
        const t=curve.getTangent(s);
        x=t.clone().cross(normal);
        if(x.lengthSq()<1e-5)x.crossVectors(t,V(1,0,0));
        x.normalize();y=t.cross(x);
        radius=typeof r==='function'?r(s):r*(1-.994*s**1.28);
      }
      const p=offset(center,x,radius*Math.cos(TAU*h)).addScaledVector(y,radius*flat*Math.sin(TAU*h));
      return this.v(p,a,b,s*s);
    });
    return this;
  }
  orb(p,dim,a,b=a,tilt=0,yaw=0,N=12){
    const pos=V(...p),q=new T.Quaternion().setFromEuler(new T.Euler(0,yaw,tilt,'YXZ'));
    this.grid(8,N,(s,h)=>{
      const r=Math.sin(Math.PI*s);
      const v=V(dim[0]*r*Math.cos(TAU*h),dim[1]*Math.cos(Math.PI*s),dim[2]*r*Math.sin(TAU*h));
      return this.v(v.applyQuaternion(q).add(pos),a,b,1-s);
    });
    return this;
  }
  // Rings of varying elevation, half-width and height from tail to muzzle.
  loft(rings,palette,N=20){
    this.grid(rings.length-1,N,(s,u,i)=>{
      const [z,y,w,h]=rings[i],a=u*TAU;
      return this.v(V(w*Math.cos(a),y+h*Math.sin(a),z),...palette(Math.sin(a),s));
    });
  }
  mesh(mat){
    const g=new T.BufferGeometry();
    for(const [name,field] of [['position',this.pos],['color',this.rgb],['finish',this.finish]])
      g.setAttribute(name,new T.Float32BufferAttribute(field,3));
    g.setIndex(this.index);g.computeVertexNormals();
    const m=new T.Mesh(g,mat);
    m.castShadow=m.receiveShadow=true;
    return m;
  }
}

export function wyrmMaterial(){
  const m=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,envMapIntensity:1.46});
  const state=m.userData.state={value:new T.Vector4()};
  m.onBeforeCompile=s=>{
    s.uniforms.wyrm=state;
    s.vertexShader=s.vertexShader
      .replace('#include <common>','#include <common>\nattribute vec3 finish;varying vec3 scaleData,rest;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nscaleData=finish;rest=position;');
    s.fragmentShader=s.fragmentShader
      .replace('#include <common>','#include <common>\nuniform vec4 wyrm; varying vec3 scaleData,rest;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=scaleData.x;')
      .replace('#include <roughnessmap_fragment>',`
        float d=length(vViewPosition);
        // Reveal the player when a wing crosses the small near-camera volume.
        float noise=fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))*47.1821);
        if (d<1.5 && noise>smoothstep(.62,1.5,d)) discard;
        float veins=sin(rest.x*45.+sin(rest.z*33.))*cos(rest.y*51.+rest.z*8.);
        float roughnessFactor=scaleData.y+.045*veins;
        diffuseColor.rgb*=1.+.07*veins;
      `)
      .replace('#include <emissivemap_fragment>',`
        float wave=sin(rest.z*7. + rest.x*3. - 5.*wyrm.w);
        vec3 hot=mix(vColor.rgb,vec3(1.,.15,.017),.19*wyrm.z);
        totalEmissiveRadiance=hot*scaleData.z*(.93+.15*wave+wyrm.x*.65+wyrm.z*.45)
          +vec3(1.,.12,.014)*(.08*wyrm.z+.05*wyrm.x)*(1.+wave)
          +vec3(1.,.74,.34)*wyrm.y;
      `);
  };
  return m;
}

function head(mat){
  const f=new Body();
  f.loft([[-.88,0,.06,.05],[-.6,.06,.61,.56],[-.23,.04,.78,.67],[.14,.06,.81,.64],
    [.4,.015,.69,.55],[.61,-.03,.55,.4],[.88,-.074,.44,.29],[1.05,-.1,.43,.28],
    [1.23,-.086,.4,.25],[1.36,-.09,.34,.2],[1.39,-.1,.015,.02]],(y,s)=>[skin,s<.8?hide:onyx,.57+.31*y]);
  // Central crown and nose shield
  f.plume([[0,.1,.99],[0,.55,.39],[0,.77,-.19],[0,1.07,-.54]],.25,gold,ivory,.43);
  f.orb([0,.51,.48],[.137,.21,.15],copper,gold);
  f.orb([0,.51,.553],[.096,.172,.098],flame,sun);
  f.orb([0,-.334,.69],[.41,.1,.6],black,wine);
  for(const x of [-1,1]){
    const path=points=>points.map(([a,b,c])=>[x*a,b,c]);
    f.orb([x*.211,.044,1.261],[.104,.061,.166],black,onyx,x*.31,x*.29);
    f.plume(path([[.031,.157,1.05],[.105,.159,1.213],[.248,.151,1.282],[.418,.042,1.121]]),s=>.039*(1-.51*s),copper,gold);
    f.plume(path([[0,-.271,1.39],[.295,-.19,1.371],[.433,-.13,1.044],[.461,-.215,.749]]),.044,gold,ivory);
    // Recessed sockets, lids and luminous split irises
    f.orb([x*.49,.215,.47],[.34,.194,.205],black,onyx,.46*x,.42*x);
    f.orb([x*.504,.187,.55],[.252,.103,.177],flame,sun,.44*x,.42*x);
    f.orb([x*.522,.18,.722],[.033,.107,.042],black,black,-x*.13,.29*x);
    f.orb([x*.553,.232,.741],[.027,.028,.018],sun,ivory);
    f.plume(path([[.184,.191,.875],[.48,.35,.674],[.79,.5,.31],[1.22,.672,-.34]]),.143,copper,gold,.72,14);
    f.plume(path([[.24,.224,.942],[.49,.4,.719],[.79,.552,.39],[1.09,.74,-.19]]),.052,gold,ivory,.7,12);
    f.plume(path([[.21,-.19,1.28],[.51,-.12,.79],[.76,.014,.377],[.96,.201,.172]]),.09,gold,flame,.57,13);
    // Swept, forked antlers, bevelled bronze roots, flame-lit inlays.
    f.orb([x*.47,.51,-.18],[.29,.251,.36],onyx,gold);
    const horn=path([[.47,.45,-.12],[.71,.91,-.46],[1.04,1.12,-.89],[1.24,1.45,-1.1],[1.33,1.85,-1.01]]);
    f.plume(horn,.236,copper,ivory,1,21,11);
    f.plume(path([[.46,.49,.08],[.71,.92,-.29],[1.06,1.13,-.78],[1.24,1.45,-1.04],[1.33,1.85,-1.01]]),.055,flame,sun,1,17,6);
    f.plume(path([[.92,1.023,-.69],[.86,1.36,-.67],[.92,1.64,-.75]]),.124,gold,ivory,1,11);
    f.plume(path([[.71,.91,-.46],[1.15,.94,-.56],[1.55,1.19,-.58]]),.1,copper,gold);
    // Flared mane, cheek armour and paired whiskers.
    for(let i=0;i<9;i++){
      const y=.47-i*.114,a=Math.cos(i*.81),w=1.43+.28*a;
      f.plume(path([[.5,y,-.01],[1,y*1.35+.13,-.52],[w,y*1.65+.19,-.97],[w+.12,y*2.2+.29,-1.62]]),
        .249,i%2?skin:hide,i%3?scale:flame,.49,9,7);
      f.plume(path([[.47,y,.241],[.74,y+.08,.17],[.99,y*1.48+.17,-.05],[w-.03,y*1.78+.24,-.49]]),
        .118,i%2?hide:onyx,i%3?gold:ivory,.56,7,7);
    }
    f.plume(path([[.29,-.076,1.27],[.79,-.026,1.41],[1.25,-.224,1.36],[1.78,-.511,.92],[2.32,-.36,.48],[2.6,.16,-.2]]),
      .056,gold,sun,1,32,7);
    for(let i=0;i<5;i++){
      const z=1.17-i*.168,w=.298+i*.045;
      f.plume(path([[w,-.211,z],[w+.061,-.363,z],[w+.021,-(i===1?.753:.495),z-.051]]),i===1?.105:.066,ivory,ivory);
    }
  }
  return f.mesh(mat);
}

function jaw(mat){
  const f=new Body();
  f.loft([[-.46,.08,.01,.01],[-.06,.019,.6,.235],[.32,-.04,.53,.173],[.93,-.039,.39,.13],
    [1.16,.04,.34,.118],[1.25,.04,.136,.098],[1.26,.04,.01,.01]],y=>[gold,y>.3?black:ivory,.76]);
  f.orb([0,.054,.591],[.308,.077,.527],wine,flame);
  for(let i=-2;i<=2;i++){
    const x=i*.115,z=1.04-.044*Math.abs(i);
    f.plume([[x,-.01,z],[x*1.29,-.32,z-.023],[x*2.22,-.864+.121*Math.abs(i),z-.353]],.084,skin,i%2?scale:gold);
  }
  for(const x of [-1,1])for(let i=0;i<4;i++){
    const z=.397+i*.179,r=x*(.459-i*.047);
    f.plume([[r,.011,z],[r,.12,z],[r-.017*x,.26,z+.017]],.062,ivory,ivory);
  }
  return f.mesh(mat);
}

function thorax(mat){
  const f=new Body();
  f.loft([[-2.24,.03,.04,.04],[-1.88,.001,.58,.56],[-1.42,-.013,.853,.768],[-.88,-.052,.99,.841],
    [-.2,-.005,1.135,1.03],[.188,.021,1.119,1.106],[.62,.053,.928,.95],[1.012,.135,.595,.703],[1.216,.098,.044,.122]],
    (y)=>[onyx,skin,.53+.42*y],24);
  f.orb([0,.652,.291],[.832,.923,.785],wine,hide);
  for(let i=0;i<8;i++){
    const z=-1.78+.287*i,h=.63+.058*i;
    f.plume([[0,h-.1,z],[0,h+.19,z-.142],[0,h+.52,z-.57]],.195,scale,gold,.36,6,6,V(1,0,0));
  }
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const a=i*.249,y=.72-.25*i;
      f.plume([[0,y-.32,1.22-a*.127],[s*.67,y-.17,1.009],[s*.992,y,.562],[s*1.23,y+.052,.044]],
        .207,i%2?skin:hide,i%2?gold:scale,.53,11);
      f.plume([[0,y-.48,1.23-a*.166],[s*.66,y-.291,1.057],[s*1.019,y-.067,.62],[s*1.26,y,.009]],
        .046,gold,ivory,1,11,6);
    }
    for(let j=0;j<4;j++)for(let i=0;i<6;i++){
      const y=.6-j*.316,z=.06-i*.294-j%2*.148,w=1.08-Math.abs(y)*.222-i*.061;
      f.plume([[s*(w-.22),y,z+.19],[s*w,y,z],[s*(w+.038),y+.068,z-.336]],
        .242,j%2?scale:skin,i%2?gold:hide,.55,5,6,V(1,0,0));
    }
  }
  f.orb([0,-.174,1.102],[.324,.39,.182],copper,gold);
  f.orb([0,-.161,1.234],[.205,.299,.113],flame,sun);
  return f.mesh(mat);
}

function leg(mat){
  const f=new Body();
  f.plume([[0,.08,0],[.401,-.32,-.16],[.453,-.711,.13],[.429,-1.019,.522]],s=>.401-.188*s,hide,onyx,1,14,10);
  f.orb([.385,-.974,.54],[.364,.238,.337],onyx,scale);
  for(let i=-1;i<3;i++){
    const x=.33+i*.174;
    f.plume([[x,-.953,.61],[x*1.09,-1,1.04-Math.abs(i)*.07],[x*1.23,-1.36,1.14-.088*Math.abs(i)]],.125,gold,ivory,1,9);
  }
  for(let i=0;i<3;i++)
    f.plume([[.204,.04-i*.195,.243],[.543,.06-i*.19,.122],[.821,.362-i*.23,-.321]],.166,i===1?scale:gold,ivory,.47,8);
  return f.mesh(mat);
}

function wing(mat){
  const f=new Body(),wrist=[1.7,1.288,.13],tips=[[5.52,1.521,-1.841],[5.031,.521,-2.31],[4.09,-.32,-2.61],[2.99,-.926,-2.8],[1.87,-1.04,-2.53],[.43,-.622,-1.92],[-.52,-.48,-1.28]];
  // Each web hangs between two curved finger bones. The scalloped trailing
  // edges, contrasting piping and fan of secondary vanes read from below.
  const panel=(i,s,t)=>{
    const a=tips[i],b=tips[i+1],f=Math.sin(t*Math.PI),r=Math.sin(Math.PI*s);
    const v=s*(1-.099*f*s**3),lerp=(k)=>mix(wrist[k],mix(a[k],b[k],t),v);
    return V(lerp(0),lerp(1)+.24*r-.09*f*r,lerp(2)+r*(.309+.197*f));
  };
  for(let i=0;i<tips.length-1;i++){
    f.grid(14,8,(s,t)=>{
      const edge=Math.abs(t-.5)*2;
      const q=panel(i,s,t);
      return s>.92?f.v(q,hide,flame,.34+.56*edge):f.v(q,wine,hide,.12+.41*s+.29*edge+.13*Math.cos(s*11+t*5));
    },false);
    const list=(t)=>[0,.3,.59,.8,1].map(s=>panel(i,s,t).toArray());
    f.plume(list(0),i===0?.127:.063,i?copper:gold,ivory,1,18);
    if(i===tips.length-2)f.plume(list(1),.06,copper,gold,1,14);
    for(const u of [.25,.48,.75])f.plume(list(u),.025,skin,flame,1,13,5);
    for(const s of [.922,.99]){
      f.plume([0,.25,.5,.75,1].map(t=>panel(i,s,t).toArray()),()=>s>.96?.018:.012,gold,flame,1,10,5);
    }
  }
  f.plume([[0,0,0],[.724,.32,.134],wrist,[2.23,1.75,.17],[2.424,2.15,.561]],.229,skin,gold,1,20,10);
  f.orb(wrist,[.274,.258,.283],copper,gold);
  f.orb([1.7,1.285,.379],[.131,.167,.068],flame,sun);
  for(let i=0;i<3;i++){
    const r=.225+i*.023;
    f.plume([[1.72,1.3,.315],[1.92+r,1.25-i*.21,.082],[2.71+r-i*.143,1.28-i*.351,-.28]],.057,copper,ivory);
  }
  for(let i=0;i<11;i++){
    const q=i/10;
    f.plume([[1.12+.73*q,.71+.65*q,.261],[1.58+1.08*q,.654+.735*q,-.021],[2.145+1.52*q,.428+1.28*q,-.67]],
      .141,i%2?skin:hide,i%3?gold:flame,.49,8,6);
  }
  return f.mesh(mat);
}

function tail(mat){
  const f=new Body();
  f.plume([[0,0,.16],[0,.016,-.426],[0,.048,-1.17]],s=>.548-.128*s,skin,onyx,1,6,10);
  f.plume([[0,.42,-.411],[0,.61,-.61],[0,.933,-1.13]],.196,scale,gold,.5,7,7,V(1,0,0));
  for(const x of [-1,1]){
    f.plume([[x*.37,.27,-.07],[x*.48,.092,-.45],[x*.377,-.198,-.717]],()=>.039,copper,flame);
  }
  return f.mesh(mat);
}
function plumeTail(mat){
  const f=new Body();
  f.orb([0,0,-.95],[.48,.48,.45],copper,gold);
  for(let k=-3;k<=3;k++){
    const a=Math.abs(k);
    f.plume([[k*.071,.14,-1.05],[k*.223,.286,-1.924],[k*.367,.13,-2.9+a*.235],[k*.438,.63,-3.917+a*.568]],.275,k%2?hide:scale,k%2?gold:flame,.45,11,7,V(0,1,0));
  }
  return f.mesh(mat);
}

export function assembly(){
  const mat=wyrmMaterial(),torso=thorax(mat),face=head(mat),mouth=jaw(mat);
  const back=tail(mat),sail=wing(mat),paw=leg(mat),tip=plumeTail(mat);
  const root=new T.Group(),pairs=[],spine=[];
  root.add(torso);torso.add(face);face.add(mouth);
  mouth.position.set(0,-.397,.01);
  for(const sign of [-1,1]){
    const arm=paw.clone(),foot=paw.clone(),fin=sail.clone();
    torso.add(fin,arm,foot);
    fin.scale.x=arm.scale.x=sign;foot.scale.set(sign*.827,.932,.842);
    fin.position.set(sign*.688,.417,-.361);
    arm.position.set(sign*.77,.119,.396);
    foot.position.set(sign*.59,-.124,-1.315);
    pairs.push({sign,arm,foot,fin});
  }
  let prev=torso;
  for(let i=0;i<7;i++){
    const node=i===6?back:back.clone();
    prev.add(node);
    node.position.set(0,i?.026:-.06,i?-1.067:-1.78);
    if(i)node.scale.setScalar(.855);
    prev=node;spine.push(node);
  }
  prev.add(tip);
  const dispose=()=>{
    root.removeFromParent();
    for(const mesh of [torso,face,mouth,paw,sail,back,tip])mesh.geometry.dispose();
    mat.dispose();
  };
  return {root,torso,face,mouth,spine,pairs,state:mat.userData.state.value,dispose};
}
