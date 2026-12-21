import * as T from 'three';
import {edgeTint} from './contact.js';

// Sweep a strip between the actual wrist and the outer edge of the blade.
// Retain a fixed duration, independent of monitor refresh rate.
const segments=40,V=()=>new T.Vector3(),outer=V(),inner=V(),v=V();
const {clamp,smoothstep}=T.MathUtils;
export class BladeWake {
  constructor(root,rival=false){
    this.rival=rival;
    this.knots=Array.from({length:48},()=>({tip:V(),base:V(),time:0}));
    this.n=0;this.time=0;
    this.geo=new T.PlaneGeometry(1,1,2,segments);
    this.geo.attributes.position.setUsage(T.DynamicDrawUsage);
    this.mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{tint:{value:new T.Color()},alpha:{value:0}},
      vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        uniform vec3 tint;
        uniform float alpha;
        varying vec2 v;
        void main(){
          float x=v.x,y=v.y;
          float tip=.84+.035*sin(6.*y);
          float silk=.48+.52*sin(44.*x+6.*y+sin(9.*y)*.6);
          float rim=abs(x-tip);
          float edge=exp(-rim*65.)*1.2+exp(-rim*13.)*.44;
          float thread=exp(-abs(x-tip+.19+.085*sin(y*3.))*86.);
          float veil=smoothstep(.0,.77,x)*(1.-smoothstep(tip,1.,x))*(.33+.18*silk);
          float tail=smoothstep(.0,.24,y)*(.3+.7*y);
          vec3 col=tint*(veil+edge*1.53)+vec3(1.43,1.18,.73)*(thread*.84+edge*.48);
          gl_FragColor=vec4(col,tail*alpha);
        }
      `
    });
    this.mat.forceSinglePass=true;
    const mesh=this.mesh=new T.Mesh(this.geo,this.mat);
    mesh.frustumCulled=false;mesh.renderOrder=7;mesh.visible=false;
    root.add(mesh);
  }
  update(a,dt){
    const {mesh,knots:K}=this,{motion:m}=a;
    mesh.visible=false;
    const age=m.age-m.hit;
    if(!m.cut||a.u.dead||a.draw>.35||a.spin>0||age<-.118||age>.23){this.n=0;return}
    const twin=a.m.L.weapon==='daggers',spear=a.m.L.weapon==='spear';
    const strong=m.counter||m.cut>2;
    if(this.seq!==a.swing){
      this.n=0;this.seq=a.swing;
      this.mat.uniforms.tint.value.set(this.rival?'#ff7542':m.counter?'#62ffbc':edgeTint[a.u.hero]||'#65dfff');
    }
    const left=twin&&m.cut===2;
    const hand=a.m.b[left?'hand_l':'hand_r'].matrixWorld;
    const length=twin?.706:spear?1.84:a.m.L.weapon==='bow'?1.17:1.37;
    const grip=left?.02:-.02;
    const k=K.pop();K.unshift(k);
    k.time=this.time+=dt;
    k.tip.set(grip,.06,length*(strong?1.31:1.17)).applyMatrix4(hand);
    k.base.set(grip,.06,length*(spear?.55:.24)).applyMatrix4(hand);
    this.n=Math.min(K.length,this.n+1);
    if(this.n<2)return;
    const span=Math.min(strong?.148:.118,k.time-K[this.n-1].time);
    const pos=this.geo.attributes.position;
    let j=0;
    for(let i=0;i<=segments;i++){
      const t=k.time-span*i/segments;
      while(j<this.n-2&&K[j+1].time>t)j++;
      const a=K[Math.max(0,j-1)],b=K[j],c=K[j+1],d=K[Math.min(this.n-1,j+2)];
      const u=clamp((b.time-t)/Math.max(.0001,b.time-c.time),0,1);
      const q=u*u,r=u*q,w=q-.5*(u+r),x=1+1.5*r-2.5*q,y=.5*u+2*q-1.5*r,z=.5*(r-q);
      inner.copy(a.base).multiplyScalar(w).addScaledVector(b.base,x).addScaledVector(c.base,y).addScaledVector(d.base,z);
      outer.copy(a.tip).multiplyScalar(w).addScaledVector(b.tip,x).addScaledVector(c.tip,y).addScaledVector(d.tip,z);
      const pinch=.47*smoothstep(i/segments,.46,1);
      for(let h=0;h<3;h++){
        v.lerpVectors(inner,outer,pinch+h*(.5-pinch));
        pos.setXYZ(i*3+h,v.x,v.y,v.z);
      }
    }
    pos.needsUpdate=true;
    this.mat.uniforms.alpha.value=(this.rival?.62:1)*(strong?1.37:1.06)*smoothstep(age,-.116,-.039)*(1-smoothstep(age,.081,.23));
    mesh.visible=true;
  }
  dispose(){this.geo.dispose();this.mat.dispose()}
}
