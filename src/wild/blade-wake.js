import * as T from 'three';
import {edgeTint} from './contact.js';
import {WeaponCharge,prepareCharge} from './weapon-charge.js';
export {weaponSweep} from './edge-wave.js';

// Sweep a strip between the actual wrist and the outer edge of the blade.
// Retain a fixed duration, independent of monitor refresh rate.
const segments=40,V=()=>new T.Vector3(),outer=V(),inner=V(),v=V();
const {clamp,smoothstep}=T.MathUtils;
function wakeMaterial(){
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
      uniforms:{tint:{value:new T.Color()},alpha:{value:0},style:{value:0},load:{value:0},
        recoil:{value:0},reply:{value:0}},
      vertexShader:`
        varying vec2 v;
        void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `,
      fragmentShader:`
        uniform vec3 tint;
        uniform float alpha,style,load,recoil,reply;
        varying vec2 v;
        void main(){
          float x=v.x,y=v.y;
          float tip=.82+.032*sin(6.*y);
          if(style==1.)tip-=.053*abs(sin(20.*y));
          if(style==2.)tip+=.044*sin(57.*y+sin(31.*y)*4.);
          if(style==3.)tip+=.062*cos(10.*y);
          if(style==4.)tip-=.046*abs(sin(27.*y));
          if(style==5.)tip+=.038*sin(34.*y);
          float silk=.5+.5*sin(47.*x+7.*y+sin(12.*y)*.84);
          float rim=abs(x-tip);
          float edge=exp(-rim*49.)*1.23+exp(-rim*10.)*.54;
          float thread=exp(-abs(x-tip+.27+.085*sin(y*3.))*68.);
          float veil=smoothstep(.0,.77,x)*(1.-smoothstep(tip,1.,x))*(.42+.32*silk);
          if(style==0.)thread+=.57*exp(-abs(x-tip+.13)*78.);
          if(style==1.)veil*=.25+.88*smoothstep(.17,.28,fract(y*8.-x*.39));
          if(style==2.)thread+=exp(-abs(x-.43+.12*sin(y*41.))*37.);
          if(style==3.)thread+=exp(-abs(x-.28-.22*cos(8.3*y))*44.);
          if(style==4.)thread+=exp(-abs(x-.53+.16*abs(sin(27.*y)))*42.);
          if(style==5.)veil*=.7+.55*sin(y*76.+x*18.);
          // The first facet catches at the tip. The glint runs back to
          // the grip, following the recoil even on a held contact pose.
          float pressure=exp(-abs(y-.94+.26*load)*21.)*load;
          float ripple=exp(-abs(x-tip+recoil*.64)*36.)*load*smoothstep(.52,1.,y);
          float tail=smoothstep(.0,.24,y)*(.34+.66*y);
          vec3 trim=style==2.?vec3(.41,1.17,1.39):vec3(1.36,1.09,.56);
          if(reply!=0.)trim=reply>0.?vec3(1.6,.94,.22):vec3(.31,1.41,1.12);
          vec3 col=tint*(veil*(1.-load*.69)+edge*1.51)
            +trim*(thread*.91+edge*.43+pressure*.48+ripple*1.3);
          gl_FragColor=vec4(col,tail*alpha);
        }
      `
    });
    mat.forceSinglePass=true;
    return mat;
}
let warmSheet;
export function prepareWake(f){
  prepareCharge(f);
  if(f.pool['wild-wrist']?.length)return;
  warmSheet??=new T.PlaneGeometry(.001,.001);
  f.mesh('wild-wrist',warmSheet,wakeMaterial,.01,(_,m)=>{m.position.y=-80});
}
export class BladeWake {
  constructor(root,rival=false,secondary=false){
    this.rival=rival;
    this.secondary=secondary;
    if(!rival&&!secondary)this.charge=new WeaponCharge(root);
    this.knots=Array.from({length:48},()=>({tip:V(),base:V(),time:0}));
    this.n=0;this.speed=0;
    this.geo=new T.PlaneGeometry(1,1,2,segments);
    this.geo.attributes.position.setUsage(T.DynamicDrawUsage);
    this.mat=wakeMaterial();
    const mesh=this.mesh=new T.Mesh(this.geo,this.mat);
    mesh.frustumCulled=false;mesh.renderOrder=7;mesh.visible=false;
    root.add(mesh);
  }
  update(a,dt){
    const {mesh,knots:K}=this,{motion:m}=a;
    mesh.visible=false;
    this.charge?.update(a,this.flash,edgeTint[a.u.hero]||'#65dfff');
    let age=m.age-m.hit;
    if(m.skill?.beats)for(const t of m.skill.beats){
      if(m.age<t-.118)break;
      age=m.age-t;
    }
    const twin=a.m.L.weapon==='daggers',spear=a.m.L.weapon==='spear';
    const skill=!!m.skill&&!m.ranged&&!this.rival;
    if(twin&&!this.secondary){
      // A second hand really crosses the first during the rising cut.
      this.second??=new BladeWake(mesh,this.rival,true);
      if(!this.n)this.second.n=0;
      this.second.flash=this.flash;
      this.second.update(a,dt);
    }
    if(!(m.cut||skill)||a.u.dead||a.draw>.35||a.spin>0||age<-.118||age>(skill?.29:.23)||
      this.secondary&&m.cut!==4&&!skill){this.n=0;return}
    const strong=skill||m.counter||m.reply||m.pursuit||m.cut>2;
    const hammer=a.m.L.weapon==='hammer',bolt=a.m.L.weapon==='crossbow';
    const curved=a.m.L.weapon==='bow';
    if(this.seq!==a.swing||this.n&&K[0].time>m.age){
      this.n=0;this.seq=a.swing;this.speed=0;
      this.mat.uniforms.tint.value.set(this.rival?'#ff7542':edgeTint[a.u.hero]||'#65dfff');
      this.mat.uniforms.style.value=hammer?1:bolt?2:twin?3:spear?4:curved?5:0;
    }
    const left=this.secondary||twin&&m.cut===2;
    const steel=left?a.kit.second:a.kit.blade;
    if(!steel?.visible){this.n=0;return}
    // The two striking faces on the hammer and the bayonet of the
    // wrist crossbow use their own lengths from the weapon model.
    const length=twin?.706:spear?1.84:curved?1.17:hammer?.876:bolt?.98:1.31;
    const tipX=twin?(left?.061:-.061):spear?.026:curved?-.154:hammer?(m.cut===2?-.275:.275):0;
    // A hit pause holds the shape. Repeated identical timestamps would
    // erase the ribbon at high refresh rates and cause degenerate segments.
    if(!this.n||K[0].time!==m.age){
      K.unshift(K.pop());
      this.n=Math.min(K.length,this.n+1);
    }
    const k=K[0];k.time=m.age;
    k.tip.set(tipX,length,0).applyQuaternion(steel.quaternion).add(steel.position);
    k.base.set(hammer?-tipX:0,length*(hammer?.93:spear?.53:bolt?.47:.18),0)
      .applyQuaternion(steel.quaternion).add(steel.position);
    // The shader's narrow hot line sits at x=.82; extend only the outer glow.
    k.tip.lerp(k.base,-.22);
    if(this.n<2)return;
    const speed=k.tip.distanceTo(K[1].tip)/Math.max(.003,k.time-K[1].time);
    this.speed+=(Math.min(32,speed)-this.speed)*(1-Math.exp(-31*dt));
    const load=clamp(m.stop||0,0,1);
    const span=Math.min((strong?.169:.131)*(hammer?1.21:bolt?.85:1)*(1-.31*load),
      k.time-K[this.n-1].time);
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
    this.mat.uniforms.load.value=load;
    this.mat.uniforms.recoil.value=load*load;
    this.mat.uniforms.reply.value=this.rival?0:m.reply?1:m.counter?-1:0;
    this.mat.uniforms.alpha.value=(this.rival?.54:1)*(strong?1.16:.92)*(this.flash===false?.49:1)*
      (.63+.52*smoothstep(this.speed,3,24))*
      smoothstep(age,-.116,-.039)*(1-smoothstep(age,.081,skill?.29:.23));
    mesh.visible=true;
  }
  dispose(){this.charge?.dispose();this.second?.dispose();this.geo.dispose();this.mat.dispose()}
}
