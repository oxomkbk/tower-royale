/** Fine inlaid lines on the *equipped* model. All strands use the live
 * transform of the grip, so interrupted casts leave no floating muzzle.
 * Only the controlled character draws these. */
import * as T from 'three';
const key='wild-charge';
const signatures={jian:0,hammer:1,crossbow:2,daggers:3,spear:4,bow:5};
const lengths=[1.31,.885,.98,.706,1.84,1.17];
const aim=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI*.5);
let strips;
function loom(){
  if(strips)return strips;
  const v=[],indices=[];
  for(let j=0;j<7;j++){
    for(let k=0;k<=28;k++){
      const i=v.length/3;
      v.push(k/28,-1,j,k/28,1,j);
      if(k)indices.push(i-2,i,i-1,i,i+1,i-1);
    }
  }
  strips=new T.BufferGeometry();
  strips.setAttribute('position',new T.Float32BufferAttribute(v,3));
  strips.setIndex(indices);
  return strips;
}
function material(){
  const m=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
    uniforms:{tint:{value:new T.Color()},tool:{value:0},size:{value:1},
      phase:{value:0},pulse:{value:0},power:{value:1},gain:{value:0},shot:{value:0}},
    vertexShader:`
      uniform float tool,phase,pulse,power,size,gain,shot;
      varying vec3 fire;
      varying float fade;
      void main(){
        float t=position.x,side=position.y,id=position.z;
        float spin=id*1.570796;
        float charge=smoothstep(0.,.5,phase);
        float freeTime=smoothstep(.5,.99,phase);
        float tail=sin(t*3.14159);
        float speed=charge+.85*freeTime;
        vec3 p;
        if(id<4.){
          // Wire runs from the guard to the point on release.
          float q=t*(.38+.62*charge)+.59*freeTime*(1.-t);
          float theta=spin+q*6.28+speed*5.;
          float r=.033+power*(.126*tail*(1.-charge)+.061+.096*pulse);
          if(tool==0.){theta=spin+.32*sin(q*4.+speed*5.);r*=.46+q*.57;}
          if(tool==1.){q=.64+.36*q;r*=1.65;theta=spin+q*2.14+1.82*speed;}
          if(tool==2.){theta=spin+q*3.;r*=1.+.56*sin(42.*t+id);}
          if(tool==3.){theta-=q*10.;r*=.68;}
          if(tool==4.){q=.38+.62*q;theta+=5.*q;r*=1.12;}
          if(tool==5.){theta=spin+.55*sin(q*3.14);r+=.067*tail;}
          r+=side*.031*tail*power;
          p=vec3(r*cos(theta),q*size,r*sin(theta));
          if(tool==1.)p.x+=sign(cos(spin+.1))*.16*t;
          if(tool==5.&&shot<.5)p.x-=.14*q*q;
          if(shot>.5)p.y-=.25;
        }else{
          // Returning pressure crests split around the moving tip.
          float j=id-4.;
          float q=clamp(charge-.124*j+.21*freeTime,0.,1.);
          float theta=j*2.094395+t*1.96+2.*speed;
          float r=(.072+.31*(1.-charge)+.21*pulse+.14*freeTime)*power;
          if(tool==1.){r+=.121;r*=.86+.16*abs(cos(4.*theta));}
          if(tool==2.)r+=.061*sin(33.*t+id);
          if(tool==3.)r*=.57+.41*tail;
          if(tool==4.)r*=.87+.42*tail;
          if(tool==5.)r+=.134*tail;
          r+=side*.038*tail;
          p=vec3(cos(theta)*r,(.23+.72*q)*size-.084*t,sin(theta)*r);
          if(shot>.5)p.y-=.25;
          if(tool==5.&&shot<.5)p.x-=.14*q*q;
        }
        fire=vec3(t,side,id);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        fade=gain*smoothstep(.83,2.6,-eye.z)*(1.+.32*pulse);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float phase;
      varying vec3 fire;
      varying float fade;
      void main(){
        float core=1.-abs(fire.y);
        float pearl=smoothstep(.08,.87,core);
        float glint=.59+.41*cos(12.*fire.x-16.*phase+fire.z);
        vec3 c=tint*(.61+glint)+vec3(1.18,1.04,.79)*pearl*(.37+.63*glint);
        gl_FragColor=vec4(c,fade*sqrt(max(0.,core))*smoothstep(0.,.21,min(fire.x,1.-fire.x)));
      }`
  });
  m.forceSinglePass=true;
  return m;
}
export function prepareCharge(f){
  if(!f.pool[key]?.length)f.mesh(key,loom(),material,.01,(_,m)=>{m.position.y=-80});
}

const smooth=T.MathUtils.smoothstep;
export class WeaponCharge {
  constructor(root){
    const mesh=this.mesh=new T.Mesh(loom(),material());
    mesh.visible=false;mesh.frustumCulled=false;mesh.renderOrder=8;
    root.add(mesh);
  }
  update(a,flash,tint){
    const {motion:m,kit}=a,mesh=this.mesh;
    mesh.visible=false;
    if(a.u.dead||a.spin>0||a.u.hook)return;
    const ranged=a.draw>.24;
    const tool=signatures[a.m.L.weapon];
    const shot=ranged&&a.reload>0;
    if(tool==null||(!m.cut&&!m.skill&&!shot))return;
    const pivot=ranged&&tool!==2?kit.bow:
      tool===3&&m.cut===2?kit.second:kit.blade;
    if(!pivot?.visible)return;
    const progress=shot&&!m.skill?1-.5*a.reload/.32:m.progress;
    if(!Number.isFinite(progress))return;
    const gain=smooth(progress,.02,.27)*(1-smooth(progress,.54,.88));
    if(gain<.005)return;
    const p=mesh.material.uniforms;
    mesh.visible=true;
    mesh.position.copy(pivot.position);
    mesh.quaternion.copy(pivot.quaternion);
    if(ranged&&tool!==2)mesh.quaternion.multiply(aim);
    p.tool.value=tool;
    p.tint.value.set(tint);
    p.size.value=ranged?.98:lengths[tool];
    p.phase.value=progress;
    p.pulse.value=Math.max(0,shot?m.force.rear.p:m.stop);
    p.shot.value=ranged&&tool!==2?1:0;
    p.power.value=m.skill?1.66:m.counter||m.reply||m.cut>=3?1.23:.78;
    p.gain.value=gain*(flash===false?.38:.89)*(m.skill||shot?1:.73);
  }
  dispose(){this.mesh.material.dispose();this.mesh.removeFromParent()}
}
