/** Sky and horizon are shaded at scene resolution before bloom. The sky
 * is a projection of a hemisphere, independent of the camera's position.
 * Cliffs and cloud banks, in contrast, have parallax during flight. */
import * as T from 'three';
import { shared, groundY, EXT } from './terrain.js';
import { fbm, smooth, Rand } from './noise.js';
import { tex } from './assets.js';

const common=/* glsl */`
  uniform float time, daylight;
  uniform vec3 skyTint;
  uniform sampler2D mist;
  const vec3 moonAxis=vec3(.587,.328,.767);
  float field(vec2 p){
    return dot(textureLod(mist,p,0.).rgb,vec3(.56,.29,.15));
  }
  vec3 horizonColor(){
    return daylight<.5 ? mix(skyTint,vec3(.231,.124,.41),.58) :
      mix(skyTint*1.16,vec3(1.46,.59,.29),daylight-1.);
  }
`;
const skyFS=common+/* glsl */`
  varying vec3 ray;
  vec3 hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.xxy+q.yxx)*q.zyx);
  }
  vec3 stars(vec2 grid,float threshold,float size){
    vec3 rnd=hash(floor(grid));
    vec2 d=fract(grid)-(.14+.72*rnd.xy);
    vec2 uv=d/size;
    float intensity=exp(-dot(uv,uv)*4.);
    float spike=exp(-7.*length(uv))+.22*exp(-length(uv)*.93-min(abs(uv.x),abs(uv.y))*19.);
    float lum=step(threshold,rnd.z)*(.86+.31*sin(time*(.66+rnd.y*2.)+rnd.z*582.));
    return mix(vec3(.73,1.,1.41),vec3(1.51,1.,.65),rnd.x*rnd.x)*(intensity+spike)*lum;
  }
  // Three scales of impact basins cut into the lunar maria.
  float basin(vec2 p){
    vec3 seed=hash(floor(p));
    vec2 uv=fract(p)-(.31+.38*seed.xy);
    float d=length(uv)/(.079+.208*seed.z);
    float lip=exp(-37.*(d-1.)*(d-1.));
    return seed.z*(.21*lip+.16*uv.y*lip-.165*(1.-smoothstep(.68,1.,d)));
  }
  vec3 moon(vec2 uv){
    vec3 n=vec3(uv,sqrt(max(0.,1.-dot(uv,uv))));
    vec2 plane=uv/(1.+n.z);
    float patches=field(plane*.45+vec2(.55,.23));
    float relief=field(plane*1.46);
    float sea=smoothstep(.438,.58,patches*.77+relief*.23);
    float detail=basin(plane*6.94)+.89*basin(plane*17.)+.56*basin(plane*39.);
    float lum=(.27+.51*sea+detail+.48*relief)*(1.+.23*n.y+.17*n.x);
    return mix(vec3(.56,.94,1.25),vec3(1.21,1.12,.91),sea)*lum+vec3(.94,.91,.62)*pow(1.-n.z,3.);
  }
  // Two inclined ecliptics, a calendar of 28 lunar mansions and a
  // slowly moving pearl. Radii are expressed in apparent lunar radii.
  float wire(float d,float px){
    float w=max(.007,px);
    return (1.-smoothstep(.0,w,abs(d)))*min(1.,.013/w);
  }
  vec3 astrolabe(vec2 p,float px){
    float r=length(p),theta=atan(p.y,p.x);
    float t=theta+.021*time;
    float lunar=abs(fract(t*4.456338+.5)-.5);
    float jade=abs(fract(t*1.1140845+.5)-.5);
    float notch=abs(fract(t*17.82535+.5)-.5);
    float major=1.-smoothstep(.012,.034,jade);
    float bells=length(vec2(lunar*.303,r-1.342));
    float filigree=wire(r-1.155,px)*.65+wire(r-1.296,px)*.38;
    filigree+=wire(r-1.182,px)*smoothstep(.42,.81,sin(7.*t));
    filigree+=wire(.074*notch,px)*.21*(1.-smoothstep(.021,.033,abs(r-1.238)));
    filigree+=wire(.3*lunar,px)*.48*(1.-smoothstep(.051,.068,abs(r-1.237)));
    filigree+=wire(bells-.018,px)*(.62+major);
    float diamond=abs(jade)*1.34+abs(r-1.415)*.48;
    filigree+=wire(diamond-.047,px*.64)+.54*exp(-diamond*68.);
    vec2 a=mat2(.944,-.33,.33,.944)*p;
    vec2 b=mat2(.961,.277,-.277,.961)*p;
    float arc=length(a*vec2(.346,1.17));
    float trail=length(b*vec2(.445,1.45));
    float track=wire(arc-1.,px)*.84+wire(arc-1.032,px)*.27+wire(trail-1.,px)*.47;
    float turn=time*.119;
    vec2 pearl=a-vec2(cos(turn)/.346,sin(turn)/1.17);
    float dotLight=exp(-length(pearl)*24.)*2.+.41*exp(-length(pearl)*6.);
    float halo=exp(-abs(1.15-r)*10.)*.14+.11*exp(-abs(arc-1.)*66.);
    return vec3(1.72,.79,.246)*(filigree+track+halo+dotLight)+
        vec3(.37,.59,.76)*(major*exp(-bells*14.)+dotLight);
  }
  vec3 curtain(float theta,float altitude,float k){
    // Integer frequencies and wrapped texture coordinates keep the
    // northern seam invisible even when orbiting the full sky.
    float phase=time*.128+k*3.7;
    float a=theta-.69;
    float fold=sin(4.*a+1.42+phase*.29+.5*sin(a*6.-phase));
    float detail=sin(a*11.+phase+.72*cos(a*8.+phase*.49));
    float edge=.359+.223*k+.124*fold+.025*detail+.012*sin(a*23.-phase);
    float y=altitude-edge;
    if(y<-.165||y>.63)return vec3(0.);
    float wave=.5+.5*sin(a*5.+phase*.32+1.03);
    vec2 uv=vec2(theta*.95492966+.008*time+.07*fold+.014*detail-.19*y,.21*y+phase*.04);
    vec3 fibers=textureLod(mist,uv,0.).rgb;
    float brush=textureLod(mist,uv*vec2(6.,.78),0.).g;
    float slats=smoothstep(.31,.67,dot(fibers,vec3(.24,.38,.38))+.34*brush-.17);
    float fringe=exp(-abs(y-.006)*106.);
    float diffuse=exp(-abs(y)*21.);
    float body=exp(-max(0.,y)*(9.42-3.4*fibers.r))*smoothstep(-.009,.022,y);
    float energy=body*(.047+.65*slats+.22*brush)+.34*fringe+.159*diffuse;
    vec3 cyan=mix(vec3(.013,.85,.79),vec3(.055,.32,.89),wave);
    vec3 rose=mix(vec3(.84,.072,.43),vec3(.29,.037,.73),wave);
    vec3 col=mix(cyan,rose,clamp(smoothstep(.015,.168,y)+.71*k,0.,1.));
    float pulse=.52+.48*sin(a*6.-phase*.44+.31);
    return col*energy*(.45+.71*pulse)*(1.-.22*k);
  }
  vec3 meteor(vec3 r,float k){
    float clock=time*.194+k;
    float t=fract(clock);
    vec3 h=hash(vec2(floor(clock),k));
    if(t>.52)return vec3(0.);
    float angle=k<.5?.79+.64*(h.x-.5):6.283*h.x;
    vec3 dir=vec3(cos(angle),0.,sin(angle));
    vec3 side=vec3(-dir.z,0.,dir.x);
    float dt=t*2.85;
    vec3 point=normalize(dir+vec3(0.,.594+.37*h.y-.416*dt,0.)+side*(dt-.51)*.79);
    vec3 move=normalize(side*.79-vec3(0.,.416,0.));
    vec3 diff=r-point;
    float v=-dot(diff,move);
    float width=abs(dot(diff,normalize(cross(move,point))));
    float glow=exp(-length(diff)*211.);
    float trail=exp(-max(v,0.)*9.)*(exp(-width*892.)+.122*exp(-width*147.))*smoothstep(-.003,.003,v);
    vec3 color=mix(vec3(.69,1.45,1.96),vec3(2.,.98,.34),h.y);
    return color*(trail+glow*3.6)*smoothstep(.0,.065,t)*(1.-smoothstep(.343,.52,t))*
      smoothstep(.87,.96,dot(point,r));
  }
  void main(){
    vec3 r=normalize(ray);
    vec3 axis=normalize(moonAxis);
    float a=length(axis-r);
    float pixel=max(.00052,length(dFdy(r)));
    vec3 c=horizonColor();
    if(r.y<-.07){gl_FragColor=vec4(c,1.);return;}
    vec2 uv=r.xz/(1.+abs(r.y));
    vec2 at=r.xz/max(.153,r.y+.147);
    vec2 drift=vec2(time*.00149,0.);
    vec2 cloud=vec2(at.x*.156,at.y*.289)+drift;
    vec3 weather=textureLod(mist,cloud*.54,0.).rgb;
    cloud+=weather.gr*.18;
    float vapor=field(cloud)*.54+field(cloud*3.8+drift)*.26+weather.r*.2;
    float shadow=field(cloud+vec2(.019,-.024));
    float rim=clamp(.41+3.75*(vapor-shadow),0.,1.);
    float fringe=smoothstep(.482,.657,vapor);
    float density=smoothstep(.462,.59,vapor)*(.91-.78*smoothstep(.08,.59,r.y));
    if(daylight>.5){
      float dusk=daylight-1.;
      float h=smoothstep(.041,.543,r.y);
      c=mix(c*.73,mix(vec3(.054,.224,.572),vec3(.074,.032,.194),dusk),sqrt(h));
      vec3 ice=mix(vec3(.79,.95,1.09),vec3(.97,.346,.23),dusk);
      vec3 gold=vec3(1.42,.75,.36);
      c+=gold*exp(-a*6.8)*.87;
      vec3 lit=ice*(.41+.37*fringe+.48*rim)+gold*exp(-a*3.8)*(1.54-fringe);
      lit+=mix(vec3(.64,.81,.92),gold,dusk)*rim*exp(-abs(vapor-.53)*23.)*.52;
      c=mix(c,lit,density);
      c+=vec3(4.7,3.16,1.87)*(1.-smoothstep(.039,.041,a))*(1.-density*.65);
    }else{
      float ang=atan(r.x,r.z);
      float alt=asin(clamp(r.y,-1.,1.));
      float starlight=smoothstep(.11,.334,r.y);
      c=mix(c,vec3(.009,.015,.075),smoothstep(.077,.315,r.y));
      c=mix(c,vec3(.003,.004,.033),smoothstep(.32,.85,r.y));
      vec3 warp=textureLod(mist,uv*.83,0.).rgb-.5;
      vec2 cloudUV=uv+.047*warp.gb;
      float lane=dot(r,normalize(vec3(.476,.45,-.74)))+.17*warp.r+.09*warp.g;
      float band=exp(-abs(lane)*7.2);
      float gas=field(cloudUV*1.6)*.42+field(cloudUV*4.4)*.26+field(cloudUV*11.27)*.2+field(cloudUV*23.)*.12;
      float rift=smoothstep(.005,.041,abs(lane+.176*(gas-.47)));
      vec3 nebula=mix(vec3(.037,.208,.64),vec3(.65,.092,.392),smoothstep(-.186,.188,warp.r+.4*warp.b));
      c+=nebula*band*(.046+1.1*smoothstep(.414,.655,gas))*(.53+.47*rift);
      c+=vec3(.77,.38,.26)*exp(-abs(lane)*16.)*smoothstep(.459,.706,gas);
      c+=(curtain(ang,alt,0.)+curtain(ang,alt,1.))*smoothstep(.06,.27,a);
      c+=starlight*(stars(uv*34.,.93,.145)*2.64+stars(uv*112.,.82,.134)*.92+
          stars(uv*287.,.49,.2)*band*.73);
      c+=meteor(r,.0)+meteor(r,.49)+meteor(r,1.34);
      c+=vec3(.038,.124,.29)*exp(-a*4.2)+vec3(.42,.87,1.25)*exp(-a*23.);
      if(a<.26){
        vec3 east=normalize(cross(axis,vec3(0.,1.,0.)));
        vec2 lunar=vec2(dot(east,r),dot(cross(east,axis),r))/.076;
        float radius=length(lunar);
        if(radius>1.)c+=astrolabe(lunar,pixel/.076);
        if(radius<1.02)c=mix(c,moon(lunar),1.-smoothstep(.989,1.009,radius));
      }
      vec3 wisp=mix(vec3(.037,.035,.111),vec3(.135,.057,.176),fringe);
      wisp+=exp(-a*5.8)*vec3(.17,.283,.503)+rim*vec3(.118,.091,.189);
      c=mix(c,wisp,density*.55*smoothstep(.084,.21,a));
    }
    gl_FragColor=vec4(mix(horizonColor(),c,smoothstep(-.07,.088,r.y)),1.);
  }
`;

export function firmament(noise){
  const m=new T.ShaderMaterial({
    uniforms:{daylight:{value:0},skyTint:{value:new T.Color()},mist:{value:noise},time:shared.time},
    depthWrite:false,depthFunc:T.LessEqualDepth,
    vertexShader:/* glsl */`
      varying vec3 ray;
      void main(){
        ray=vec3(position.xy/vec2(projectionMatrix[0][0],projectionMatrix[1][1]),-1.)*mat3(viewMatrix);
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:skyFS
  });
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),m);
  mesh.frustumCulled=false;mesh.renderOrder=3;
  return mesh;
}

/** Successive square rings follow the terrain boundary, then descend to
 * the cloud sea and rise in three mountain ranges. Faces are emitted back
 * to front as seen from the valley. The distance falloff is evaluated here
 * instead of resolving a second, much denser fog in the post-process. */
function ranges(){
  const count=632,rows=94;
  const points=[],idx=[];
  for(let j=0;j<=rows;j++){
    const t=j/rows;
    const distance=EXT-.37+247*t**1.43;
    for(let i=0;i<count;i++){
      const a=2*Math.PI*i/count,dx=Math.sin(a),dz=Math.cos(a),m=Math.max(Math.abs(dx),Math.abs(dz));
      const scale=distance/m;
      const x=dx*scale,z=dz*scale;
      let y=0;
      if(distance<119){
        // A shallow overlap covers the terrain's last row of triangles.
        const e=groundY(dx*(EXT-.1)/m,dz*(EXT-.1)/m);
        y=(e+.12)*(1.-smooth(EXT,119,distance))-smooth(EXT,119,distance)*5;
      }else{
        const n=fbm(x*.018,z*.018,5),f=fbm(x*.062,z*.062,3);
        const k=distance+11*(f-.5)+19*(n-.5);
        const dome=(center,width)=>Math.max(0,1-((k-center)/width)**2);
        const folds=dome(151,29)*31+dome(219,39)*56+dome(306,48)*84;
        const body=smooth(.21,.75,n)*.94+.27;
        const crest=Math.abs(fbm(x*.028+62,z*.028,4)*2-1);
        const pillars=Math.pow(1.-crest,2.6)*.28;
        // Cut a lower pass below the moon. Extra ridges at medium
        // wavelength keep the fore-range distinct from the high peaks.
        const pass=1-.21*smooth(.985,.999,dx*.6077+dz*.7941);
        const rib=fbm(x*.094,z*.085,3)-.5;
        y=pass*folds*(body*.67+pillars+f*.23+rib*.17)+f*10-10;
        if(distance>331)y-=smooth(331,358,distance)*49;
      }
      points.push(x,y,z);
    }
  }
  for(let j=rows-1;j>=0;j--)for(let i=0;i<count;i++){
    const a=i+j*count,b=(i+1)%count+j*count;
    idx.push(a,a+count,b,b,a+count,b+count);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

const distantVS=/* glsl */`
  varying vec3 world, slope;
  void main(){
    world=position;
    slope=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const distantFS=common+/* glsl */`
  varying vec3 world, slope;
  uniform vec3 sun;
  void main(){
    vec3 N=normalize(slope);if(N.y<0.)N=-N;
    vec2 uv=world.xz*.007;
    vec2 drift=vec2(.00196,.00045)*time;
    float dist=length(world-cameraPosition);
    float m=max(abs(world.x),abs(world.z));
    vec3 haze=horizonColor();
    vec2 ridgeUV=vec2(uv.x-uv.y+.23*uv.x,world.y*.004)*3.;
    vec3 face=texture2D(mist,ridgeUV).rgb;
    float veins=face.r*.47+face.g*.31+face.b*.22;
    vec2 steps=world.xz*.011;
    float ledge=field(steps+.35);
    float fracture=field(ridgeUV*vec2(2.97,2.33)+vec2(face.r*.09,0.));
    float snow=smoothstep(39.,65.,world.y+veins*23.-13.)*smoothstep(.25,.79,N.y+.57*fracture-.26);
    float sunlit=max(0.,dot(N,sun));
    float trees=smoothstep(.32,.82,N.y)*smoothstep(.28,.62,ledge);
    vec3 cliff=mix(vec3(.077,.117,.178),vec3(.056,.148,.124),trees);
    cliff=mix(cliff,vec3(.765,.851,.93),snow);
    cliff*=.16+veins*.82+fracture*.87;
    vec3 moonSide=normalize(vec3(moonAxis.x,.491,moonAxis.z));
    float silver=max(0.,dot(N,moonSide));
    if(daylight<.5){
      cliff*=vec3(.21,.344,.66)*(.22+.34*sunlit+silver*.57);
      cliff+=vec3(.014,.046,.106)*silver*veins;
      cliff+=vec3(.029,.092,.144)*snow*fracture;
    }else{
      float dusk=daylight-1.;
      cliff*=vec3(.48,.72,1.)*(.36+sunlit*.78);
      cliff+=mix(vec3(.18,.19,.188),vec3(.4,.137,.056),dusk)*silver*veins;
    }
    float layer=smoothstep(115.,345.,m);
    float distanceFog=smoothstep(36.,377.,dist);
    float k=.057+.286*distanceFog+.202*layer;
    vec3 col=mix(cliff,haze,k);
    // Two crossing fields form pale bands of mist trapped in the passes.
    vec2 q=uv*1.18+drift;
    float cloud=field(q)*.61+field(q*2.4+drift)*.28+field(q*6.7)*.11;
    float y=world.y-9.-.069*(m-135.)-(cloud-.5)*35.;
    float veil=(1.-smoothstep(-4.,12.,y))*.84;
    float stream=exp(-abs(y*.23-2.1+face.g)*1.3)*smoothstep(.41,.6,ledge);
    vec3 frost=mix(haze*.38,haze*1.36,smoothstep(.289,.683,cloud));
    // Silver ribbons of cloud curl between the different ridgelines.
    float silk=field(vec2(uv.x-uv.y,world.y*.05)+drift*2.6+veins*.061);
    float thread=exp(-abs(y*.119-1.34+silk-.35)*1.82)*smoothstep(.32,.63,silk);
    float upper=exp(-abs(y*.132-2.87+face.g)*2.6)*smoothstep(.34,.64,cloud);
    if(daylight<.5){
      frost+=vec3(.003,.119,.15)*cloud;
      col+=vec3(.041,.016,.067)*exp(-abs(y)*.055);
    }
    col=mix(col,frost,min(.97,veil+.48*stream+.74*thread+.29*upper));
    col=mix(col,haze,smoothstep(283.,349.,m)*.53);
    gl_FragColor=vec4(col,1.);
  }`;

// Wisp banks cross the edge of the sculpted terrain. Their varying height
// softens both the cutaway at the river mouth and the high northern ridge.
function cloudBank(){
  const grid=new T.PlaneGeometry(690,690,112,112);
  grid.rotateX(-Math.PI/2);
  const p=grid.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),r=Math.max(Math.abs(x),Math.abs(z));
    p.setY(i,8+.049*(r-100)+9*(fbm(x*.019,z*.019,3)-.42)+smooth(92,108,r)*(1-smooth(110,153,r))*Math.max(4,Math.min(21,groundY(x,z)+3)));
  }
  grid.computeBoundingSphere();
  return grid;
}

const bankFS=common+/* glsl */`
  varying vec3 world;
  void main(){
    float m=max(abs(world.x),abs(world.z));
    float gate=smoothstep(88.,105.,m+13.*(field(world.xz*.011)-.5))*(1.-smoothstep(149.,260.,m));
    // Leave the waterfall channel open for the water and spray.
    gate*=smoothstep(13.,24.,length(world.xz-vec2(86.)));
    if(gate<.01 || distance(cameraPosition,world)<1.5)discard;
    vec2 drift=vec2(.0026,.00036)*time;
    vec2 q=world.xz*.0068+drift;
    vec2 flow=textureLod(mist,q*.85,0.).rg;
    q+=flow*.156;
    float p=.48*field(q)+.23*field(q*3.34+drift)+.19*field(q*7.33)+.10*flow.r;
    float alpha=smoothstep(.386,.611,p);
    float shade=field(q+vec2(.017,-.029));
    float silver=smoothstep(-.11,.2,p-shade);
    vec3 fog=horizonColor();
    vec3 col=mix(fog*.4,fog*1.19,alpha)*(.67+.67*silver);
    col+=mix(vec3(.027,.106,.191),vec3(.23,.23,.18),step(.5,daylight))*silver;
    // Thin the bank beyond the southeast falls so its underside doesn't cut
    // a straight line across the sky when looking up from under the bridge.
    float falls=smoothstep(66.,94.,min(world.x,world.z));
    vec3 view=cameraPosition-world;
    float angle=view.y/max(.5,length(view));
    gate*=mix(1.,.19*alpha,falls*(1.-smoothstep(114.,151.,m))*(1.-smoothstep(.02,.34,angle)));
    gate*=smoothstep(.012,.138,abs(angle));
    float fill=smoothstep(92.,108.,m)*(1.-smoothstep(120.,155.,m));
    gl_FragColor=vec4(col,gate*mix(.12+.67*alpha,.91+.09*alpha,fill)*smoothstep(.0,8.,length(view)));
  }`;

export function horizon(noise,sky,foliage){
  const group=new T.Group();
  const uniforms={...sky.material.uniforms,mist:{value:noise},sun:shared.sunDir};
  const mountains=new T.Mesh(ranges(),new T.ShaderMaterial({
    uniforms,vertexShader:distantVS,fragmentShader:distantFS,side:T.DoubleSide,depthWrite:false
  }));
  mountains.renderOrder=4;
  const cloud=new T.Mesh(cloudBank(),new T.ShaderMaterial({
    uniforms,vertexShader:distantVS,fragmentShader:bankFS,
    side:T.DoubleSide,transparent:true,depthWrite:false
  }));
  cloud.material.forceSinglePass=true;
  cloud.renderOrder=1;
  group.add(mountains,cloud,cascade(noise,sky,foliage));
  return group;
}

// The southeast river used to end abruptly at the edge of the map.
// Extend the stream behind the bridge, fold the surface up over a cliff
// and make the foam, spray and water veins follow a continuous UV.
function cascade(noise,sky,foliage){
  const group=new T.Group();
  group.position.set(86,0,86);group.rotation.y=-Math.PI*.75;
  const uniforms={...sky.material.uniforms,sun:shared.sunDir};
  function sheet(nx,ny,fn){
    const g=new T.PlaneGeometry(1,1,nx,ny);
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setXYZ(i,...fn(p.getX(i)*2,p.getY(i)+.5));
    g.computeVertexNormals();return g;
  }
  function shelf(x,z){
    const detail=fbm(x*.15,z*.15,4);
    const block=fbm(x*.34,z*.24,4);
    const chip=fbm(x*.95,z*.86,3);
    const flank=smooth(3.72,6.82,Math.abs(x)+1.9*(detail-.43));
    const body=smooth(-19,-5,z)*(1-smooth(-1.84,-.36,z))*13.94;
    const spur=(a,b,w,d)=>1-smooth(.27,1.14,Math.hypot((x-a)/w,(z-b)/d)+.58*(.52-block));
    const range=5+spur(-15,-8,10,10)*10+spur(-8,-3,6,9)*5+spur(12,-12,8,10)*6+
        spur(7,2,4,5)*4+spur(20,-4,8,9)*10+spur(-6,6,4,4)*2;
    const eroded=range+detail*7+block*5+chip*1.9-5.2;
    const stepped=eroded+.39*Math.sin(eroded*2.23);
    const span=smooth(-24,-12,z)*(1-smooth(1,11,z-detail*3));
    const height=body+flank*(span*stepped-body*.83);
    const offset=flank*(1.28*(block-.46)+.52*(chip-.5))*smooth(4.42,6.,Math.abs(x));
    return [x+offset,height*(1.-smooth(19,27,Math.abs(x)))-1.1,z+offset*1.45];
  }
  const cliffs=sheet(180,120,(u,v)=>shelf(u*27,v*36-24));
  const rock=new T.ShaderMaterial({
    uniforms:{...uniforms,stone:{value:tex('cliff_c')},bump:{value:tex('cliff_n')},lichen:{value:tex('forest_c')}},
    side:T.DoubleSide,
    vertexShader:distantVS,fragmentShader:common+/* glsl */`
    varying vec3 world,slope;uniform vec3 sun;
    uniform sampler2D stone,bump,lichen;
    void main(){
      vec3 n=-normalize(slope);
      vec3 w=pow(abs(n),vec3(4.));w/=dot(w,vec3(1.));
      vec3 p=world*.19;
      vec3 albedo=texture2D(stone,p.xy).rgb*w.z+texture2D(stone,p.zy).rgb*w.x+texture2D(stone,p.xz).rgb*w.y;
      vec2 a=texture2D(bump,p.xy).rg-.5,b=texture2D(bump,p.zy).rg-.5;
      float moss=smoothstep(.31,.86,n.y+field(p.xy*.34)*1.24-.57);
      n=normalize(n+1.32*(vec3(a,0.)*w.z+vec3(0.,b.yx)*w.x));
      vec3 herbs=texture2D(lichen,p.xz+p.y*.32).rgb*vec3(.41,.92,.81);
      vec3 c=mix(albedo,herbs+vec3(.001,.038,.009),moss);
      vec3 localSun=vec3(sun.z-sun.x,sun.y*1.414,-sun.x-sun.z)*.707;
      float light=.39+.85*max(0.,dot(n,localSun))+.25*max(0.,n.z);
      c*=mix(vec3(.44,.69,.92),vec3(1.22,1.13,1.),step(.5,daylight))*light;
      c+=vec3(.011,.112,.177)*exp(-max(0.,abs(world.x)-4.)*.53)*max(0.,1.-world.y*.058);
      c+=vec3(.013,.024,.027)*moss;
      gl_FragColor=vec4(c,1.);
    }`
  });
  group.add(new T.Mesh(cliffs,rock));
  // Fractured blocks project from the shelves and break up the waterline.
  // Bake them in cliff-local space so the rock texture runs across joints.
  const blocks=[],normals=[],sample=new T.IcosahedronGeometry(1,1);
  const rng=new Rand(373);
  for(let i=0;i<74;i++){
    const d=i%2?1:-1,bank=i<32;
    const x=d*rng.r(4.95,bank?6.23:12),z=rng.r(.65,bank?9:6);
    const [,h]=shelf(x,z);
    const vol=rng.r(.56,1.86);
    const b=sample.clone(),p=b.attributes.position;
    for(let j=0;j<p.count;j++){
      const a=p.getX(j),v=p.getY(j),w=p.getZ(j);
      p.setXYZ(j,a+.22*v,Math.min(.65,v+.09*a),w+.18*a*v);
    }
    b.scale(vol,vol*(bank?.92:1.62),vol*.88).rotateY(rng.r(0,6.28)).rotateZ(rng.r(-.39,.39));
    b.translate(x,bank?-.39:h-.27,z);
    b.computeVertexNormals();
    blocks.push(...p.array);
    for(const value of b.attributes.normal.array)normals.push(-value);
    b.dispose();
  }
  sample.dispose();
  const debris=new T.BufferGeometry();
  debris.setAttribute('position',new T.Float32BufferAttribute(blocks,3));
  debris.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  group.add(new T.Mesh(debris,rock));
  // Reuse the valley tree meshes and wind shaders, with a single batch per
  // part. Each trunk is rooted on a vertex of the actual displaced surface.
  if(foliage){
    const rng=new Rand(915);
    const trees=foliage.trees.children;
    for(const kind of ['pine','sakura']){
      const i=trees.findIndex(t=>t.material===foliage.mats[kind]);
      if(i<1 || trees[i-1].material!==foliage.bark)continue;
      const list=[];
      for(let j=0;j<(kind==='pine'?22:9);j++){
        const side=j%2?1:-1;
        const [x,y,z]=shelf(side*.3*Math.round(rng.r(17,64)),.3*Math.round(rng.r(-39,23)));
        if(y<5.3)continue;
        list.push({x,y:y-.35,z,s:rng.r(.42,.93),sy:rng.r(.88,1.12),ry:rng.r(-3,3),rz:side*.17});
      }
      if(list.length){
        const cluster=new T.Group();
        cluster.position.set(-32,0,-32);
        foliage.put(cluster,[trees[i-1],trees[i]].map(t=>[t.geometry,t.material]),
          list.map(t=>({...t,x:t.x+32,z:t.z+32})),{chunk:64,cast:false});
        group.add(cluster);
      }
    }
  }
  const water=sheet(26,52,(x,v)=>{
    const h=smooth(.38,.966,v);
    const wave=Math.sin(x*19.)*.042+Math.sin(x*29.+h*19.)*.028;
    const z=15.5*(1-smooth(0,.44,v))+.86*(1-h)**3+wave+.58*Math.sin(h*Math.PI)+.24*h-smooth(.91,1,v)*4.7;
    return [x*(4.43+1.27*(1-h)+1.64*(1.-smooth(.0,.37,v))),-.31+h*13.5+wave*1.46*h,z];
  });
  const flow=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:/* glsl */`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:common+/* glsl */`
      varying vec2 coord;
      void main(){
        vec2 p=coord;
        float x=abs(p.x-.5)*2.;
        float run=smoothstep(.227,.42,p.y);
        float spray=exp(-abs(p.y-.409+.068*(field(p*2.)-.5))*16.);
        vec2 uv=vec2(p.x*1.15,p.y*.29+time*.27);
        float y=field(uv)+.34*field(uv*3.);
        float streak=field(uv*vec2(2.,.94)+.4);
        vec3 white=mix(vec3(.43,.94,1.53),vec3(1.4),step(.5,daylight));
        vec3 c=mix(vec3(.013,.131,.207),white,(.26+.8*streak)*smoothstep(.45,.83,y));
        c=mix(vec3(.014,.084,.129)+.074*field(p*3.6+time*.083),c,.036+.83*run);
        float froth=field(p*vec2(2.,3.)+vec2(.0,time*.23));
        c+=white*(spray*(.21+.88*froth)+(.06+froth*.46)*smoothstep(.79,.95,p.y));
        c+=white*smoothstep(.64,.92,field(uv*vec2(12.,2.27)))*.42*run;
        float alpha=1.-smoothstep(.78,1.,x-.2*(streak-.5));
        alpha*=smoothstep(.0,.052,p.y)*(1.-smoothstep(.96,1.,p.y));
        gl_FragColor=vec4(c,alpha*mix(.88,1.,max(spray,smoothstep(.76,.9,p.y))));
      }`
  });
  flow.forceSinglePass=true;
  const river=new T.Mesh(water,flow);
  river.renderOrder=2;
  group.add(river);
  const mist=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:flow.vertexShader,
    fragmentShader:common+/* glsl */`
      varying vec2 coord;
      void main(){
        vec2 p=coord*2.-1.;
        vec2 drift=vec2(.035,-.072)*time;
        float f=field(p*vec2(.43,.21)+drift)*.72+field(p*.88+drift*.73)*.28;
        float fog=smoothstep(.27,.72,f)*(1.-smoothstep(.04,1.,dot(p,p)-.45*(f-.5)));
        gl_FragColor=vec4(.37,.82,1.17,fog*.64);
      }`});
  mist.forceSinglePass=true;
  const spray=new T.Mesh(sheet(12,6,(x,v)=>[x*7.,v*4.-1.15,1.55+1.4*(1.-x*x)+v]),mist);
  spray.renderOrder=3;
  group.add(spray);
  return group;
}
