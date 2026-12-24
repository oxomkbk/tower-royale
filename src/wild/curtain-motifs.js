import * as T from 'three';

const {sin,cos,PI}=Math;
const ease=T.MathUtils.smoothstep;

// One indexed mesh per performance. Polylines are expressed in the figure's
// local space, with depth and width at each point. Cache all buffers before
// the first pose, including the strip scratch space. No texture uploads.
class Ribbons {
  constructor(scene,lite,win,strips){
    this.n=lite?22:52;
    const size=(this.n+1)*2*strips;
    this.path=new Float32Array((this.n+1)*4);
    const geo=new T.BufferGeometry();
    const attr=(name,n)=>{
      const a=new T.BufferAttribute(new Float32Array(size*n),n);
      geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage));return a;
    };
    this.xyz=attr('position',3);
    this.ink=attr('ink',4);
    const st=attr('uv',2).setUsage(T.StaticDrawUsage);
    const ix=[];
    for(let i=0;i<size;i+=2){
      const j=i/2%(this.n+1);
      st.setXY(i,j/this.n,-1);
      st.setXY(i+1,j/this.n,1);
      if(j)ix.push(i-2,i-1,i,i,i-1,i+1);
    }
    geo.setIndex(ix);
    // Straight alpha lets the deep outer edge read over the sunny plate.
    // The narrow white caustic and broader saturated edge share one pass.
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{reveal:{value:1},phase:{value:0},light:{value:1},charge:{value:0}},
      vertexShader:`
        attribute vec4 ink;
        varying vec4 pigment;
        varying vec2 st;
        void main(){
          pigment=ink;st=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float phase,light,charge,reveal;
        varying vec4 pigment;
        varying vec2 st;
        void main(){
          float v=abs(st.y),edge=1.-smoothstep(.0,1.,v);
          float aa=clamp(fwidth(st.y),.01,.22);
          float crest=1.-smoothstep(.0,.14+aa,v);
          float grain=.5+.5*sin(32.*st.x+6.*st.y-phase);
          float gild=(1.-smoothstep(0.,.065+aa,abs(v-.42-.08*grain)))*(1.-charge);
          float body=1.-smoothstep(.05,.52,v);
          float a=clamp(.46*edge+.49*body+.28*gild+.24*crest,0.,1.);
          float glint=1.-smoothstep(.0,.064,abs(fract(st.x-.086*phase)-.5));
          vec3 rgb=pigment.rgb*(.77+1.32*edge+.55*grain+.84*gild)
            +light*(crest*(vec3(1.82+charge*2.4)+pigment.rgb*1.65)+gild*vec3(.91,.73,.45)
            +glint*edge*vec3(1.55,1.26,1.1));
          float head=reveal*1.26-st.x;
          float stream=smoothstep(0.,.25,head);
          rgb+=light*vec3(1.46,.99,.65)*edge*(1.-smoothstep(.03,.17,abs(head-.12)));
          gl_FragColor=vec4(rgb,pigment.a*a*stream);
        }`
    });
    this.mesh=new T.Mesh(geo,mat);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=-4;
    scene.add(this.mesh);
    this.win=win;
  }
  begin(){
    this.cursor=0;
  }
  point(i,x,y,z,w){
    const p=this.path,k=i*4;
    p[k]=x;p[k+1]=y;p[k+2]=z;p[k+3]=w;
  }
  draw(color,opacity){
    if(opacity<.003)return;
    const {n,path:p,xyz,ink}=this;
    for(let i=0;i<=n;i++){
      const k=i*4,a=i?k-4:k,b=i===n?k:k+4;
      let dx=p[b]-p[a],dy=p[b+1]-p[a+1];
      const r=p[k+3]/Math.sqrt(.000001+dx*dx+dy*dy),j=this.cursor;
      dx*=r;dy*=r;
      xyz.setXYZ(j,p[k]-dy,p[k+1]+dx,p[k+2]);
      xyz.setXYZ(j+1,p[k]+dy,p[k+1]-dx,p[k+2]);
      ink.setXYZW(j,color.r,color.g,color.b,opacity);
      ink.setXYZW(j+1,color.r,color.g,color.b,opacity);
      this.cursor+=2;
    }
  }
  flush(t,glow,reveal){
    const {mesh,cursor,n}=this;
    mesh.visible=cursor!==0;
    if(!cursor)return;
    mesh.geometry.setDrawRange(0,cursor/(n+1)*3*n);
    mesh.material.uniforms.reveal.value=reveal;
    mesh.material.uniforms.phase.value=t*(this.win?6:3);
    mesh.material.uniforms.light.value=glow;
    for(const attr of [this.xyz,this.ink]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,cursor*attr.itemSize);
      attr.needsUpdate=true;
    }
  }
  dispose(){
    this.mesh.geometry.dispose();this.mesh.material.dispose();
  }
}

// The dragon is a small original gilded crest; the beard, body and
// contrails move independently around this carved profile.
function dragonHead(){
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=384;
  const g=canvas.getContext('2d');
  const gold=g.createLinearGradient(0,32,0,340);
  gold.addColorStop(0,'#fffbe0');gold.addColorStop(.36,'#ffdd79');
  gold.addColorStop(.6,'#e47a18');gold.addColorStop(1,'#7d2209');
  g.lineJoin='round';g.lineCap='round';
  function stroke(path,body,outline='#ffe48c',width=5){
    const p=new Path2D(path);
    if(body){g.fillStyle=body;g.fill(p)}
    g.strokeStyle=outline;g.lineWidth=width;g.stroke(p);
  }
  const red='#8a220c',white='#fff8c4';
  g.shadowBlur=10;g.shadowColor='#ff920e';
  // Antlers, russet mane, jaw, pearl fangs, brow and eye.
  stroke('M286 140 Q240 68 126 62 L176 81 Q63 82 22 31 Q46 94 138 100 Q240 106 286 161Z',gold);
  stroke('M250 148 Q121 89 35 111 Q119 122 132 157 Q51 135 16 186 Q76 162 120 207 Q58 210 26 266 Q76 230 149 248 Q126 267 89 337 Q168 265 261 266 L334 193Z',red);
  stroke('M268 219 Q294 300 416 277 L439 248 Q448 291 399 312 Q290 349 229 282 L177 311 L222 243Z',gold);
  stroke('M156 234 L201 200 L132 175 Q262 189 217 114 Q281 113 328 164 L400 176 Q442 146 462 198 L441 236 Q389 206 369 225 L315 221 L342 269 Q272 248 263 224 L224 235 L193 267 L197 229Z',gold);
  g.shadowBlur=0;
  stroke('M391 218 L408 255 L423 224 M325 227 L349 253 L355 228',white);
  stroke('M239 132 Q277 143 338 185 L308 203 L255 186 L277 181Z',red,'#ce6018',7);
  stroke('M281 174 L320 186 Q303 207 281 174Z',white,white);
  stroke('M425 199 Q451 180 441 206Z',red,red,4);
  stroke('M91 131 Q206 169 218 190 M78 185 Q138 177 175 204 M117 262 Q149 219 187 214 M362 290 L315 289',null,white,4);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const head=new T.Mesh(new T.PlaneGeometry(.82,.615),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:new T.Color(2.3,2.1,1.8)}));
  head.renderOrder=-2;return head;
}

const colors={
  // Victory accent / shadow, defeat residual light / cooled shadow.
  jianchen:[0x19eaff,0x1476ea,0x78d9f8,0x5782ea],
  lingxiao:[0xffaa1f,0xe8300a,0xf48040,0xa9392e],
  yueying:[0xff62c9,0x9639fc,0xf164b1,0x8436d2],
  zhuguang:[0x15edb7,0x038281,0x3acabd,0x198095],
  leisun:[0x9c55ff,0x4941fc,0x9c5efa,0x3a56df],
  zhenyue:[0xff6817,0xce1d08,0xf56922,0xb92c1c]
};
const strands={jianchen:12,lingxiao:12,yueying:12,zhuguang:30,leisun:26,zhenyue:30};
const count={jianchen:8,lingxiao:25,yueying:14,zhuguang:10,leisun:8,zhenyue:34};

export class CurtainMotif {
  constructor(scene,id,won,lite,geos){
    this.r=new Ribbons(scene,lite,won,strands[id]);this.id=id;
    this.paint=this[id];this.rock=id==='zhenyue';
    if(id==='lingxiao'){this.head=dragonHead();scene.add(this.head)}
    this.r.mesh.material.uniforms.charge.value=+(id==='leisun');
    this.won=won;
    this.c=new T.Color(colors[id][won?0:2]);
    this.shade=new T.Color(colors[id][won?1:3]);
    this.gold=new T.Color(won?0xffda78:0xffb574);
    this.tmp=new T.Object3D();
    this.borrowed=id==='jianchen'||id==='zhuguang';
    const rock=this.rock;
    const geo=this.borrowed?geos[id==='jianchen'?'blade':'arrow']:
      rock?new T.DodecahedronGeometry(1):new T.OctahedronGeometry(1);
    const mat=new T.MeshStandardMaterial({
      color:rock?0x30252c:this.borrowed?this.c:this.gold,
      emissive:rock?this.shade:this.c,
      roughness:rock?.68:.24,metalness:rock?.28:.58,vertexColors:this.borrowed,
      transparent:true,depthWrite:false
    });
    this.instances=new T.InstancedMesh(geo,mat,count[id]);
    this.instances.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.instances.renderOrder=rock?-5:-3;this.instances.frustumCulled=false;
    scene.add(this.instances);
  }
  frame(h,glow,t,answer){
    const {won,instances:batch,r}=this;
    this.h=h;
    this.rise=ease(h,-.26,.36);
    this.fade=ease(h,won?.93:.77,1.86);
    this.alpha=(.59+.41*glow)*ease(h,-.48,.08)*(1-this.fade);
    batch.visible=this.alpha>.005;r.mesh.visible=batch.visible;
    if(this.head)this.head.visible=batch.visible;
    if(!batch.visible){
      if(answer>.005)this.answer(t,glow,answer);
      return;
    }
    batch.material.opacity=this.alpha*(won?.94:.76);
    batch.material.emissiveIntensity=this.rock?.048+.13*glow*(1-ease(h,.02,.56)):
      (won?.43:.27)+glow*.44*(1-ease(h,.06,.73));
    r.begin();
    this.paint();
    r.flush(h,glow,ease(h,-.41,.16));
    batch.instanceMatrix.needsUpdate=true;
  }
  // As the portrait opens, the engraved arms catch light a second time.
  // Reuse the strike's empty vertex buffer; no second particle system or
  // fullscreen glow pass. The ribbons stay on the far side of the figure.
  answer(t,glow,weight){
    const {r,won,c,shade,gold,id}=this;
    const sweep=ease(t,2.93,4.27);
    const arc=won?sweep:1-sweep;
    const alpha=weight*(won?.91:.68)*(.62+.38*glow);
    const count=id==='zhuguang'?6:id==='zhenyue'?5:3;
    const relent=ease(t,3.08,4.27);
    r.begin();
    for(let i=0;i<count*2;i++){
      const side=i%2?1:-1,j=i>>1;
      const d=j/count;
      for(let q=0;q<=r.n;q++){
        const u=q/r.n,bulge=sin(u*PI);
        const depth=-.56+.28*bulge-.045*j;
        let x,y,w;
        switch(id){
          case 'jianchen':{
            // Paired currents rise from the point and turn back as mist.
            const a=u*2.36-.24+.55*arc;
            x=.11+(.96+.18*d)*sin(a);
            y=.86-(.51+.18*d)*cos(a)+.069*sin(u*9+d*4+arc*4);
            if(!won){
              x=.27+1.2*u;
              y=.16+.21*d+sin(5*u+2*d+4*sweep)*.11+.63*u*u*(1-relent);
            }
            w=j?.036:.127;
            break;
          }
          case 'lingxiao':{
            // The fading spiral is picked up by a second, reverse coil.
            const a=2.63*u-.59+.82*arc+.29*d;
            x=.12+(.89+.19*d)*sin(a);
            y=1.02-.68*cos(a)+.15*side*sin(u*7+3*arc+d);
            if(!won){
              x=.49+.59*d+sin(7*u+4*sweep+2*d)*.12;
              y=.11+u*(side<0?1.62:1.15)*(1-relent);
            }
            w=j?.041:.118;
            break;
          }
          case 'yueying':{
            // Two staggered crescents contract like shutters.
            const a=2.13*u+.53+side*.44*(arc-.5);
            const b=1.07-.28*arc+.16*d;
            x=b*sin(a);
            y=1.14+b*cos(a);
            if(!won){
              x=1.05*u;
              y=.19+.09*d+u*u*(1.23-.84*relent)+.086*side;
            }
            w=j?.027:.17;
            break;
          }
          case 'zhuguang':{
            // The bottom tier of the plumage unfolds after the crown.
            x=.17+u*(.87+.29*d)+.15*arc;
            y=.62+.31*d+(.55-d)*u-.31*bulge+.29*u*arc;
            if(!won){
              x=.22+u*(.57+d*.55);
              y=.22+.21*u+.34*bulge+.16*d+(1-relent)*u*(1.18-d);
            }
            w=j%2===0?.083:.032;
            break;
          }
          case 'leisun':{
            // Bolt, sheath and hairline conduction between the terminals.
            const a=u*2.14+.51;
            const b=.86+.13*d+.062*sin(18*a+3*arc+d)+.04*sin(61*a+d);
            x=b*sin(a);
            y=1.1+b*cos(a);
            if(!won){
              x=.37+.88*u;
              y=.72+.68*(b-.91)-.48*relent+.26*d-.35*bulge;
            }
            w=j?.033:.083;
            break;
          }
          default:{
            // Hammer wake. Alternating seams branch into tall flames.
            x=.34+d*.95+.18*u+.076*sin(7*u+d+5*arc);
            y=.025+u*(.56+.27*sin(8*d)+.57*arc);
            if(!won){
              x=.14+1.15*u;
              y=.09+.34*d+.035*sin(18*u+1.71*j)+.81*u*u*(1-relent);
            }
            w=j%2===0?.116:.052;
          }
        }
        r.point(q,side*x,y,depth,bulge*w);
      }
      r.draw(j===1?gold:j%2?shade:c,alpha*(won?1:.89));
    }
    r.flush(t,glow,1);
  }
  place(i,x,y,z,rx,ry,rz,w,l,d){
    const a=this.tmp;
    a.position.set(x,y,z);
    a.rotation.set(rx,ry,rz,'ZXY');
    a.scale.set(w,l,d);a.updateMatrix();this.instances.setMatrixAt(i,a.matrix);
  }
  // Sword pavilion. On defeat the point leads and the blades stagger
  // downwards, leaving a curtain of rain against the blue skyline.
  jianchen(){
    const {r,won,h,alpha,fade}=this;
    for(let i=0;i<8;i++){
      const s=i%2?1:-1,j=i>>1,k=ease(h-.056*j,-.32,.37);
      const a=s*(.499+.216*j)*(.49+.51*k),d=.23+.43*k+.58*fade;
      const x=won?d*sin(a):s*(.54+j*.32)+.2*(1-k);
      const y=won?.86+d*cos(a):2.14-(.94+.14*j)*k-.44*fade;
      const z=-.6-.11*j;
      const size=won?.69-.043*j:.54;
      this.place(i,x,y,z,0,.24*s,won?-a:PI-.15,size,size,size);
      for(let q=0;q<=r.n;q++){
        const u=q/r.n,b=u*1.5-.32;
        r.point(q,x+b*(won?sin(a):.15),y+b*(won?cos(a):.99),z-.09,
          (.11-.01*j)*sin(u*PI)*(.4+.6*k));
      }
      r.draw(j%2?this.c:this.shade,.87*alpha);
    }
    for(let i=0;i<4;i++){
      for(let q=0;q<=r.n;q++){
        const u=q/r.n,x=(u-.5)*3.7;
        const wave=sin(x*3+h*3+i*.76);
        r.point(q,x,won?.68+.081*i+wave*.17+.21*x*x:.06+.052*i+wave*.036,-.73-.26*cos(4*u+h),(.11-.02*i)*sin(PI*u));
      }
      r.draw(i===1?this.gold:this.c,alpha*.76);
    }
  }
  // The head travels from the outer shoulder towards the spear point.
  // A declining, opening helix unravels below the player in defeat.
  lingxiao(){
    const {r,won,h,alpha,fade,rise,head}=this;
    const phase=won?1.69+.45*rise+.39*h:.36+.13*h;
    const path=(u,wave)=>{
      const a=5.6*u+phase;
      this.x=(won?.91:.83)*cos(a)+wave*sin(a)+(won?.134:0);
      this.y=(won?1.49+.12*h:1.58-.78*rise-.51*fade)-1.35*u+.305*sin(a)+wave;
      this.z=-.85+.42*sin(a);
    };
    for(let i=0;i<8;i++){
      for(let q=0;q<=r.n;q++){
        const u=q/r.n;
        path(u,i?(i%2?1:-1)*(.045+.03*i)*sin(u*11+i*.3+phase):0);
        r.point(q,this.x,this.y,this.z-.008*i,
          (i?.069:.214)*(1-u)*(.86+.17*sin(u*25+i))*(won?1:.71));
      }
      r.draw(i===0?this.shade:i%3?this.c:this.gold,alpha*(i?.88:1));
    }
    path(0,0);
    const x=this.x,y=this.y,z=this.z;
    head.material.opacity=alpha;
    head.position.set(x+.064,y+.052,z+.1);
    head.rotation.z=won?-.17+.12*sin(2*h):-.39-.27*rise;
    head.scale.setScalar(won?.9:.72);
    // Floating whiskers and beard.
    for(let i=0;i<4;i++){
      for(let q=0;q<=r.n;q++){
        const u=q/r.n,b=i%2?1:-1;
        r.point(q,x+.31-u*(.7+.18*i),y+.075*b-.093+(.19+.036*i)*sin(u*7+i*.91)*sin(PI*u),z+.08,.012*(1-u));
      }
      r.draw(i%2?this.c:this.gold,.91*alpha);
    }
    for(let i=0;i<25;i++){
      const u=i/25;
      path(u,0);
      const a=5.6*u+phase;
      const size=(1-u)*.053;
      this.place(i,this.x,this.y,this.z+.06,0,a*3,Math.atan2(sin(a),cos(a)-.24),size,.127*(1-u),size);
    }
  }
  // Paired crescent cuts. In a loss the lower moon splits first, then
  // each rose crystal takes a different falling trajectory.
  yueying(){
    const {r,h,won,alpha,rise,fade}=this;
    const spin=won?.95*rise+.68*h:-.23*h;
    const fall=won?0:.31*rise+.56*fade;
    for(let i=0;i<(won?6:12);i++){
      const j=i%3,s=i%6<3?1:-1;
      for(let q=0;q<=r.n;q++){
        const u=q/r.n,v=won?u:u*.47+(i<6?0:.53);
        const a=spin+(v-.5)*2.82;
        const d=(won?.64:.5)+.19*rise+.17*fade+j*.093+.022*sin(a*4+h);
        const w=(j===0?.214:j===1?.018:.047)*sin(u*PI);
        r.point(q,s*d*cos(a)+s*fall*.43,1.32+s*d*sin(a)-fall*(i<6?.75:1.28),-.74+.28*cos(a),w);
      }
      r.draw(j===1?this.gold:s>0?this.c:this.shade,alpha*.97);
    }
    for(let i=0;i<14;i++){
      const a=i*2.4+spin,b=.83+.12*(i%4)+.19*fade;
      const k=.022+(i%3)*.007;
      this.place(i,b*cos(a),1.31+b*sin(a)-fall*(1+i*.06),-.6-.28*sin(a),i+h*3,a+2*h,a,k,k*2,k*.46);
    }
  }
  // Fold the wings from the shoulder blades; each pair of fletchings
  // encloses one of the actual arrows carried by the archer.
  zhuguang(){
    const {r,h,won,alpha,rise,fade}=this;
    for(let i=0;i<10;i++){
      const s=i%2?1:-1,j=i>>1;
      const open=ease(h-j*.046,-.27,.44),drop=won?0:.68*open+.23*fade;
      const dx=s*(.71+.119*j)*(.37+.63*open);
      const dy=won?(.97-.27*j)*open:.21-j*.17-drop;
      const x=s*(.16+.061*j+fade*.19),y=1.07+.083*j+.075*sin(h*3+j*.33)-drop*.58;
      const z=-.45-j*.07;
      const l=.67+.24*rise+.16*fade;
      this.place(i,x+dx*l,y+dy*l,z,-PI/2,0,-Math.atan2(dx,dy),.48,.48,.48);
      for(let side=-1;side<=1;side++){
        for(let q=0;q<=r.n;q++){
          const u=q/r.n,b=u*(1.04+.21*fade),w=sin(PI*u);
          const curve=.12*side*w-.29*w*(won?1:-1);
          r.point(q,x+dx*b,y+dy*b+curve,z+.24*w,side===0?.13*w:.029*w);
        }
        r.draw(side<0?this.gold:side?this.shade:this.c,alpha*.93);
      }
    }
  }
  // A persistent, forked discharge. Adjacent branches share the trunk's
  // curve at the fork point. Slowly drifting harmonics avoid strobing.
  leisun(){
    const {r,h,won,rise,fade,alpha}=this;
    const active=ease(h,-.23,.12);
    for(let i=0;i<8;i++){
      const j=i>>1,s=i%2?1:-1;
      const x=s*(.49+.174*j+.11*rise+.08*fade);
      const y=won?.55+.46*j+.14*sin(j*4+h*2):1.4+.25*j-(.94+.19*j)*rise-.24*fade;
      const z=-.49-.08*j;
      this.place(i,x,y,z,.5*h,h*2+i,s*(.51-.14*j),.042,.11+.083*rise,.041);
      for(let fork=0;fork<3;fork++){
        for(let q=0;q<=r.n;q++){
          const u=q/r.n,v=fork?.5+.5*u:u;
          const shift=fork?u*(fork===1?-.48:.58):0;
          const a=v*6.28+j*2.8+h*.8;
          const noise=.13*sin(a*1.7)+.07*sin(a*5)+.065*sin(a*10.8);
          const b=won?.27+(.59+j*.12)*active:.56*(1-.48*rise);
          r.point(q,x+s*(noise*v+.18*v+shift),y+v*b*(j%2||!won?-1:1)+shift*.51,z-.23*v,
            (fork?.031:.087)*(1-v*.71));
        }
        r.draw(fork?this.shade:this.c,alpha*(fork?.77:1));
      }
    }
    for(let i=0;i<2;i++){
      for(let q=0;q<=r.n;q++){
        const u=q/r.n,a=(u-.5)*PI;
        r.point(q,1.36*sin(a),.31+(won?.51*rise:.08)+(i?1:-1)*sin(a)*.36+.034*sin(49*a+h),-.44-.53*cos(a),.046*sin(PI*u));
      }
      r.draw(this.c,alpha);
    }
  }
  // A hammer blow forces basalt slabs up through open lava seams.
  // Defeat reverses the weight: columns break and sink into the court.
  zhenyue(){
    const {r,won,h,alpha,fade}=this;
    for(let i=0;i<10;i++){
      const s=i%2?1:-1,j=i>>1;
      const k=ease(h-j*.045,-.14,.24);
      const x=s*(.45+j*.197+.26*fade),z=-.66-.094*j;
      const height=(.37+.24*(j*3%5))*(won?k*(1-.54*fade):1.03-.76*k-.19*fade);
      const rot=.13+j*.065;
      this.place(i,x,height*.45,z,.14*sin(i),i,-s*rot,.188,height*.59,.171);
      for(let side=-1;side<=1;side++){
        for(let q=0;q<=r.n;q++){
          const u=q/r.n;
          const curve=side?u*rot+.11*sin(u*6+j+h*3):height*(u-.45)*rot+.029*sin(u*27+j);
          r.point(q,x+s*(curve+side*.092),.03+u*height*(side?1.46:1.02),z+.18,
            (side?.115:.032)*sin(PI*u));
        }
        r.draw(side===1?this.shade:side?this.c:this.gold,alpha);
      }
    }
    for(let i=10;i<34;i++){
      const u=ease(h-i%5*.034,-.1,1.26);
      const y=.09+(won?sin(PI*u):1-u)*(.74+.52*sin(i*13.57));
      const w=(.023+.013*(i%3))*(1-.75*u);
      this.place(i,(i%2?1:-1)*(.46+(i%5)*.17+.39*u),y,-.49+.057*(i%8),i+h*3,i*2,i-h,w,w*1.78,w);
    }
  }
  dispose(){
    this.r.dispose();
    if(this.head){
      this.head.geometry.dispose();this.head.material.map.dispose();this.head.material.dispose();
    }
    const m=this.instances;
    if(!this.borrowed)m.geometry.dispose();
    m.material.dispose();m.dispose();
  }
}
