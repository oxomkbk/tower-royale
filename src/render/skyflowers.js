/** Curved light trails with a hot moving tip and a separate glittering wake.
 * One instanced strip per path. The pool is shared by manual and distant
 * displays. No physics objects, gameplay events or simulation randomness. */
import * as T from 'three';
import { Rand } from './noise.js';
const TAU=Math.PI*2;
const V=T.Vector3;
const pathVS=/* glsl */`
  attribute vec4 seed;
  uniform float age, kind;
  varying vec3 st;
  varying float intensity;
  varying float warm;
  vec3 path(float t,vec3 dir,float r,float scale){
    float drag=(1.-exp(-t*2.1));
    vec3 p=dir*drag*scale;
    p.y-=t*t*(kind>2.5?.47:kind<.5?.305:.172);
    p.x+=t*t*.047+sin(t*13.+r*257.)*.009*t;
    return p;
  }
  void main(){
    float a=seed.x,u=seed.y,b=seed.z,r=seed.w;
    float lat=2.*u-1.,s=sqrt(max(0.,1.-lat*lat));
    vec3 dir=vec3(sin(a)*s,lat,cos(a)*s);
    float radius=.47+.58*sqrt(b);
    if(kind>2.5){
      // Chrysanthemum with a falling willow skirt and an inner crown.
      float ring=floor(b*3.);
      float tilt=a+.34*ring;
      float elev=.14+ring*.38;
      dir=vec3(cos(tilt)*cos(elev),sin(elev)+.16*(u-.5),sin(tilt)*cos(elev));
      radius=1.03+.23*r-.12*ring;
    }else if(kind>.5 && kind<1.5){
      // Two ribbons of a six-petal peony and a smaller star in the middle.
      float flower=.47+.56*abs(cos(3.*a));
      dir=vec3(cos(a)*flower,sin(a)*flower,(u-.5)*.19);
      radius=b<.29?.52:.94+.14*r;
    }else if(kind>1.5){
      dir=vec3(pow(abs(sin(a)),3.)*sign(sin(a)),
        (13.*cos(a)-5.*cos(2.*a)-2.*cos(3.*a)-cos(4.*a)+2.)/16.,(u-.5)*.2);
      radius=b<.27?.65:.95+.1*r;
    }
    float head=max(0.,age-.077*r);
    float t=max(0.,head-position.x*min(head,.32+r*.41));
    vec4 q=modelViewMatrix*vec4(path(t,dir,r,radius),1.);
    vec4 tip=modelViewMatrix*vec4(path(t+.004,dir,r,radius),1.);
    vec2 tangent=normalize(tip.xy-q.xy+vec2(1.e-6));
    float span=.036*length(modelMatrix[0].xyz)+.0024*abs(q.z);
    q.xy+=vec2(-tangent.y,tangent.x)*position.y*span*(.87-.54*position.x);
    gl_Position=projectionMatrix*q;
    warm=b;
    st=vec3(position.xy,r);
    intensity=smoothstep(0.,.065,head)*(1.-smoothstep(.64+r*.26,1.42+r*.73,age));
  }`;
const pathFS=/* glsl */`
  uniform vec3 tone;
  uniform float age;
  varying vec3 st;
  varying float intensity,warm;
  void main(){
    float along=st.x,d=abs(st.y);
    float w=exp(-d*d*67.)+exp(-d*d*7.)*.145;
    float pulse=pow(max(0.,sin(st.z*810.+along*57.+age*15.)),8.);
    float tip=exp(-along*46.);
    float star=pow(max(0.,sin(st.z*1678.+along*52.-age*4.)),24.);
    float energy=(.58+.78*pulse+star*2.6)*(1.-along)+tip*4.2;
    vec3 c=mix(tone,vec3(1.7,.87,.26),step(.79,warm));
    c=mix(c,vec3(1.4,1.12,.83),tip*.76);
    gl_FragColor=vec4(c*w*intensity*energy,1.);
  }`;
const colors=[0xff9454,0x50ecff,0xf76db0,0xffc055,0xbe86ff];
export class Skyflowers extends T.Group{
  constructor(){
    super();
    const g=new T.InstancedBufferGeometry(),positions=[],idx=[],seeds=[];
    for(let j=0;j<=26;j++){
      positions.push(j/26,-1,0,j/26,1,0);
      const i=j*2;
      if(j<26)idx.push(i,i+1,i+2,i+1,i+3,i+2);
    }
    const rng=this.rng=new Rand(8712);
    for(let i=0;i<172;i++)seeds.push(i*TAU/172,rng.n(),rng.n(),rng.n());
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('seed',new T.InstancedBufferAttribute(new Float32Array(seeds),4));
    g.setIndex(idx);g.instanceCount=seeds.length/4;
    g.boundingSphere=new T.Sphere(new V(),2.2);
    for(let i=0;i<9;i++){
      const m=new T.ShaderMaterial({
        uniforms:{age:{value:0},kind:{value:0},tone:{value:new T.Color()}},
        vertexShader:pathVS,fragmentShader:pathFS,side:T.DoubleSide,depthWrite:false,
        blending:T.AdditiveBlending,transparent:true
      });
      m.forceSinglePass=true;
      const burst=new T.Mesh(g,m);
      burst.renderOrder=5;
      this.add(burst);
    }
    this.serial=0;this.count=0;
    this.reduced=matchMedia('(prefers-reduced-motion: reduce)');
    this.clear();
  }
  clear(){
    for(const b of this.children){b.visible=false;b.userData.life=9}
    this.timer=2.7;this.wave=0;
  }
  pop(pos,size,tint,kind,delay,rotation){
    const b=this.children[this.serial++%this.children.length];
    b.position.copy(pos);b.scale.setScalar(size);b.visible=false;
    if(rotation)b.quaternion.copy(rotation);
    else b.rotation.set(0,0,0);
    b.userData.life=-delay;
    const u=b.material.uniforms;
    u.tone.value.set(tint).multiplyScalar(1.48);
    u.kind.value=kind;
  }
  // The two banks frame the celestial dial in the first vista. Stagger
  // their salutes so that the moon stays readable through the whole show.
  welcome(){
    if(this.reduced.matches)return;
    this.timer=5.3;
    this.pop(new V(88,28,28),12,0xff9454,0,.21);
    this.pop(new V(76,24,33),8,0xff5f95,0,.58);
    this.pop(new V(18,30,81),10,0x62eaff,0,1.19);
    this.pop(new V(28,24,84),9,0xffbd59,3,1.52);
    this.pop(new V(64,32,42),7,0xd377ff,3,2.2);
  }
  launch(cam){
    this.timer=4;
    const k=this.count++,kind=[1,0,2][k%3];
    const offset=new V();
    const distance=31;
    const scale=distance*Math.tan(cam.fov*Math.PI/360);
    for(const [x,y,r,t,hue] of [[0,.18,.67,0,0],[-.97,.21,.32,.31,1],[.85,-.04,.38,.58,3]]){
      offset.set(x*scale,y*scale,-distance).applyQuaternion(cam.quaternion).add(cam.position);
      // A downward camera still gets a display between it and the ground.
      if(offset.y<4){
        const d=Math.max(.055,Math.min(1,(cam.position.y-1.1)/Math.max(.001,cam.position.y-offset.y)));
        offset.lerp(cam.position,1-d);
        this.pop(offset,r*scale*d,colors[(k+hue)%5],x?0:kind,t,cam.quaternion);
      }else{
        this.pop(offset,r*scale,colors[(k+hue)%5],x?0:kind,t,cam.quaternion);
      }
    }
  }
  update(dt){
    this.timer-=dt;
    if(this.timer<0 && !this.reduced.matches){
      const rng=this.rng,a=(this.wave++%3===0?1.18:rng.r(0,TAU));
      this.timer=rng.r(4.3,6.8);
      for(let i=0;i<3;i++){
        const b=a+(i-1)*.132;
        this.pop(new V(93*Math.cos(b),rng.r(28,45),93*Math.sin(b)),rng.r(8,14),rng.pick(colors),i===2?3:0,i*.43);
      }
    }
    for(const b of this.children){
      if(b.userData.life>2.29)continue;
      const life=b.userData.life+=dt;
      b.visible=life>=0&&life<=2.28;
      b.material.uniforms.age.value=Math.max(0,life);
    }
  }
}
