/** Adventure creatures. One mesh per species, including luminous inlays,
 * secondary feathers and all the articulated armour. Geometry is authored
 * against the same rest skeleton as the vertex-animation texture. */
import * as T from 'three';
import { A } from '../render/assets.js';
import { creature } from '../render/creatures.js';
import { Gear, GEO, TR, grid } from '../render/wardrobe.js';
import { fbm, noise } from '../render/noise.js';

const pi=Math.PI, tau=2*pi, sides=[-1,1];
const gold={col:'#ffda7a',col2:'#bf762c',pbr:[.76,.29,.16]};
const silver={col:'#e6fdff',col2:'#5ba2cb',pbr:[.66,.26,.09]};
const fire={col:'#fff893',col2:'#ff6a04',pbr:[.31,.25,2.3]};
const ice={col:'#c0ffff',col2:'#2e84ff',pbr:[.21,.24,1.06]};
const jade={col:'#87fff2',col2:'#00a496',pbr:[.28,.24,.81]};
const lapis={col:'#121756',col2:'#0a5669',pbr:[.44,.3,.08]};
const smooth=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t)};
const gear=names=>new Gear({names,idx:Object.fromEntries(names.map((n,i)=>[n,i]))},{},{});
const horn=(points,radius,detail=9)=>GEO.tube(points,radius,detail,7,t=>Math.max(.012,Math.pow(1-t,.78)));
const orb=(r=.04)=>GEO.sph(r,10,7);

// A 5v5 swarm may already be active or cached. Retain the baked skeleton,
// never share its per-instance buffers or alter its materials and colours.
function base(G,kind){
  const c=creature(kind),src=c.parts[0].geo,geo=new T.BufferGeometry();
  for(const key of ['position','normal','skinIndex','skinWeight','uv','sway','pbrv','color']){
    const v=src.attributes[key];
    geo.setAttribute(key,key==='color'?v.clone():v);
  }
  geo.setIndex(src.index);
  G.list.push(geo);
  return {geo,anim:c.anim};
}

// The shared match rig only plays Gallop. Reuse the source asset's
// four-beat walk at patrol speed and its two directional flinch clips.
function wolfClips(sk,anim){
  const src=A.glb.Wolf;
  src.scene.updateMatrixWorld(true);
  let root=sk.bones.find(b=>!b.parent?.isBone);
  while(root.parent&&root.parent!==src.scene)root=root.parent;
  const rig=new T.Group();
  rig.add(root.clone(true));
  const mixer=new T.AnimationMixer(rig),mat=new T.Matrix4();
  const bones=sk.bones.map(b=>rig.getObjectByName(b.name));
  const inv=sk.bones.map(b=>b.matrixWorld.clone().invert());
  const {width,height,data}=anim.tex.image,clips={...anim.clips},extras=[];
  let total=height;
  for(const [key,name,loop] of [['walk','Walk',1],['flinchL','Idle_HitReact_Left',0],['flinchR','Idle_HitReact_Right',0]]){
    const clip=src.animations.find(a=>a.name===name);
    const n=1+Math.round(clip.duration*30);
    clips[key]=[total,n,loop,clip.duration];total+=n;
    const action=mixer.clipAction(clip);
    action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();
    for(let i=0;i<n;i++){
      mixer.setTime(i/(n-1)*clip.duration);
      rig.updateMatrixWorld(true);
      for(let j=0;j<bones.length;j++){
        const e=mat.multiplyMatrices(bones[j].matrixWorld,inv[j]).elements;
        extras.push(e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]);
      }
    }
    mixer.stopAllAction();
  }
  mixer.uncacheRoot(rig);
  const all=new Float32Array(total*width*4);
  all.set(data);all.set(extras,data.length);
  const tex=new T.DataTexture(all,width,total,T.RGBAFormat,T.FloatType);
  tex.needsUpdate=true;
  return {tex,clips};
}

function moonWolf(){
  let sk;
  A.glb.Wolf.scene.traverse(m=>{if(!sk&&m.isSkinnedMesh)sk=m.skeleton});
  const G=gear(sk.bones.map(b=>b.name));
  const {geo,anim}=base(G,'wolf');
  const {position:p,color:c,pbrv}=geo.attributes;
  const snow=new T.Color('#e1f4ff'),silverBlue=new T.Color('#84bdea'),indigo=new T.Color('#284e91'),tint=new T.Color();
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),y=p.getY(i),x=Math.abs(p.getX(i)),shade=c.getY(i);
    if(pbrv.getZ(i)>.25||shade<.014||(z>2.04&&y>2&&y<2.3&&x>.11))continue;
    const a=smooth(shade*4.2)*.84+.12;
    tint.copy(silverBlue).lerp(snow,a);
    if(y<.82)tint.lerp(indigo,.75*(1-smooth(y/.82)));
    if(y>1.76&&z<1.86)tint.lerp(indigo,.32*smooth((y-1.76)*3));
    if(z< -1.6)tint.lerp(indigo,smooth((-z-1.6)*1.65)*.88);
    if(z>1.98&&y>2.18&&x>.08)tint.lerp(indigo,.65);
    c.setXYZ(i,tint.r,tint.g,tint.b);
  }
  const fur={col:'#fffaf2',col2:'#7eaad7',pbr:[.08,.69,.045]};
  for(const s of sides){
    const side=s>0?'L':'R';
    // Frost-edged mask, a crescent circlet and long cheek ruffs.
    G.add(horn([[s*.025,2.31,2.102],[s*.128,2.301,2.07],[s*.23,2.345,1.927],[s*.245,2.393,1.811]],.033),null,'Head',lapis);
    G.add(horn([[s*.04,2.331,2.101],[s*.141,2.324,2.061],[s*.222,2.365,1.915]],.014),null,'Head',silver);
    G.add(horn([[s*.085,2.195,2.112],[s*.182,2.168,2.071],[s*.236,2.162,1.907]],.017),null,'Head',lapis);
    G.add(orb(.039),TR(s*.139,2.225,2.084,0,s*.7,s*.37,[1.45,.74,.78]),'Head',ice);
    G.add(orb(.014),TR(s*.155,2.225,2.105,0,s*.7,0,[.62,1.44,.6]),'Head',lapis);
    G.add(horn([[s*.024,2.307,2.093],[s*.081,2.383,2.043],[s*.135,2.481,2.002],[s*.099,2.574,2.02]],.029),null,'Head',gold);
    G.add(horn([[s*.058,2.28,1.759],[s*.095,2.426,1.61],[s*.23,2.561,1.39],[s*.31,2.814,1.258]],.083),null,'Head',ice);
    for(let j=0;j<6;j++){
      const y=2.14+j*.032,z=1.98-j*.035;
      G.add(horn([[s*.15,y,z],[s*(.244+.021*j),y-.058,z-.163],[s*(.271+.024*j),y-.118+j*.016,z-.309-.042*j]],.073),null,'Head',j===3?ice:fur);
    }
    // Layered mantle, enamel bracers and paw guards attached to moving bones.
    for(let j=0;j<4;j++)for(let k=0;k<5;k++){
      const x=s*(.158+j*.028),y=1.96+j*.073-k*.028,z=1.34-j*.083-k*.134;
      const length=.45+.15*Math.sin((k+j)*1.41);
      G.add(horn([[x,y,z],[x+s*(.198-j*.025),y+.069-.03*k,z-.21],[x+s*.3,y+.13+.032*j-.065*k,z-length]],.092-j*.008,7),null,k<2?'Neck1':'Torso3',j===2&&k%2===0?ice:fur);
    }
    for(const front of [true,false]){
      const name=(front?'FrontLowerLeg':'BackLowerLeg')+side;
      const x=(front ? .33 : .34)*s,z=front ? .972 : -1.076;
      G.add(GEO.cyl(.099,.122,.24),TR(x,.54,z,front?-.22:-.19),name,lapis);
      for(const t of [-1,1])G.add(GEO.tor(.113+t*.01,.014,tau,15),TR(x,.54+t*.106,z-.023*t,1.36),name,silver);
      G.add(GEO.cry(.046,.163),TR(x,.544,z+.116,-.3,0,.03),name,ice);
    }
    G.add(horn([[s*.11,2.09,1.34],[s*.376,1.833,1.271],[s*.288,1.515,1.353],[0,1.415,1.413]],.047),null,'Neck1',gold);
    G.add(horn([[s*.171,2.032,1.286],[s*.424,1.826,1.22],[s*.32,1.493,1.311],[0,1.361,1.408]],.029),null,'Neck1',lapis);
    for(let j=0;j<5;j++){
      const a=j/4;
      G.add(horn([[0,1.173,-2.191],[s*(.097+.12*a),1.134+.139*a,-2.441],[s*(.23-.124*a),1.208+.57*a,-2.858-.289*a]],.11-.05*a),null,'Tail6',j%2?ice:fur);
    }
  }
  G.add(new T.OctahedronGeometry(.056),TR(0,2.363,2.075,-.28,0,0,[.68,1.34,.66]),'Head',ice);
  G.add(GEO.tor(.13,.021),TR(0,1.383,1.42,-.18),'Neck1',gold);
  G.add(new T.OctahedronGeometry(.105),TR(0,1.383,1.439,-.18,0,0,[.73,1.17,.66]),'Neck1',ice);
  return {geo:G.build(),anim:wolfClips(sk,anim),scale:.595,glow:'#68dfff',pace:6.7};
}

// Continuous curved eye feathers. Thin gold veins are proper ridges so that
// both faces of a long feather catch the sky during a downstroke.
function plume(G,bone,m,len,w,bend,palette){
  const at=t=>Math.sin(pi*t)*.08-bend*t*t;
  const width=t=>w*(.23+.5*Math.sin(t*pi)+.71*Math.exp(-(((t-.82)*10)**2)))*Math.min(1,(1-t)*10);
  const fin=grid(4,18,(u,t,p)=>{
    const x=u*2-1;
    p[0]=x*width(t);p[1]=at(t)-Math.abs(x)*w*.26;p[2]=-len*t;
  });
  G.add(fin,m,bone,palette);
  G.add(GEO.tube([[0,0,0],[0,at(.32),-len*.32],[0,at(.65),-len*.65],[0,at(.95),-len*.95]],w*.061,10,4),m,bone,gold);
  const scale=width(.82),atEye=m.clone().multiply(TR(0,at(.82),-len*.82,-Math.atan((bend*1.64+.2)/len),0,0,[1,.18,1.46]));
  G.add(orb(scale*.82),atEye,bone,gold);
  G.add(orb(scale*.68),atEye.clone().multiply(TR(0,0,-.006,0,0,0,[1,1.41,1])),bone,lapis);
  G.add(orb(scale*.4),atEye.clone().multiply(TR(0,0,-.013,0,0,0,[1,2.75,1])),bone,jade);
}

function jadeBird(){
  const G=gear(['body','head','wl','wl2','wr','wr2','tail']);
  const {anim}=base(G,'bird');
  const tz={col:'#059291',col2:'#123784',pbr:[.32,.36,.25]};
  const opal={col:'#fafff2',col2:'#32d4d7',pbr:[.18,.35,.25]};
  for(let i=-4;i<=4;i++){
    const n=Math.abs(i);
    plume(G,'tail',TR(i*.019,1.222-n*.012,-.401,.081+.048*Math.sin(n*2),i*.159,0),2.234-n*.156,.096,.605-.078*n,n%2?tz:jade);
  }
  for(const s of sides){
    const wing=s>0?'wl':'wr';
    // Wing bars and two tiers of primaries follow the wrist independently.
    for(let i=0;i<8;i++){
      const angle=.43+.153*i;
      plume(G,wing+'2',TR(s*(.613+.051*i),1.327,.13-i*.011,0,-s*angle,0),.821+Math.sin(i*.374)*.168,.068,.09-.022*i,i%3===0?opal:tz);
    }
    for(let i=0;i<6;i++){
      const x=s*(.16+i*.075);
      G.add(horn([[x,1.292,.134],[x+s*.09,1.317,-.083],[x+s*.139,1.237,-.374]],.055,6),null,wing,i%2?jade:opal);
    }
    G.add(horn([[s*.09,1.314,.219],[s*.34,1.374,.276],[s*.591,1.34,.189]],.04),null,wing,gold);
    G.add(horn([[s*.588,1.33,.153],[s*.823,1.342,.16],[s*1.137,1.345,.139],[s*1.64,1.372,.096]],.04),null,wing+'2',gold);
    // Dramatic swept crest and a jewellery clasp at the breast.
    for(let i=0;i<3;i++)G.add(horn([[s*.045,1.724,.492],[s*(.135+.03*i),1.794,.337],[s*(.161+.035*i),1.84+i*.074,.12],[s*(.259+.072*i),1.95+i*.051,-.29+i*.082]],.035-i*.004),null,'head',i===1?gold:opal);
    G.add(horn([[0,1.751,.605],[s*.064,1.783,.561],[s*.116,1.772,.491]],.011),null,'head',gold);
    G.add(orb(.019),TR(s*.067,1.731,.575,0,s*.32,s*.24,[.91,1,1.44]),'head',lapis);
    G.add(orb(.008),TR(s*.074,1.738,.586),'head',ice);
    G.add(horn([[s*.142,1.386,.291],[s*.112,1.309,.38],[0,1.214,.409]],.018),null,'body',gold);
    for(let j=0;j<4;j++){
      const q=j*.031;
      G.add(horn([[s*.081,1.444-q,.345],[s*(.132+q),1.364-q,.312],[s*(.188+q),1.204-q,.224]],.046,7),null,'body',j%2?opal:jade);
    }
  }
  G.add(GEO.tor(.067,.009),TR(0,1.214,.412),'body',gold);
  G.add(new T.OctahedronGeometry(.056),TR(0,1.214,.423,0,0,0,[.7,1.2,.8]),'body',ice);
  return {geo:G.build(),anim,scale:1.185,glow:'#4effdd',pace:4.99};
}

// The stone warden's separate stones pivot around virtual joints floating
// inside its armour. Frames are packed into the same texture layout as Swarm.
function wardenAnimation(names){
  const clips={},frames=[];
  const at=(x,y,z,rx=0,ry=0,rz=0)=>TR(x,y,z,rx,ry,rz);
  for(const [name,duration,loop] of [['idle',2.7,1],['run',.89,1],['atk',1.4,0],['death',1.23,0]]){
    const n=1+Math.ceil(duration*30);
    clips[name]=[frames.length/(12*names.length),n,loop,duration];
    for(let i=0;i<n;i++){
      const t=i/(n-1),a=t*tau;
      const moving=name==='run',step=moving?Math.sin(a):0;
      const breath=name==='idle'?Math.sin(a):0;
      const rise=name==='atk'?smooth(t/.54)*(1-smooth((t-.55)/.141)):0;
      const pound=name==='atk'?smooth((t-.565)/.125)*(1-smooth((t-.74)/.26)):0;
      const fall=name==='death'?smooth(t/.69):0;
      const bounce=name==='death'?Math.max(0,Math.sin((t-.68)*pi*4))*.082:0;
      const h=1.59+.047*breath+.07*Math.abs(step)+rise*.19-.552*pound-1.016*fall+bounce;
      const lean=step*.064;
      const root=at(lean,h,fall*.43+pound*.26,step*.026+.041*breath-rise*.26+pound*.54+fall*.83,.173*step,-.083*step+fall*.17);
      const B={body:root,head:root.clone().multiply(at(0,.47,.275,.17*pound-.06*breath+.291*fall,.183*breath-.163*step,.045*breath))};
      for(const side of sides){
        const swing=step*side,lift=moving?Math.max(0,Math.cos(a)*side):0;
        B['arm'+side]=root.clone().multiply(at(side*.751,.167,-.006,swing*.32-2.15*rise-.83*pound,.09*side,side*(.251+.109*rise+.44*fall)));
        B['fist'+side]=B['arm'+side].clone().multiply(at(side*.061,-.572,0,-.36-.23*rise+.1*pound-.14*breath+.11*swing,0,-side*.18));
        B['foot'+side]=at(side*(.448+.254*fall),.196+lift*.207,.142+.327*swing+.15*fall,.197*lift,side*.17,.43*side*fall);
        B['thigh'+side]=at(side*.367+lean,.93+rise*.112-.303*pound-.52*fall,0,-.27-swing*.46-.54*lift-.6*pound-.696*fall,.042*side,side*.121);
      }
      for(const bone of names){
        const e=B[bone].elements;
        frames.push(e[0],e[4],e[8],e[12],e[1],e[5],e[9],e[13],e[2],e[6],e[10],e[14]);
      }
    }
  }
  const width=names.length*3;
  const tex=new T.DataTexture(new Float32Array(frames),width,frames.length/(4*width),T.RGBAFormat,T.FloatType);
  tex.needsUpdate=true;
  return {tex,clips};
}

// Bake close-range mineral grain and hot fault lines once. Skewing the two
// texture reads in rest space keeps the pattern fixed on articulated plates.
function cinders(){
  const n=192,data=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const x=i%n,y=Math.floor(i/n);
    const stone=fbm(x*.123,y*.123,4);
    const band=fbm(x*.0194+stone*.312,y*.014+stone*.119,4);
    const line=Math.abs(band-.524);
    const fissure=1-smooth((line-.002)/.013);
    const base=.42*stone+.23*noise(x*1.12,y*1.12)+.35*band;
    const j=i*4;
    data[j]=255*base;
    data[j+1]=255*fissure*(.31+.69*smooth((stone-.26)*2.12));
    data[j+2]=255*(1-smooth(line/.062));
    data[j+3]=255;
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
  tex.generateMipmaps=true;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export function inlaidStone(mat,tex){
  const skin=mat.onBeforeCompile;
  mat.onBeforeCompile=s=>{
    skin(s);
    s.uniforms.wildCinder={value:tex};
    s.fragmentShader='uniform sampler2D wildCinder;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 mineral=texture2D(wildCinder,.77*vRest.xy+vRest.z*vec2(.444,.271)+.483).rgb;
        vec3 patina=texture2D(wildCinder,.57*vRest.zy+vRest.x*vec2(.386,-.388)+.6).rgb;
        float basalt=smoothstep(.48,.535,vPb.y);
        float chip=mineral.x*.61+patina.x*.39;
        float groove=max(mineral.z*.68,patina.z*.34);
        diffuseColor.rgb*=mix(.84+chip*.28,.27+chip*1.17-.24*groove,basalt);
      `)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float vein=mineral.y*patina.x*basalt;
        totalEmissiveRadiance+=vec3(1.34,.19,.014)*vein*(.59+vFx.z);
      `);
  };
  mat.customProgramCacheKey=()=> 'wild-wardens-v1';
}

function warden(){
  const names=['body','head',...sides.flatMap(s=>['arm'+s,'fist'+s,'thigh'+s,'foot'+s])];
  const G=gear(names);
  const dark={col:'#423657',col2:'#130f25',pbr:[.29,.54,.06]};
  const basalt={col:'#8b6870',col2:'#372237',pbr:[.16,.67,.035]};
  const red={col:'#ff8e1e',col2:'#b51506',pbr:[.38,.33,1]};
  const copper={col:'#f4a453',col2:'#823d2d',pbr:[.71,.34,.11]};
  // Each plate is bevelled, polygonal, and cut individually, with inset
  // glowing seams rather than a globally emissive rock material.
  function rock(b,center,size,rot=[0,0,0],mat=basalt){
    const g=new T.DodecahedronGeometry(1,0),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const r=1+.061*Math.sin(13*x+17*y+11*z);
      p.setXYZ(i,r*x,r*y,r*z);
    }
    g.computeVertexNormals();
    G.add(g,TR(...center,...rot,size),b,mat);
  }
  const ring=(b,x,y,z,r,w,mat=gold,rx=pi/2)=>G.add(GEO.tor(r,w,tau,18),TR(x,y,z,rx),b,mat);
  // Shoulder-width torso tapering into a suspended segmented waist.
  rock('body',[0,.022,0],[.75,.653,.474],[.02,.21,.06],dark);
  rock('body',[0,.053,0],[.683,.6,.463],[.05,-.3,-.06],red);
  for(let i=0;i<3;i++){
    const y=-.559+i*.121,r=.326+i*.052;
    G.add(GEO.cyl(r,r+.076,.125,9),TR(0,y,0),'body',dark);
    ring('body',0,y+.055,0,r+.054,.015,i===0?gold:red);
  }
  for(const s of sides){
    for(let i=0;i<3;i++){
      const z=.236+i*.027,y=.031-i*.166;
      rock('body',[s*(.449-.049*i),y,z],[.324,.149,.149],[-.275,s*.109,s*(.46-.1*i)],i===0?copper:basalt);
    }
    rock('body',[s*.392,.233,.167],[.407,.235,.342],[0,.08,s*.245]);
    G.add(horn([[s*.122,.202,.44],[s*.38,.262,.453],[s*.661,.387,.262]],.034),null,'body',gold);
    const arm='arm'+s,fist='fist'+s,foot='foot'+s,thigh='thigh'+s;
    rock(arm,[0,-.223,.002],[.309,.509,.309],[0,0,.14*s],dark);
    rock(arm,[0,-.108,.05],[.344,.383,.337],[.156,.11,s*.12],red);
    rock(arm,[s*.083,.113,.013],[.48,.415,.456],[0,-.13*s,s*.23]);
    for(let j=0;j<3;j++){
      const h=.366-.129*j,z=.051-j*.152;
      G.add(horn([[s*.164,.19,z],[s*.345,h,z-.085],[s*.505,h+.22,z-.16]],.11,6),null,arm,j===0?gold:copper);
      rock(arm,[s*.226,.042-.154*j,.192],[.297,.156,.305],[.15,-.071*s,.24*s],j===0?dark:basalt);
    }
    for(const [r,mat] of [[.183,copper],[.143,fire]])ring(arm,s*.04,.127,.434,r,.016,mat,0);
    G.add(new T.OctahedronGeometry(.106),TR(s*.04,.127,.439,0,0,0,[.76,1.1,.49]),arm,gold);
    // Moving gauntlet around a molten core with four articulated knuckles.
    rock(fist,[0,-.299,.011],[.315,.472,.32],[.14,.07,.18*s],red);
    ring(fist,0,-.071,0,.272,.032);
    ring(fist,0,-.136,0,.285,.012,fire);
    for(let j=0;j<8;j++){
      const a=tau*j/8;
      rock(fist,[Math.sin(a)*.242,-.297,Math.cos(a)*.242],[.175,.282,.158],[0,a,0],j%2?dark:basalt);
    }
    ring(fist,0,-.442,0,.315,.035,copper);
    ring(fist,0,-.491,0,.29,.017,fire);
    for(let j=-1;j<=1;j++){
      const a=j*.7854;
      const tiling=TR(.361*Math.sin(a),-.291,.361*Math.cos(a),0,a);
      G.add(new T.OctahedronGeometry(.093),tiling.clone().multiply(TR(0,0,0,0,0,0,[.67,1.46,.4])),fist,copper);
      G.add(new T.OctahedronGeometry(.057),tiling.clone().multiply(TR(0,0,.036,0,0,0,[.56,1.44,.22])),fist,fire);
    }
    rock(fist,[0,-.551,.05],[.312,.2,.325],[.17,.31,-.039*s],dark);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*.132;
      rock(fist,[x,-.633,.156],[.104,.146,.172],[.27,.041,s*.093],basalt);
      G.add(horn([[x,-.637,.216],[x,-.731,.194],[x,-.782,.116]],.055,5),null,fist,gold);
    }
    rock(fist,[-s*.274,-.512,.1],[.109,.177,.173],[.43,.07,s*.081],copper);
    rock(thigh,[0,-.207,0],[.248,.381,.258],[-.12,.153,0],dark);
    ring(thigh,0,-.326,0,.211,.022,fire);
    rock(thigh,[0,-.421,.181],[.196,.164,.122],[-.09,.122,0],copper);
    rock(foot,[0,.122,-.108],[.272,.332,.267],[-.138,-.11,0],dark);
    rock(foot,[0,.031,.019],[.296,.202,.425],[0,.106,0]);
    ring(foot,0,.211,-.091,.254,.021,gold);
    for(let j=-1;j<=1;j++)rock(foot,[j*.169,-.058,.269],[.124,.145,.196],[-.19,j*.142,0],copper);
  }
  // Hot core and concentric embossed sun dial.
  for(const [r,w,z,mat] of [[.308,.043,.437,copper],[.269,.017,.459,fire],[.214,.053,.464,dark],[.162,.021,.513,gold]]){
    ring('body',0,-.031,z,r,w,mat,0);
  }
  G.add(new T.IcosahedronGeometry(.149,1),TR(0,-.031,.501),'body',red);
  G.add(new T.OctahedronGeometry(.132),TR(0,-.031,.611,0,0,0,[.64,1.09,.53]),'body',fire);
  for(let j=0;j<12;j++){
    const a=j*tau/12;
    G.add(new T.OctahedronGeometry(.033),TR(.224*Math.sin(a),.224*Math.cos(a)-.031,.52,0,0,-a,[.7,1.23,.56]),'body',j%2?gold:red);
  }
  rock('head',[0,.048,.013],[.293,.309,.279],[.045,.02,.023],dark);
  rock('head',[0,-.136,.152],[.197,.131,.139],[.019,.115,.033],copper);
  for(const s of sides){
    rock('head',[s*.154,.148,.153],[.168,.138,.159],[.142,-s*.227,s*.39],basalt);
    rock('head',[s*.127,-.006,.237],[.122,.052,.054],[.124,0,s*.283],fire);
    G.add(horn([[s*.083,.083,.285],[s*.211,.116,.302],[s*.37,.269,.15]],.046),null,'head',gold);
    G.add(horn([[s*.183,.126,.062],[s*.352,.258,.034],[s*.421,.467,-.046],[s*.354,.639,-.192]],.109),null,'head',copper);
    G.add(horn([[s*.193,.137,.111],[s*.372,.258,.09],[s*.428,.47,-.041],[s*.354,.639,-.192]],.051),null,'head',fire);
    rock('head',[s*.214,-.085,.172],[.081,.179,.078],[0,.093,-s*.447],dark);
  }
  G.add(new T.OctahedronGeometry(.13),TR(0,.12,.234,0,0,0,[.687,1.695,.774]),'head',gold);
  G.add(new T.OctahedronGeometry(.069),TR(0,.148,.305,0,0,0,[.687,1.695,.774]),'head',fire);
  return {geo:G.build(),anim:wardenAnimation(names),stone:cinders(),scale:1,glow:'#ff8a1c',pace:2.5};
}

// Definitions persist like the main renderer's creature cache. Each play
// session receives private mesh buffers, materials and draw instances.
const library={};
export function beastForm(kind){
  const make={golem:warden,wolf:moonWolf,bird:jadeBird};
  return library[kind]??=make[kind]();
}
