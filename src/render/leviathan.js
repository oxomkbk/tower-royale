/**
 * Cloud whales. One skinned surface and one spray of lights per animal.
 * The two calves share their mother's mesh, enamel mask and point cloud.
 */
import * as T from 'three';
import { Rand } from './noise.js';
import { shared } from './terrain.js';

const TAU = Math.PI * 2;
const { sin, cos, PI } = Math;

// Fold a single half-pattern over the back and belly. The three channels
// hold the gilt linework, luminous enamel and shallow cut lines respectively.
function enamel() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0,0,2048,1024);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const gold = '#f00', jade = '#0f0', cut = '#00f';
  function draw(path, color, width) {
    const p = new Path2D(path);
    if (width) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(p);
    } else {
      ctx.fillStyle = color;
      ctx.fill(p);
    }
  }
  function drop(x,y,a,size,color) {
    ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(size,size);
    draw('M0 -1 Q.15 -.22 .65 0 Q.15 .22 0 1 Q-.15 .22 -.65 0 Q-.15 -.22 0 -1Z',color);
    ctx.restore();
  }
  function cloud(x,y,s,angle) {
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(s,s);
    // Auspicious ruyi head with a pair of trailing filaments.
    const crest='M386 -61 C224 19 170 -92 50 -54 C2 -132 -112 -80 -75 -24 C-163 -14 -131 62 -61 45 C-15 123 94 56 54 9 Q164 -28 231 -5';
    draw(crest,cut,15);
    draw(crest,gold,6);
    draw('M-63 -36 C-36 -84 42 -44 19 -11 C-2 15 -38 -15 -10 -23 M43 6 C-21 74 -17 5 -47 16 M52 -34 C152 -65 192 11 346 -48',gold,4);
    draw('M-80 8 C-155 41 -42 -27 10 24 Q3 45 -24 21',jade,5);
    draw('M72 26 Q132 -17 275 6 Q155 -3 72 26',gold);
    drop(112,36,0,13,gold);
    drop(133,33,0,6,jade);
    ctx.restore();
  }
  // Folds of the throat fan out from the mouth, then fade back into skin.
  for(let i=0;i<17;i++){
    const y=614+24*i;
    draw('M0 '+y+' Q316 '+(y+27)+' 689 '+(y-3)+' Q792 '+(y-9)+' '+(949+24*i)+' '+(y-3),cut,4);
  }
  draw('M0 538 C184 534 257 613 463 565 Q538 538 572 574',cut,14);
  draw('M0 545 C184 541 257 620 456 574',gold,3.5);
  draw('M0 523 Q237 524 304 557',jade,3);
  // Tiara, central jewel and the swept lines on the cheek.
  draw('M16 0 C158 76 95 240 347 429 Q258 302 468 110 C216 236 366 62 590 0',gold,5);
  draw('M58 0 Q130 66 165 186 C188 101 343 46 406 0 Q296 97 179 226 Q130 167 58 0',gold);
  draw('M131 0 Q216 122 291 0',gold,5);
  drop(207,0,PI/2,51,jade);
  draw('M307 387 Q373 463 487 451 C571 439 612 366 681 315 Q548 449 485 421 C433 416 364 429 307 387',gold);
  draw('M360 483 Q471 568 590 464 M523 534 Q638 449 722 483',gold,5);
  draw('M442 420 Q508 449 574 375 M530 556 Q605 487 652 506',jade,5);
  draw('M494 0 Q740 129 1006 14 Q1370 -107 1766 261',gold,4);
  cloud(401,246,.66,-.54);
  cloud(797,320,1.08,-.14);
  cloud(919,106,.58,.28);
  cloud(1164,449,.96,-.22);
  cloud(1346,249,.72,.04);
  cloud(1580,437,.78,-.18);
  cloud(1788,219,.54,.38);
  draw('M728 517 C904 489 963 386 1088 385 M1036 544 Q1248 622 1564 499 T2048 400',gold,6);
  draw('M801 527 C974 470 985 388 1053 414 M1107 567 C1481 679 1636 355 2048 440',jade,4);
  draw('M133 367 Q267 455 303 473 M1306 155 Q1500 113 1686 284',jade,4);
  const R=new Rand(583);
  for(let j=0;j<460;j++){
    const x=R.r(58,2030), y=R.r(10,572);
    if(x<628 && y>362)continue;
    drop(x,y,.05,R.r(1.6,5.7),R.n()<.76?jade:gold);
  }
  for(const [x,y,s] of [[643,193,22],[1044,348,18],[736,105,16],[1465,311,18],[1831,554,19],[274,268,18],[593,588,11]]) {
    drop(x,y,0,s,gold);
    drop(x,y,0,s*.62,jade);
  }
  // Paired feather lines and tiny inlaid pearls across the narrow tail.
  for(let i=0;i<6;i++){
    const x=1343+79*i, y=103+12*i;
    draw('M'+x+' '+y+' q125 33 165 130 q-71 -87 -165 -130',gold);
    drop(x+118,y+53,.57,11,jade);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.flipY=false;
  texture.anisotropy=4;
  return texture;
}

// Centre x, centre y, vertical radius, horizontal radius. Uneven station
// spacing gives the snout a rounded overhang and the tail a narrow peduncle.
const spine = [
  [8.72,.04,.013,.013],[8.56,.09,.59,1.02],[8.08,.16,1.07,1.70],
  [7.16,.19,1.54,2.13],[5.68,.22,1.93,2.43],[3.87,.19,2.22,2.62],
  [2.04,.12,2.38,2.68],[.05,.07,2.26,2.35],[-1.94,.01,1.94,1.94],
  [-3.93,-.06,1.46,1.39],[-5.85,-.15,1.00,.83],[-7.41,-.24,.67,.49],
  [-8.51,-.24,.45,.72],[-9.23,-.25,.19,1.05],[-9.72,-.23,.018,.07]
];

function profile(t) {
  const k=t*(spine.length-1), i=Math.min(spine.length-2,Math.floor(k)), f=k-i;
  const a=spine[Math.max(0,i-1)], b=spine[i], c=spine[i+1], d=spine[Math.min(spine.length-1,i+2)];
  return b.map((x,j)=>x+f*.5*(c[j]-a[j]+f*(2*a[j]-5*x+4*c[j]-d[j]+f*(3*(x-c[j])+d[j]-a[j]))));
}

function sculpt() {
  const pos=[], tex=[], kind=[], idx=[], seams=[];
  function grid(type, columns, rows, sample) {
    const base = pos.length/3;
    for(let i=0;i<=columns;i++) for(let j=0;j<=rows;j++) {
      const u=i/columns, v=j/rows;
      const [x,y,z,U=u,V=v]=sample(u,v);
      pos.push(x,y,z); tex.push(U,V); kind.push(type);
      if(type<4 && j===rows) seams.push([base+i*(rows+1),base+i*(rows+1)+rows]);
      if(i && j) {
        const f=base+i*(rows+1)+j, a=f-rows-2;
        idx.push(a,a+1,f, a,f,f-1);
      }
    }
  }
  function jewel(k,x,y,z,a,b,c) {
    grid(k,20,12,(u,v)=>[x+a*sin(v*PI)*cos(u*TAU),y+b*cos(v*PI),z+c*sin(v*PI)*sin(u*TAU)]);
  }
  grid(0,98,64,(u,v)=>{
    const [x,y,h,w]=profile(u), t=TAU*v, belly=Math.max(0,-cos(t));
    const pleat=1+.008*belly*cos(22*t)*Math.max(0,1-u*1.64);
    return [x,y+h*cos(t)*pleat,w*sin(t)*pleat,u,1-Math.abs(2*v-1)];
  });
  // Dorsal fin, swept and hooked back towards the tail.
  grid(3,22,20,(u,v)=>{
    const t=v*TAU, w=1-u;
    return [-2.68-u*2.76+cos(t)*1.83*w*w,1.1+2.17*u+.4*sin(PI*u),sin(t)*.41*w,u,(1+cos(t))*.5];
  });
  for(const side of [-1,1]) {
    const [x,y,h,w]=profile(.239);
    const z=(w-.036)*side, eyeY=y+.064*h;
    jewel(6,x,eyeY,z,.34,.27,.117);
    jewel(4,x,eyeY,z+.035*side,.274,.209,.14);
    jewel(7,x+.04,eyeY,z+.12*side,.122,.124,.077);
    jewel(4,x+.052,eyeY,z+.17*side,.058,.093,.041);
    jewel(5,x+.011,eyeY+.065,z+.2*side,.031,.031,.029);
    // Curved airfoil sections give each flipper a belly and thin trailing edge.
    grid(1,36,26,(u,v)=>{
      const a=v*TAU, q=cos(a), r=1-u;
      const sweep=2.79-3.56*u-4.33*u*u;
      const chord=(1.17+1.32*sin(PI*u))*(1-Math.pow(u,2.16));
      const arch=-.74-1.31*sin(u*PI)+.39*u;
      return [sweep+q*chord,arch+sin(a)*(.29+.14*sin(PI*u))*r+.32*q*r,
        side*(1.77+6.87*u+.54*u*q*(1-u)),u,(q+1)*.5];
    });
    // The flukes form two sickles with a notch at the centre.
    grid(2,33,24,(u,v)=>{
      const a=v*TAU, q=cos(a), chord=(.86+1.08*sin(PI*u))*(1-Math.pow(u,2.48));
      return [-8.99-.58*u-2.95*u*u+q*chord,-.26+.76*u*u+.32*sin(a)*(1-u)+.08*q*(1-u),
        side*(5.76*u+.64*u*q*(1-u)),u,(q+1)*.5];
    });
    // Two long, independently moving silk tassels on either side.
    for(const branch of [0,1]) grid(8,72,4,(u,v)=>{
      const len=branch?13:16.5, k=v*2-1;
      const spread=branch?3.47:1.64;
      const wave=u*9+branch*2.5;
      const width=(.085+.099*sin(u*PI))*(1-u*u);
      return [1.2-u*len,branch*.3+.97+(1.14*sin(wave)*u)+k*width*cos(wave),
        side*(1.27+spread*(1-Math.exp(-u*5))+sin(wave)*u+k*width*sin(wave)),u,v];
    });
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  geometry.setAttribute('kind',new T.Float32BufferAttribute(kind,1));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  // Match shading where the UVs wrap over the spine and each leading edge.
  const normal=geometry.attributes.normal;
  const a=new T.Vector3(), b=new T.Vector3();
  for(const [i,j] of seams){
    a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,j)).normalize();
    normal.setXYZ(i,a.x,a.y,a.z);
    normal.setXYZ(j,a.x,a.y,a.z);
  }
  geometry.computeBoundingSphere();
  geometry.boundingSphere.radius+=2.7;
  return geometry;
}

// The same displacement follows the back, flukes and the origin of the wake.
// The flippers respond with a half-beat lag. The head and eyes move together.
const swim=/* glsl */`
  uniform float clock;
  vec3 flex(vec3 p, float part, float u) {
    float tail = smoothstep(1.1,10.9,-p.x);
    float cycle = clock*1.52 + .254*p.x;
    p.y += sin(cycle)*tail*1.93;
    p.z += cos(cycle*.71)*tail*.32;
    if(part==1.) {
      p.y += 1.85*u*sin(clock*1.28+.92-u*2.04);
      p.z *= 1.-u*.061*cos(clock*2.56-u*1.6);
    }
    if(part==2.) p.y += sin(cycle-1.6)*u*u*.61;
    if(part==8.) {
      p.y += u*(.9*sin(clock*1.73-u*13.)+.51*cos(clock+1.14*p.z));
      p.z += 1.16*u*sin(clock*1.62-u*8.3);
    }
    return p;
  }
`;

function skinMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms, side:T.DoubleSide,
    vertexShader: /* glsl */ `
      ${swim}
      attribute float kind;
      varying float part;
      varying vec2 st;
      varying vec3 wp,wn;
      void main(){
        part=kind;
        st=uv;
        vec3 p=flex(position,kind,uv.x);
        vec4 world=modelMatrix*vec4(p,1.);
        wp=world.xyz;
        vec3 n=normal;
        // Correct the normal for the spinal bend and fin pitch.
        n.x-=n.y*(p.y-flex(position-vec3(.06,0.,0.),kind,uv.x).y)/.06;
        if(kind==1.) n.z-=n.y*sign(p.z)*.25*sin(clock*1.28+.92-uv.x*2.04);
        wn=normalize(mat3(modelMatrix)*n);
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: /* glsl */`
      uniform float clock;
      uniform sampler2D ink;
      uniform vec3 sunRay;
      uniform vec3 tone;
      varying float part;
      varying vec2 st;
      varying vec3 wp,wn;

      float hash(vec2 p){
        vec3 h=fract(p.xyx*.1031);
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
      float fog(vec2 v) {
        vec2 i=floor(v), f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      float seam(float x,float width){
        float aa=max(.0002,fwidth(x)*.62);
        return 1.-smoothstep(width-aa,width+aa,abs(x));
      }
      void main() {
        vec3 V=normalize(cameraPosition-wp);
        vec3 N=normalize(wn);
        N*=dot(V,N)<0.?-1.:1.;
        vec3 dir=normalize(.58*sunRay+vec3(.22,.94,.2));
        float lambert=max(0.,dot(N,dir));
        float rim=pow(1.-clamp(dot(N,V),0.,1.),2.6);
        float sheen=pow(max(0.,dot(normalize(dir+V),N)),32.);
        float t=st.x,v=st.y;
        float tide=.5+.5*cos(t*13.-clock*1.63-v*1.7);
        float gold=0.,jade=0.,edge=0.;
        vec3 c=vec3(.003,.025,.087);
        vec3 glow=vec3(0.);
        if(part<.5){
          // Deeper lazurite across the crown, opalescent flank and pleated ivory underside.
          vec2 q=st*vec2(13.,10.);
          float nebula=fog(q*.49)*.61+fog(q*1.66)*.29+fog(q*5.)*.1;
          float belly=smoothstep(.565,.755,v+.062*nebula+.043*sin(t*7.));
          float band=.045*sin(17.*t+2.*nebula);
          float astral=fog(q*3.3+sin(q.yx*4.11+clock*.12)*.77);
          float snout=smoothstep(.012,.21,t);
          astral=mix(.52,astral,snout);
          nebula=mix(.54,nebula,snout);
          vec3 mark=texture2D(ink,st).rgb;
          float wave=smoothstep(.23,.94,astral*.73+nebula*.48);
          float dust=smoothstep(.67,.96,astral)*smoothstep(.32,.86,tide);
          glow+=vec3(.03,.15,.24)*dust*(1.-belly);
          c+=vec3(.002,.032,.07)*wave;
          c=mix(c,vec3(.018,.188,.302),smoothstep(.04,.59,v+band));
          c+=smoothstep(.33,.79,nebula)*vec3(.005,.146,.112);
          c=mix(c*mix(.56,1.21,nebula),mix(vec3(.29,.51,.578),vec3(.76,.79,.73),v*v),belly);
          c*=mix(.9,.77+wave*.27,1.-.5*belly);
          c+=vec3(.001,.026,.023)*sin(t*46.+v*36.+astral*6.)*(1.-belly)*snout;
          c*=1.-mark.b*mix(.49,.11,belly);
          gold=mark.r;
          jade=mark.g;
          edge=.65;
          float lines=seam(v-.55+band*.3+.012*sin(t*51.),.002);
          c+=vec3(.068,.26,.22)*lines*smoothstep(.26,.6,t);
        } else if(part<3.5){
          float f=min(v,1.-v);
          float ray=abs(fract(v*13.+t*.77)-.5);
          float plume=pow(abs(sin(v*31.+t*5.5)),7.);
          float grain=fog(vec2(t*7.,v*16.));
          c=mix(vec3(.007,.047,.128),vec3(.009,.319,.367),smoothstep(.07,.92,t));
          c*=.63+plume*.31+grain*.36;
          c=mix(c,vec3(.27,.74,.64),smoothstep(.75,1.,t));
          c+=vec3(.012,.083,.085)*seam(ray,.052)*sin(3.14159*t);
          gold=max(1.-smoothstep(.004,.016,f),seam(f-.061,.006));
          float curl=v-.5-.18*sin(t*7.2);
          gold=max(gold,seam(abs(curl)-.096,.006)*sin(t*3.14));
          jade=seam(f-.034,.006)+plume*smoothstep(.53,1.,t)*.1;
          vec2 gem=vec2(fract(t*12.)-.5, (v-.5)*4.);
          float inlay=1.-smoothstep(.134,.195,abs(gem.x)+abs(gem.y));
          jade+=inlay*smoothstep(.15,.35,t)*(1.-smoothstep(.7,.95,t));
          if(part>2.5)gold=max(gold,seam(f-.15,.013));
          edge=.83;
        } else if(part<4.5) {
          c=vec3(.004,.005,.016);
        } else if(part<5.5) {
          c=vec3(1.3,1.52,1.2);
          jade=1.;
        } else if(part<6.5) {
          gold=.91;
        } else if(part<7.5) {
          c=vec3(.67,.25,.014);
          glow=vec3(2.,.95,.12);
        } else {
          c=vec3(.009,.413,.49);
          gold=1.-smoothstep(.038,.22,min(v,1.-v));
          jade=(.08+.34*tide)*(.27+.73*t);
          edge=.42;
        }
        vec3 silk=vec3(.46,.65,.76)+vec3(.8,.65,.43)*lambert;
        c*=silk;
        c+=.18*sheen+edge*rim*vec3(.1,.52,.67);
        c*=tone;
        vec3 gilt=vec3(.91,.481,.115)*(.86+.77*lambert+.37*tide)+sheen*1.52;
        c=mix(c,gilt,gold);
        glow+=jade*vec3(.22,1.78,1.64)*(.72+.51*tide);
        gl_FragColor=vec4(c+glow,1.);
      }`
  });
}

function spray() {
  const R=new Rand(1703);
  const positions=[];
  for(let i=0;i<712;i++){
    positions.push(R.n(),R.r(-1,1),R.n());
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.boundingSphere=new T.Sphere(new T.Vector3(-11,0,0),24);
  return g;
}

function stardust(uniforms) {
  return new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader: /* glsl */`
      ${swim}
      varying float bright,amber,star;
      uniform float scale;
      void main(){
        float seed=position.z;
        float age=fract(position.x+clock*(.096+seed*.062));
        float side=sign(position.y);
        float y=abs(position.y);
        float wing=step(.56,seed);
        float ageWave=clock-age*4.38;
        star=step(.6,fract(seed*18.));
        vec3 start=mix(vec3(-8.8,-.3,side*(.45+y*4.43)),vec3(-4.1,-.51,side*(5.9+y*2.15)),wing);
        vec3 p=start;
        p.x-=age*(13.+7.*seed);
        p.y+=mix(1.8*sin(ageWave*1.52-2.3),1.8*sin(ageWave*1.28-1.1),wing);
        p.z+=age*age*4.2;
        p.yz+=vec2(cos(seed*96.+clock*.57),sin(y*51.+age*5.))*age*(3.7*y+.94);
        p.y+=age*age*3.2;
        // A second trail hugs the beat of the tail. Give each fleck the
        // phase it had on release to avoid a rigid, attached sparkle tube.
        if(star<.5){
          float a=clock-age*5.16;
          p=vec3(-10.-age*17.,1.75*sin(a*1.52-2.66),side*(2.54+1.42*seed));
          p.z+=age*age*3.8;
          p.yz+=vec2(cos(y*49.+clock*.4),sin(seed*47.))*(.17+age*1.02);
        }
        vec4 q=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        gl_PointSize=clamp((star<.5?510.+420.*seed:93.+312.*pow(seed,4.))*scale/max(3.,-q.z),1.2,46.);
        bright=smoothstep(0.,.106,age)*(1.-age)*(.81+.48*sin(clock*4.6+seed*53.));
        amber=step(.6,fract(position.y*15.3));
      }`,
    fragmentShader: /* glsl */`
      varying float bright,amber,star;
      void main(){
        vec2 p=abs(gl_PointCoord-.5)*2.;
        float r=dot(p,p);
        float light=exp(-r*4.)*.25+exp(-r*42.)*2.4;
        light+=max(0.,1.-r)*.76*exp(-min(p.x,p.y)*24.);
        vec3 tint=mix(vec3(.12,1.06,1.53),vec3(1.74,.87,.25),amber);
        if(star<.5){
          tint=vec3(.068,.72,1.);
          light=.082*exp(-r*4.6)+.61*exp(-r*190.);
        }
        gl_FragColor=vec4(tint,bright*light);
      }`
  });
}

/**
 * Mount on the photo scene and call userData.update(seconds) once per frame.
 * For a rail shot, call userData.pose(camera.position,target,shot) after update.
 * A direct time function keeps the same frame on pause, seek and slow motion.
 */
export function leviathan() {
  const root=new T.Group();
  root.name='云海游鲲';
  const body=sculpt(), points=spray();
  const ink={value:enamel()};
  function animal(size, tint, phase, delay, height, radius) {
    const whale=new T.Group();
    whale.scale.setScalar(size);
    const uniforms={
      ink, tone:{value:new T.Color(tint)}, sunRay:shared.sunDir,
      clock:{value:phase}, scale:{value:size}
    };
    const skin=new T.Mesh(body,skinMaterial(uniforms));
    const wake=new T.Points(points,stardust(uniforms));
    wake.renderOrder=6;
    whale.add(skin,wake);
    root.add(whale);
    return {whale,uniforms,phase,delay,height,radius};
  }
  const pod=[
    animal(1,0xffffff,0,0,0,0),
    animal(.61,0xb8fff1,1.7,.26,5,8),
    animal(.42,0xffbadf,3.8,.277,-4.1,-5.8)
  ];
  const lead=pod[0].whale;
  Object.defineProperty(root.userData,'lead',{value:lead});
  let lastTime;
  const update = seconds=>{
    if(seconds===lastTime)return;
    lastTime=seconds;
    for(const {whale,uniforms,phase,delay,height,radius} of pod) {
      const a=.074*seconds-delay;
      const x=50+radius, z=43+radius;
      const heave=.31*seconds+phase;
      whale.position.set(x*sin(a),27+height+1.46*sin(heave),-z*cos(a));
      const yaw=-Math.atan2(z*sin(a),x*cos(a));
      const pitch=.116*cos(heave);
      whale.rotation.set(.096*sin(heave*.88+phase),yaw,pitch,'YZX');
      uniforms.clock.value=seconds+phase;
    }
  };
  root.userData.update=update;
  // Use only the horizontal heading to keep the horizon steady during a beat.
  const up=new T.Vector3(0,1,0);
  root.userData.pose=(eye,target,shot='wide')=>{
    if(shot==='close'){
      eye.set(15.6,2.6,15.7);
      target.set(1.2,.05,0);
    } else if(shot==='sky'){
      eye.set(-6.8,-6.5,37.2);
      target.set(-4.2,.7,0);
    } else if(shot==='back'){
      eye.set(-25.4,8.8,15.2);
      target.set(-2.1,0,0);
    } else {
      eye.set(13.2,6.3,33.5);
      target.set(-3.9,.1,0);
    }
    eye.applyAxisAngle(up,lead.rotation.y).add(lead.position);
    target.applyAxisAngle(up,lead.rotation.y).add(lead.position);
    root.localToWorld(eye);
    root.localToWorld(target);
  };
  update(0);
  return root;
}
