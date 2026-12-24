/** Scene-local equipment. Each solid accessory uses one material and one draw. */
import * as T from 'three';

const V = (x,y,z) => new T.Vector3(x,y,z);
const gold = '#ffca69', amber = '#c98644', cream = '#ffefbf', ice = '#6afeff', dark = '#132345';
const up = V(0,1,0),forward = V(0,0,1), pivot = V(), axis = V(), target = V(), hand = V(), offhand = V();
const grip = new T.Quaternion(.5,.5,.5,.5); // model's +X is the fingers, +Y the blade
const sight = new T.Quaternion(), cant = new T.Euler(0,0,0,'YXZ');
const clamp = T.MathUtils.clamp;

// Gold leaf, iridescent edges and luminous inlays share a small forward shader.
function lacquer() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader: `
      attribute vec3 tint;
      attribute float polish;
      varying vec3 albedo, N, eye, local;
      varying float enamel;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        albedo=tint; N=normalMatrix*normal; eye=-p.xyz; enamel=polish;local=position;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 albedo, N, eye, local;
      varying float enamel;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.), v=normalize(eye);
        vec3 l=normalize(vec3(.51,.72,.64)), h=normalize(v+l);
        float fres=pow(1.-clamp(dot(n,v),0.,1.),3.);
        float gloss=pow(max(dot(n,h),0.),mix(14.,71.,min(1.,enamel)));
        float p=reflect(-v,n).y;
        float streak=exp(-pow(abs((p-.36)*6.),2.));
        float k=min(enamel,1.);
        float grain=local.x*643.+local.z*219.+local.y*22.;
        float brushed=(1.-smoothstep(.55,2.9,fwidth(grain)))*cos(grain)*.077;
        vec3 sky=mix(vec3(.31,.18,.128),vec3(.47,.76,1.),smoothstep(-.23,.58,p));
        float rim=1.-smoothstep(.015,.19,abs(p+.47));
        vec3 c=albedo*(.39+.65*max(0.,dot(n,l))+.73*streak*k+1.58*max(0.,enamel-1.));
        c+=k*(sky*(.18+.29*fres+brushed)+vec3(.91,.89,1.)*gloss*1.5+streak*.12+
          vec3(1.,.62,.28)*rim*.18);
        gl_FragColor=vec4(c,1.);
      }`
  });
}

class Forge {
  constructor(){this.p=[];this.n=[];this.c=[];this.e=[];this.ix=[]}
  piece(g,tint,k=1) {
    const {position:p,normal:n}=g.attributes, idx=g.index, color=new T.Color(tint);
    // Preserve shared vertices on every tube and bevel. A weapon still
    // draws once irrespective of the number of fittings.
    const base=this.p.length/3;
    for(let i=0;i<(idx?.count??p.count);i++)this.ix.push(base+(idx?idx.getX(i):i));
    for(let j=0;j<p.count;j++){
      this.p.push(p.getX(j),p.getY(j),p.getZ(j));
      this.n.push(n.getX(j),n.getY(j),n.getZ(j));
      this.c.push(color.r,color.g,color.b);this.e.push(k);
    }
  }
  curve(points,w,c,k=1) {
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
    this.piece(new T.TubeGeometry(path,points.length*3,w,6,false),c,k);
  }
  gem(x,y,z,r,c,k=1,h=1) {
    this.piece(new T.OctahedronGeometry(r).scale(1,h,1).translate(x,y,z),c,k);
  }
  build() {
    const g=new T.BufferGeometry();
    g.setIndex(this.ix);
    for(const [name,list] of [['position',this.p],['normal',this.n],['tint',this.c],['polish',this.e]])
      g.setAttribute(name,new T.Float32BufferAttribute(list,name==='polish'?1:3));
    return g;
  }
}

function blade() {
  const f=new Forge();
  f.piece(new T.CylinderGeometry(.022,.025,.29,10),dark,.35);
  for(let i=-4;i<=4;i++)
    f.piece(new T.TorusGeometry(.024,.003,4,10).rotateX(Math.PI*.5).translate(0,i*.03,0),gold);
  f.gem(0,-.155,0,.045,gold,1,1.25);
  f.gem(0,-.163,-.017,.032,ice,2,1.03);
  f.piece(new T.ConeGeometry(.025,.145,6).rotateZ(Math.PI).translate(0,-.265,0),'#284fa9',.37);
  for(const s of [-1,1]){
    f.curve([[0,.13,0],[s*.08,.15,0],[s*.135,.19,0],[s*.184,.183,0]],.017,amber);
    f.curve([[0,.14,0],[s*.09,.165,0],[s*.155,.203,0],[s*.207,.197,0]],.008,cream);
    f.curve([[s*.02,.14,0],[s*.11,.151,0],[s*.16,.14,0]],.007,gold);
    f.gem(s*.155,.17,0,.025,ice,1.7);
    const pts=[[0,.14,.014],[s*.051,.19,0],[s*.027,1.12,0],[0,1.31,0],[0,1.09,.011]];
    for(const z of [-1,1]){
      const g=new T.BufferGeometry().setFromPoints(pts.map(([x,y,q])=>V(x,y,q*z)));
      g.setIndex([0,1,4,1,2,4,2,3,4]);g.computeVertexNormals();
      f.piece(g,z*s>0?'#d2f6ff':'#a3cae9');
      f.curve([[s*.036,.18,z*.005],[s*.012,.34,z*.015],[s*.004,.64,z*.014],[0,1.1,z*.012]],.004,ice,2.1);
      f.curve([[s*.036,.19,z*.023],[s*.024,.255,z*.022],[s*.04,.29,z*.012]],.006,gold);
      f.gem(0,.153,z*.036,.044,gold,1,1.5);
      f.gem(0,.162,z*.058,.029,ice,2,1.55);
    }
  }
  return f.build();
}

// Build the actual cutting edge as a ruled surface, not a flat outline.
// Each face has its own normal so the ridge catches a different reflection
// from the honed bevel and the recessed lacquer channel.
function edge(f,sections,mirror,accent) {
  for(const face of [-1,1]){
    for(let i=0;i<4;i++){
      const pts=[],ix=[];
      for(let k=0;k<sections.length;k++){
        const [y,x,r,b]=sections[k];
        for(let j=i;j<=i+1;j++){
          const u=[-.98,-.31,.03,.66,1][j],rise=[0,.74,1,.55,0][j];
          pts.push(V((x+u*r)*mirror,y,b*rise*face));
        }
        const n=k*2;
        if(k)ix.push(n-2,n-1,n,n-1,n+1,n);
      }
      if(face*mirror<0)ix.reverse();
      const geo=new T.BufferGeometry().setFromPoints(pts);
      geo.setIndex(ix);geo.computeVertexNormals();
      f.piece(geo,['#c9e9ff',accent,'#6e9cb0','#fff8ed'][i],i===1?1.57:1.06);
    }
  }
}

function haft(f,min,max,r,tint) {
  const len=max-min;
  f.piece(new T.CylinderGeometry(r,r*1.06,len,10).translate(0,min+len*.5,0),tint,.54);
  for(const a of [min+.011,max-.011]){
    f.piece(new T.CylinderGeometry(r*1.23,r*1.23,.023,10).translate(0,a,0),gold);
  }
}

function falchion(short,side=1){
  const f=new Forge(), accent=short?'#ff78da':'#ffba47',main=short?'#32173f':'#083c39';
  const y=short?.097:.134;
  haft(f,-y,y,.02,main);
  const profile=short?[
    [.086,0,.034,.013],[.16,.009,.057,.016],[.29,.043,.054,.015],
    [.41,.055,.049,.014],[.53,.039,.04,.012],[.64,-.012,.019,.008],[.706,-.061,.001,.001]
  ]:[
    [.13,0,.044,.015],[.27,.003,.048,.018],[.53,.008,.052,.016],
    [.81,-.01,.055,.017],[.99,-.043,.061,.017],[1.095,-.087,.038,.012],[1.17,-.154,.001,.001]
  ];
  edge(f,profile,side,accent);
  for(const k of [-1,1]){
    const flare=side*k*(short?.84:1.23);
    const path=[[.017*flare,y,0],[.064*flare,y+.023,k*.01],
      [.109*flare,y+.077,k*.015],[.094*flare,y+.17,k*.021]];
    f.curve(path,.012,gold);
    f.curve(path.map(([x,h,z])=>[x*1.1,h-.017,z]),.0056,accent,1.87);
    f.gem(.09*flare,y+.087,k*.015,.019,accent,1.74,1.35);
    for(let i=0;i<4;i++)f.gem(0,y-.02-i*.042,k*.02,.0075,gold,1.15,1.5);
    f.gem(0,y,k*.021,.043,gold,1,1.26);
    f.gem(0,y,k*.047,.028,accent,1.94,1.38);
  }
  f.gem(0,-y-.018,0,.037,gold,1,1.23);
  f.gem(0,-y-.059,0,.019,accent,1.66,1.27);
  if(!short){
    f.curve([[.068,y,0],[.115,.028,0],[.086,-.095,0],[0,-y-.018,0]],.012,gold);
    f.curve([[-.024,.131,.013],[-.029,.34,.013],[-.03,.591,.013],[-.061,.912,.013]],.006,gold);
  }
  return f.build();
}

function glaive(){
  const f=new Forge(),fire='#ff9432',teal='#03636a';
  haft(f,-.78,1.18,.021,'#172438');
  for(const h of [-.67,-.31,-.17,.115,.51,.89,1.06]){
    f.piece(new T.CylinderGeometry(.026,.026,.031,10).translate(0,h,0),gold);
    f.piece(new T.CylinderGeometry(.025,.025,.013,10).translate(0,h+.022,0),fire,1.57);
  }
  f.gem(0,-.786,0,.039,gold,1.1,2.5);
  edge(f,[[1.14,0,.036,.024],[1.24,.014,.072,.029],[1.36,.046,.109,.032],
    [1.51,.085,.089,.028],[1.69,.074,.052,.021],[1.84,.026,.001,.002]],1,fire);
  for(const k of [-1,1]){
    // Two hooked flukes, a knotted ferrule and crossed tassel ribbons.
    const path=[[0,1.12,0],[.092*k,1.19,.018*k],[.145*k,1.235,.025*k],[.16*k,1.35,.036*k]];
    f.curve(path,.021,teal);
    f.curve(path.map(([x,y,z])=>[x*.92,y+.022,z]),.009,gold);
    f.gem(.159*k,1.355,.036*k,.019,fire,1.78,2.45);
    f.gem(0,1.18,.04*k,.047,gold,1,1.57);
    f.gem(0,1.18,.08*k,.033,ice,1.6,1.52);
    for(let i=0;i<3;i++){
      const z=k*(i-.7)*.032;
      f.curve([[.019*k,1.139,z*.4],[.045*k,1.042,z],[.032*k,.96,z*1.6],[.092*k,.885-.054*i,z*2]],
        .014-i*.003,i===1?fire:'#b51e0d',i===1?1.6:.52);
    }
  }
  return f.build();
}

// Two striking faces sandwich the hollow eight-sided hammer body.
function maul(){
  const f=new Forge(),iron='#26364e',ember='#ff7035';
  haft(f,-.351,.96,.027,'#462536');
  for(let i=0;i<9;i++){
    const p=-.295+.109*i;
    f.piece(new T.CylinderGeometry(.032,.032,.023,10).translate(0,p,0),i%2?amber:gold);
  }
  f.gem(0,-.38,0,.047,gold,1,1.55);
  f.gem(0,.651,0,.082,gold,1,1.54);
  const cap=(x,r1,r2,len,color,k=1)=>f.piece(
    new T.CylinderGeometry(r2,r1,len,8).rotateZ(-Math.PI*.5).translate(x,.876,0),color,k);
  cap(0,.14,.14,.372,iron,.84);
  for(const side of [-1,1]){
    for(const [x,r,l,c,b] of [[.126,.156,.032,gold,1],[.16,.136,.029,ember,1.75],
      [.212,.169,.068,iron,.91],[.251,.153,.019,gold,1.1],[.262,.121,.014,amber,1]]){
      cap(side*x,r,r,l,c,b);
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      f.gem(side*.275,.876+.086*Math.sin(a),.086*Math.cos(a),.016,ember,1.72);
      f.gem(side*.091,.876+.146*Math.sin(a),.146*Math.cos(a),.023,gold,1.17);
    }
    f.gem(0,.876,.126*side,.103,gold,1,1.24);
    f.gem(0,.876,.162*side,.082,ember,1.81,1.26);
    f.gem(0,.876,.212*side,.044,cream,1.54,1.39);
  }
  f.gem(0,1.042,0,.074,amber,1,1.52);
  f.gem(0,1.09,0,.041,ember,1.6,1.51);
  return f.build();
}

// A wrist crossbow with recurved limbs, twin rails and a folding bayonet.
function arbalest(){
  const f=new Forge(),violet='#6e52de',steel='#c3d3ff';
  haft(f,-.173,.18,.024,dark);
  f.piece(new T.BoxGeometry(.095,.57,.066).translate(0,.282,0),dark,.74);
  edge(f,[[.46,0,.041,.025],[.566,.012,.081,.03],[.705,.052,.064,.022],
    [.844,.046,.023,.01],[.98,0,.001,.001]],1,ice);
  for(const side of [-1,1]){
    const points=[[.041,.42,0],[.129,.44,.03],[.221,.403,.033],[.339,.267,.016],[.386,.284,0]];
    f.curve(points.map(([x,y,z])=>[side*x,y,z]),.026,steel);
    f.curve(points.map(([x,y,z])=>[side*x,y-.028,z]),.017,violet,1.47);
    f.curve([[side*.386,.284,0],[side*.185,.196,0],[0,.114,0]],.0046,ice,1.86);
    f.piece(new T.BoxGeometry(.016,.541,.023).translate(side*.035,.261,.036),gold);
    f.gem(.122*side,.435,.032,.052,gold,1,1.48);
    f.gem(.122*side,.435,.061,.036,ice,1.84,1.64);
    f.gem(.386*side,.284,0,.029,ice,1.81,1.67);
  }
  f.gem(0,.195,.058,.048,violet,1.39,1.48);
  f.gem(0,.195,.083,.033,ice,2,1.48);
  return f.build();
}

// All bands, fins and the suspended cap are baked into one draw per pillar.
function obelisk() {
  const f=new Forge(),fire='#ff8d22',lapis='#243c52';
  const band=(y,r1,r2,h,color,shine=1)=>{
    f.piece(new T.CylinderGeometry(r2,r1,h,8).translate(0,y+h*.5,0),color,shine);
  };
  band(-.04,.51,.47,.24,amber);
  band(.19,.49,.39,.07,cream,1.38);
  band(.26,.38,.29,1.02,lapis);
  for(const y of [.34,.46,1.09,1.2])band(y,.417-y*.075,.417-y*.075,.042,gold);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4,s=Math.sin(a),c=Math.cos(a);
    f.piece(new T.CylinderGeometry(.018,.025,.94,4).rotateX(-.08)
      .translate(0,.78,.346).rotateY(a),fire,1.86);
    f.gem(.334*s,.794,.334*c,.068,cream,1.48,2.76);
    if(i%2===0){
      f.piece(new T.ConeGeometry(.115,.44,5).rotateX(.28)
        .translate(0,1.32,.36).rotateY(a),gold,1.1);
    }
  }
  band(1.24,.405,.292,.1,amber);
  band(1.34,.29,.258,.046,cream,1.6);
  f.gem(0,1.67,0,.206,fire,2.35,1.55);
  f.gem(0,2.057,0,.064,cream,1.69,1.55);
  return f.build();
}

function fletchedArrow(){
  const f=new Forge();
  haft(f,0,.89,.009,'#59351f');
  for(const h of [.041,.219,.799,.848]){
    f.piece(new T.CylinderGeometry(.012,.012,.024,8).translate(0,h,0),h<.1?ice:gold,1.26);
  }
  for(let i=0;i<3;i++){
    const angle=2*Math.PI*i/3;
    const vane=new T.BufferGeometry().setFromPoints([V(.007,.04,0),V(.041,.072,0),V(.035,.147,0),
      V(.01,.216,0),V(.013,.128,.005)]);
    vane.setIndex([0,1,4,1,2,4,2,3,4]);vane.computeVertexNormals();
    f.piece(vane.rotateY(angle),i?'#00b490':cream,1.22);
  }
  edge(f,[[.837,0,.013,.011],[.868,0,.041,.012],[.96,0,.019,.008],[1.03,0,.001,.001]],1,ice);
  f.gem(0,.862,0,.022,gold,1.32,1.54);
  return f.build().rotateX(Math.PI/2);
}

function bow() {
  const f=new Forge();
  f.piece(new T.CylinderGeometry(.022,.022,.3,10),dark,.25);
  for(const s of [-1,1]) {
    const limb=[[0,.105*s,0],[0,.21*s,.045],[0,.48*s,-.055],[0,.69*s,-.18],[0,.846*s,-.157]];
    f.curve(limb,.026,dark,.72);
    for(const x of [-.021,.021]) f.curve(limb.map(([,y,z])=>[x,y,z]),.008,gold);
    f.curve(limb.map(([,y,z])=>[0,y,z+.022]),.01,ice,1.78);
    for(let i=0;i<4;i++){
      const y=s*(.15+i*.102), z=.05-.011*i*i;
      f.curve([[0,y,z],[0,y+.05*s,z+.048],[0,y+.14*s,z+.053]],.013,i%2?cream:gold);
      f.gem(0,y+.132*s,z+.053,.022,i%2?ice:gold,1.5,1.6);
    }
    f.gem(0,.846*s,-.157,.032,gold,1,1.75);
    f.gem(0,.858*s,-.157,.024,ice,2,2.1);
    f.gem(0,.143*s,.008,.053,amber,1,1.13);
    f.gem(0,.143*s,.036,.036,ice,2);
  }
  return f.build();
}

// Overlapping, creased flight feathers with a swept trailing edge.
function wing() {
  const f=new Forge();
  const palette=['#1d4d7e','#2379a5','#319aba','#96eaff'];
  for(let layer=0;layer<3;layer++) {
    const count=8-layer;
    for(let i=0;i<count;i++) {
      const s=i/(count-1), span=1-layer*.225;
      const a=V(.13+.39*(1-s),.1+.14*(1-s)+layer*.052,-.16-.1*s);
      const b=V(.19+span*(2-.64*s-1.01*s*s),span*(.42+.24*Math.cos(Math.PI*s)-.29*s),-.4-span*(.49+.78*s));
      const spine=t=>a.clone().lerp(b,t).add(V(.18,.22,-.03).multiplyScalar(Math.sin(t*Math.PI)*span));
      const across=V(.13+s*.9,-.48,-.55+s*.23).normalize();
      const g=new T.BufferGeometry(), pts=[], indices=[];
      for(let j=0;j<=10;j++) {
        const t=j/10, p=spine(t), w=span*(.055+.22*Math.sin(t*Math.PI))*(j===10?.025:1);
        pts.push(p.clone().addScaledVector(across,-w*.78),p.clone().add(V(0,.032,0)),p.clone().addScaledVector(across,w));
        const k=j*3; if(j) indices.push(k-3,k-2,k,k-2,k+1,k,k-2,k-1,k+1,k-1,k+2,k+1);
      }
      g.setFromPoints(pts);g.setIndex(indices);g.computeVertexNormals();
      f.piece(g,palette[layer+(i%2)],.62+layer*.18);
      f.curve([.12,.36,.65,.86,.98].map(v=>spine(v).add(V(0,.032,0)).toArray()),.006,layer===1?cream:ice,1.45);
      const p=spine(.77);
      f.gem(p.x,p.y+.038,p.z,.027,layer===2?gold:ice,1.8);
    }
  }
  const leading=[[0,.165,-.17],[.34,.29,-.15],[.93,.542,-.22],[1.4,.696,-.32],[1.93,.722,-.52],[2.21,.718,-.86]];
  f.curve(leading,.04,amber);
  f.curve(leading.map(([x,y,z])=>[x,y+.014,z-.025]),.021,cream);
  f.curve(leading.map(([x,y,z])=>[x,y-.042,z-.02]),.012,ice,1.72);
  f.gem(.32,.27,-.29,.111,gold,1,1.5);
  f.gem(.32,.27,-.35,.089,ice,2,1.48);
  return f.build();
}

// The shared wardrobe bakes its hand props into a single skinned draw. Reuse
// all its attributes and make a local index for hands-free poses and swaps.
function handsFree(model) {
  const shared=model.a.geo.gear, g=new T.BufferGeometry(), src=shared.index.array;
  const {skinIndex:bone,skinWeight:weight}=shared.attributes;
  const {hand_l:l,hand_r:r}=model.a.av.idx;
  const prop=i=>(bone.getX(i)===r||model.L.weapon!=='hammer'&&bone.getX(i)===l)&&weight.getX(i)===1;
  const out=new src.constructor(src.length);
  let n=0;
  for (let j=0;j<src.length;j+=3) {
    if(prop(src[j])&&prop(src[j+1])&&prop(src[j+2]))continue;
    out[n++]=src[j];out[n++]=src[j+1];out[n++]=src[j+2];
  }
  for(const [name,a] of Object.entries(shared.attributes))g.setAttribute(name,a);
  g.setIndex(new T.BufferAttribute(out.subarray(0,n),1));
  g.boundingSphere=shared.boundingSphere;
  return g;
}


function cord(mesh,from,to,r) {
  pivot.copy(to).sub(from);
  const d=pivot.length();
  mesh.position.lerpVectors(from,to,.5);
  mesh.quaternion.setFromUnitVectors(up,pivot.normalize());
  mesh.scale.set(r,d,r);
}

export class Armoury {
  constructor(fx) {
    this.fx=fx;
    this.shells = new Map();
    this.metal=lacquer();
    this.filament=new T.MeshBasicMaterial({color:new T.Color(1.4,2,1.83)});
    this.geos={blade:blade(),bow:bow(),arrow:fletchedArrow(),wing:wing(),rope:new T.CylinderGeometry(1,1,1,6),
      dagger:falchion(true),left:falchion(true,-1),sabre:falchion(false),polearm:glaive(),
      maul:maul(),crossbow:arbalest()};
    this.shade=new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 p;void main(){gl_FragColor=vec4(.011,.008,.043,.53*pow(max(0.,1.-dot(p,p)),2.));}`
    });
  }
  summon(kind,life,fn,delay=0){
    const spire=kind==='obelisk';
    const geo=spire?(this.geos.obelisk??=obelisk()):this.geos.blade;
    return this.fx.mesh('cloud-'+kind,geo,()=>this.metal,life,fn,{delay});
  }
  attach(m,root) {
    const mesh=(g,mat=this.metal)=>{
      const r=new T.Mesh(g,mat);r.visible=false;root.add(r);return r;
    };
    const type=m.L.weapon;
    const blade=type==='spear'?'polearm':type==='daggers'?'dagger':type==='bow'?'sabre':
      type==='hammer'?'maul':type==='crossbow'?'crossbow':'blade';
    const kit={
      model:m,gear:m.meshes.find(o=>o.name==='gear'),
      native:['spear','daggers','hammer','scythe','jian','bow','crossbow'].includes(type),
      blade:mesh(this.geos[blade]), bow:mesh(this.geos.bow),
      second:type==='daggers'?mesh(this.geos.left):null,
      wings:[mesh(this.geos.wing),mesh(this.geos.wing)],
      string:[mesh(this.geos.rope,this.filament),mesh(this.geos.rope,this.filament)],
      tether:mesh(this.geos.rope,this.filament),
      arrow:mesh(this.geos.arrow),
      shadow:mesh(this.fx.G.disc,this.shade),
      shield:this.fx.model(this.fx.G.sph,'shield','#69eaff','#ffe8b1',{a:.52,k:1,k2:1.6}),
      spread:0
    };
    kit.shield.visible=false;
    root.add(kit.shield);
    return kit;
  }
  update(actor,dt) {
    const {kit,u,m,dir,draw,block,reload}=actor;
    const {blade,second,bow,arrow,string,wings,tether,shield,shadow}=kit;
    const {x,y,z}=u;
    const armed=!u.dead&&!u.hook;
    const glide=armed&&u.glide;
    const aiming=armed&&draw>.24;
    const swinging=actor.bladeTime>0;
    const wielding=armed&&!aiming&&(!glide||swinging);
    const g=m.a.geo.gear;
    // Keep the inexpensive skinned props on distant rivals.
    const native=kit.native&&(m.L.weapon==='scythe'||!actor.closeWeapon);
    if(!native||!wielding){
      let shell=this.shells.get(g);
      if(!shell){shell=handsFree(m);this.shells.set(g,shell)}
      kit.gear.geometry=shell;
    }else kit.gear.geometry=g;
    // Palm centres in the two mirrored hand frames, inside the curled grip.
    hand.set(-.02,.06,0).applyMatrix4(m.b.hand_r.matrixWorld);
    offhand.set(.02,.06,0).applyMatrix4(m.b.hand_l.matrixWorld);
    blade.visible=wielding&&!native;
    if(second)second.visible=blade.visible;
    if(blade.visible) {
      blade.position.copy(hand);
      m.b.hand_r.getWorldQuaternion(blade.quaternion).multiply(grip);
      if(second){
        second.position.copy(offhand);
        m.b.hand_l.getWorldQuaternion(second.quaternion).multiply(grip);
      }
    }
    const arbalest=aiming&&m.L.weapon==='crossbow';
    bow.visible=string[0].visible=string[1].visible=aiming&&!arbalest;
    arrow.visible=aiming&&!arbalest&&reload<.173;
    if(arbalest){
      // Move the rail from the right wrist to the support palm along
      // the actual draw, including a short kick and a slower return.
      blade.visible=true;
      const lift=T.MathUtils.smoothstep(draw,.24,.87);
      const kick=actor.motion.force.rear.p;
      sight.setFromEuler(cant.set(Math.PI*.5-actor.pitch-.067*kick,dir,.04-.046*kick));
      axis.copy(up).applyQuaternion(sight);
      pivot.copy(offhand).addScaledVector(axis,-.153-.06*kick-.02*reload/.32);
      blade.position.copy(hand).lerp(pivot,lift);
      if(lift<1)m.b.hand_r.getWorldQuaternion(blade.quaternion).multiply(grip).slerp(sight,lift);
      else blade.quaternion.copy(sight);
    }else if(aiming){
      bow.position.copy(offhand);
      const kick=actor.motion.force.rear.p;
      bow.rotation.set(-actor.pitch+.139*kick,dir-.038*kick,-.09+.115*kick,'YXZ');
      // The string follows the nocking hand, then springs back on release.
      axis.set(0,0,1).applyQuaternion(bow.quaternion);
      const age=.32-reload;
      const twang=.056*Math.sin(age*116)*Math.exp(-age*27);
      pivot.copy(offhand).addScaledVector(axis,-.16+twang);
      hand.lerp(pivot,T.MathUtils.smoothstep(reload,.173,.222));
      for(let i=0;i<2;i++){
        target.set(0,i?.846:-.846,-.157).applyQuaternion(bow.quaternion).add(offhand);
        cord(string[i],target,hand,.004);
      }
      arrow.position.copy(hand);
      // Keep the nock on the string and rest the shaft just above the grip.
      // Blend toward the firing line as the draw reaches full tension.
      target.copy(offhand).sub(hand);target.y+=.036;
      target.normalize().lerp(axis,.57*draw).normalize();
      arrow.quaternion.setFromUnitVectors(forward,target);
    }
    shield.visible=armed&&block>.04;
    if(shield.visible){
      const motion=actor.motion,catchForce=motion.impact;
      // The maul's buckler is carried on the left; a shaft or paired
      // knives intercept with both wrists. Lean the deflection with the
      // planted forefoot and follow the arms as they absorb the blow.
      const maul=m.L.weapon==='hammer',foot=motion.guard.foot;
      const sn=Math.sin(dir),cs=Math.cos(dir);
      const share=maul?1:(m.L.weapon==='spear'||second) ? .5 : .23;
      pivot.copy(hand).lerp(offhand,share);
      const side=clamp((pivot.x-x)*cs-(pivot.z-z)*sn,-.206,.206)*block;
      const front=clamp((pivot.x-x)*sn+(pivot.z-z)*cs,.13,.62);
      const f=.49+front*.32-.18*catchForce;
      shield.position.set(x+f*sn+side*cs,y+1.08+.28*clamp(pivot.y-y-1,-.19,.28)-.058*catchForce,
        z+f*cs-side*sn);
      shield.rotation.set(-.084+.16*catchForce,dir+foot*(.096-.36*motion.parry*catchForce),
        foot*(.102+.195*catchForce),'YXZ');
      shield.scale.set(.825,1.06,.38-.17*catchForce).multiplyScalar(.7+.3*block+.14*catchForce);
      shield.material.uniforms.a.value=(u.guardTime<=.29&&!u.parryCD?.62:.34)*block;
    }
    tether.visible=!!u.hook;
    if(tether.visible){
      target.set(u.hook.x,u.hook.y+.25,u.hook.z);
      cord(tether,offhand,target,.017);
    }
    kit.spread+=(Number(!!glide)-kit.spread)*(1-Math.exp(-15*dt));
    for(let i=0;i<2;i++){
      const w=wings[i],s=i?1:-1;
      w.visible=kit.spread>.045;
      if(w.visible) {
        m.bonePos('spine_03',w.position);
        w.rotation.set(-.06,dir,s*(.055*Math.sin(m.t*4)-.83*(1-kit.spread)),'YXZ');
        w.scale.set(s*kit.spread,kit.spread,kit.spread);
      }
    }
    shadow.visible=!u.air&&(!u.dead||u.deadTime<1.1);
    shadow.position.set(x,y+.043,z);shadow.scale.set(1.25,1,1.25);
  }
  dispose(){
    // Actors clears live effects before the borrowed meshes reach this pool.
    for(const name of ['cloud-obelisk','cloud-blade']){
      for(const mesh of this.fx.pool[name]||[])mesh.removeFromParent();
      delete this.fx.pool[name];
    }
    for(const g of this.shells.values()) {
      // Only the index buffer belongs to the mode.
      g.attributes={};g.dispose();
    }
    this.shells.clear();
    for(const g of Object.values(this.geos))g.dispose();
    this.metal.dispose();this.shade.dispose();this.filament.dispose();
  }
}



