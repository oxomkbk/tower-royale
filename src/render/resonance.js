/** A single draw for the whole battle. The cuts are modelled in impact space,
 * so the crest, trailing filaments and scattered shards also read from below. */
import * as T from 'three';
const MAX = 18;
const vertexShader = /*glsl*/`
attribute vec4 origin, flow, ink;
varying vec3 radiance;
varying vec2 edge;
varying float layer;
float hash(float f){return fract(sin(f*73.193)*6177.23);}
void main(){
  float t=origin.w, x=position.x, s=position.y, n=position.z;
  float power=flow.z;
  bool ult=flow.w>0.;
  float motif=abs(flow.w)-1.;
  bool frost=motif==9., storm=motif==8., blossom=motif==5.;
  bool ember=motif==6., star=motif==2., stone=motif==4.;
  float a=hash(n+37.), b=hash(n+77.), f=hash(n+52.);
  vec3 gold=vec3(1.,.48,.097);
  vec3 secondary=gold;
  if(frost)secondary=vec3(.126,.82,1.);
  if(blossom)secondary=vec3(1.,.195,.49);
  if(storm)secondary=vec3(.79,.34,1.);
  if(ember)secondary=vec3(1.3,.105,.018);
  if(motif==1.)secondary=vec3(.36,.33,1.05);
  if(star)secondary=vec3(.32,.85,1.);
  vec3 paint=mix(ink.rgb,secondary,step(.51,f)*.9);
  float h=1.-t, speed=1.-h*h*h;
  vec3 p;
  layer=0.;edge=vec2(x,s);
  if(n<5.){
    // Three main sweeps with a pair of split brush tips.
    float i=mod(n,3.), offset=step(2.5,n);
    float phase=x*(ult?3.38:2.33)+speed*(ult?3.4:1.37);
    float theta=ult ? i*2.09439+phase : -1.93+phase+i*2.05;
    float width=pow(max(0.,sin(x*3.14159)),.77);
    float r=(ult?1.13:0.28)+speed*(ult?2.48:1.67)+.17*i;
    r+=offset*.24+s*(.259-.206*offset)*width*h;
    float rise=ult? (.21+speed*(.3+x*x*2.5)+t*t*2.6) :
        (1.+.5*sin(theta+2.*i)+.95*(x-.5)+.28*i);
    if(storm){
      float jag=hash(floor(x*24.+.5)+n*79.);
      rise+=(jag-.5)*.94; r+=(jag-.5)*1.18;
    }
    if(ember){rise+=1.02*x*x*speed;r+=.16*sin(17.*x+i*2.);}
    if(stone||frost)r*=.9+.18*abs(fract(theta*.95)-.5);
    if(blossom||star)r*=.88+.14*sin(theta*(blossom?6.:5.)+t*3.2);
    if(motif==1.)rise+=.82*sin(theta*2.);
    p=vec3(cos(theta)*r+speed*(ult?0.:.82),rise+s*.09*width*h,sin(theta)*r);
    vec3 pigment=mix(ink.rgb,secondary,(i>1.5||offset>.5)?.95:.08);
    radiance=(pigment*(2.2+1.3*x)+vec3(.2,.138,.105))*h*width*(.84+.34*s);
  }else if(n<8.){
    // A short anamorphic glint at contact. Oriented to the viewing plane.
    float theta=flow.w*.371+n*1.047;
    vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);
    vec3 up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    vec3 axis=right*cos(theta)+up*sin(theta);
    float blink=max(0.,1.-t*3.25);
    p=(axis*((x-.5)*(n==5.?6.5:3.6))*sqrt(blink)+(right*sin(theta)-up*cos(theta))*s*.195*blink)*power;
    p.y+=ult?2.:1.45;
    radiance=(vec3(2.8,2.1,1.34)+paint*2.)*blink;
    layer=1.;
  }else if(n>=35.){
    // At full charge a corona unfolds into separate 3D petals. Paired
    // filaments make the outside edge read even when facing it edge-on.
    if(!ult){
      gl_Position=vec4(-3.,-3.,-3.,1.);
      radiance=vec3(0.);return;
    }
    float j=n-35.;
    float spread=sin(3.14159*x);
    float angle=j*.523599+t*(storm?1.85:.84)+x*x*(ember?1.:.58);
    float flutter=cos(3.14159*j);
    float len=(3.62+.74*flutter)*speed;
    float wide=(blossom?.66:.4)*spread*s;
    float r=1.24+x*len+wide*.4;
    float y=.23+(1.-x)*speed*(1.43+flutter*.83)+t*t*1.54;
    if(storm)y+=.72*hash(j*7.+floor(x*16.+.5));
    if(frost || stone){y+=x*x*2.26;r*=.8;}
    if(ember||blossom)y+=x*x*len*.6;
    if(motif==7.||motif==0.)wide*=.59;
    vec2 along=vec2(cos(angle),sin(angle));
    vec2 crest=along*r+vec2(along.y,-along.x)*wide;
    p=vec3(crest.x,y+wide*.38,crest.y);
    radiance=mix(ink.rgb,secondary,.5+.45*flutter)*spread*h*h*speed*3.3;
    layer=3.;
  }else{
    float life=min(1.,t/(.46+.54*b)), leap=life*(2.-life);
    float theta=ult?6.283*a:(a-.5)*3.35;
    float radius=ult?1.55+leap*(2.+b*1.9):.24+leap*(1.3+2.5*f);
    float len=(x-.46)*(.32+1.36*a*a)*(1.-life);
    if(storm||frost||motif==3.||motif==7.)len*=1.63;
    float side=s*(.052+.071*b)*max(0.,1.-abs(x-.5)*2.)*(1.-life);
    if(blossom||stone)side*=2.16;
    float alt=ult ? (.6+life*(2.4+b*4.2)) : (1.24+leap*(.55+b*2.45)-life*life*2.26);
    p=vec3(cos(theta)*(radius+len)-side*sin(theta),alt+len*(ult?2.:b-.37)+side,
      sin(theta)*(radius+len)+side*cos(theta));
    radiance=(paint*4.3+vec3(.76,.36,.105))*(1.-life*life)*(.7+.3*s);
    layer=2.;
  }
  if(layer!=1.){
    p.xz=mat2(flow.x,flow.y,-flow.y,flow.x)*p.xz*power;
    if(!ult)p.y=1.4+(p.y-1.4)*power;
  }
  radiance*=ink.a;
  gl_Position=projectionMatrix*viewMatrix*vec4(origin.xyz+p,1.);
}`;
const fragmentShader = /*glsl*/`
varying vec3 radiance;
varying vec2 edge;
varying float layer;
void main(){
  float fall=1.-abs(edge.y);
  vec3 c;
  if(layer<.5){
    float filament=max(0.,1.-abs(edge.y-.45)*4.);
    c=radiance*(.34*fall+1.14*filament*filament+pow(fall,5.));
  }else if(layer<1.5){
    float x=1.-abs(edge.x*2.-1.);
    c=radiance*x*x*fall*fall;
  }else if(layer<2.5)c=radiance*(.32+.68*fall);
  else c=radiance*(.14+.24*fall+1.08*pow(abs(edge.y),6.));
  gl_FragColor=vec4(c,1.);
}`;
export class Resonance {
  constructor(scene){
    const g=this.g=new T.InstancedBufferGeometry(), pos=[], idx=[];
    for(let n=0;n<47;n++){
      const steps=n<5?24:n<8?1:n<35?2:16;
      for(let j=0;j<=steps;j++){
        const k=pos.length/3;
        pos.push(j/steps,-1,n,j/steps,1,n);
        if(j)idx.push(k-2,k-1,k,k,k-1,k+1);
      }
    }
    g.setIndex(idx);
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    for(const k of ['origin','flow','ink']){
      g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage));
    }
    const m=this.mesh=new T.Mesh(g,new T.ShaderMaterial({vertexShader,fragmentShader,
      side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    this.calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    m.material.forceSinglePass=true;m.frustumCulled=false;m.renderOrder=7;
    this.slots=Array.from({length:MAX},()=>({color:new T.Color(),left:0}));
    scene.add(m);
    this.clear();
  }
  clear(){
    this.mesh.visible=false;this.g.instanceCount=0;
    for(const s of this.slots)s.left=0;
  }
  emit(v,x,y,z,dx,dz,power,color,seal=0,ult=false){
    const cap=ult?MAX:Math.min(MAX-3,Math.ceil(v.q*10));
    const s=this.slots.find((r,i)=>i<cap&&r.left<=0);
    if(!s)return;
    s.x=x;s.y=y;s.z=z;s.dx=dx;s.dz=dz;s.power=power;
    s.left=s.dur=ult?.86:.29+.115*power;
    s.color.set(color);s.opacity=v.crowd*(v.flash&&!this.calm?1:.38)*(ult?1.18:Math.min(1,power));
    s.ult=ult;s.seal=seal;
  }
  update(dt){
    const a=this.g.attributes;
    let i=0,corona=false;
    for(const s of this.slots){
      if(s.left<=0||(s.left-=dt)<=0)continue;
      if(s.ult)corona=true;
      a.origin.setXYZW(i,s.x,s.y,s.z,1-s.left/s.dur);
      a.flow.setXYZW(i,s.dx,s.dz,s.power,(1+s.seal)*(s.ult?1:-1));
      a.ink.setXYZW(i++,s.color.r,s.color.g,s.color.b,s.opacity);
    }
    this.g.setDrawRange(0,corona?this.g.index.count:(5*24+3+27*2)*6);
    this.g.instanceCount=i;this.mesh.visible=i>0;
    if(i)a.origin.needsUpdate=a.flow.needsUpdate=a.ink.needsUpdate=true;
  }
}
