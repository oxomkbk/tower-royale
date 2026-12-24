/** A paired fan of six forged feathers. The left and right halves
 * correspond to the two stored beats. A third beat releases both banks.
 * Air trails sample each feather's analytic flight at earlier times. */
import * as T from 'three';
import {edgeTint} from './contact.js';
import {mark} from './impact-marks.js';

const style={jianchen:0,lingxiao:1,yueying:2,zhuguang:3,zhenyue:4,leisun:5};
const colors={jianchen:'#0cbce2',lingxiao:'#ed8521',yueying:'#ac35ff',zhuguang:'#ff3c18',
  zhenyue:'#e06713',leisun:'#5539ff'};
let shared;
function feathers(){
  if(shared)return shared;
  const xyz=[],meta=[],idx=[];
  // Local XY is the faceted kite profile, Z the raised central spine.
  // Carve a channel through each fuller, leaving a narrow enamel edge.
  for(const side of [-1,1])for(let j=0;j<3;j++){
    const add=(x,y,z,layer,shade)=>{
      xyz.push(x,y,z);meta.push(side,j,layer,shade);return xyz.length/3-1;
    };
    const strip=(rows,layer,shade)=>{
      let prev=null;
      for(const [x0,x1,t,z0,z1] of rows){
        const a=add(x0,t,z0,layer,shade),b=add(x1,t,z1,layer,shade);
        if(prev)idx.push(prev[0],prev[1],a,prev[1],a,b);
        prev=[a,b];
      }
    };
    const outline=[[0,.0],[.09,.039],[.16,.082],[.28,.055],[.7,.064],[.86,.092],[1,0]];
    for(const dir of [-1,1]){
      strip(outline.map(([t,w])=>[0,dir*w*.77,t,w*.51,0]),0,dir<0?.19:.57);
      strip(outline.map(([t,w])=>[dir*w*.76,dir*w,t,0,-w*.11]),0,dir<0?1.65:.92);
      strip([[0,0,.21,.04,.04],[.01,0,.27,.04,.04],[0,0,.96,.04,.04]],1,1.66);
      strip([[0,0,.024,.01,.01],[dir*.138,dir*.021,.23,.01,.01],[dir*.23,dir*.11,.42,0,0],
        [dir*.27,dir*.27,.66,0,0]],1,.73);
      strip([[dir*.082,dir*.082,.148,.012,.012],[dir*.171,dir*.153,.296,.012,.012],
        [dir*.261,dir*.261,.55,.012,.012]],1,1.55);
    }
    const trail=Array.from({length:33},(_,i)=>[-1,1,i/32,0,0]);
    strip(trail,2,.75);strip(trail,3,.74);
  }
  shared=new T.BufferGeometry();
  shared.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  shared.setAttribute('meta',new T.Float32BufferAttribute(meta,4));
  shared.setIndex(idx);
  return shared;
}

function enamel(){
  const m=new T.ShaderMaterial({depthWrite:false,transparent:true,side:T.DoubleSide,
    uniforms:{clock:{value:0},age:{value:0},charge:{value:new T.Vector2()},
      flight:{value:0},goal:{value:new T.Vector3()},tone:{value:new T.Color()},
      strength:{value:1},style:{value:0}},
    vertexShader:/*glsl*/`
      uniform float clock,age,flight,strength,style;
      uniform vec3 goal,tone;
      uniform vec2 charge;
      attribute vec4 meta;
      varying vec4 paint;
      varying vec3 line;
      vec3 launch(float t,vec3 base,vec3 wing,float s,float j){
        float m=clamp(t,0.,1.);
        float v=m*m*(3.-2.*m);
        float k=sin(m*3.1415926);
        float bank=j*.67+.37;
        vec3 offset=vec3(s*(2.3+.49*j),1.93-j*.95,.72);
        if(style==1.)offset=vec3(s*(1.3+j*.53),2.7-j*.65,.85);
        if(style==2.)offset=vec3(s*(2.9+j*.31)*cos(3.44*m),s*1.94*sin(5.41*m+bank),.41);
        if(style==3.)offset=vec3(s*(3.1-j*.51),.56+1.22*j,1.1);
        if(style==4.)offset=vec3(s*(1.68-.4*j),2.65+1.3*j,.49);
        if(style==5.)offset=vec3(s*2.33*cos(bank+5.63*m),s*1.41*sin(bank+5.63*m),.75);
        vec3 fly=mix(base,goal,v)+k*offset;
        // Follow through towards the far side of the cut and break apart.
        vec3 exitDir=vec3(s*(-2.9+.27*j),1.7*j-1.43,1.22);
        return fly+exitDir*max(0.,t-1.)*.97;
      }
      void main(){
        float s=meta.x,j=meta.y,layer=meta.z;
        float beat=clock*3.4+.43*j+s*.12;
        float lit=s<0.?charge.x:charge.y;
        float t=(age-.048*j)*2.73;
        bool flying=flight>.5,trail=layer>1.5;
        float scale=flying?.79+.42*smoothstep(0.,.43,t):lit;
        float sweep=flying?clamp(t,0.,1.):0.;
        float angle=.56+.43*j+.07*sin(beat);
        vec3 wing=vec3(s*sin(angle),cos(angle),-.12);
        vec3 base=vec3(s*(.33+.108*j),1.48-.121*j+.045*sin(beat),-.32-.12*j);
        float alpha=lit*(.89-.13*j);
        if(flying)alpha=(1.-smoothstep(.99,1.72,t))*smoothstep(-.34,.06,t);
        float dt=trail?.54*position.y:0.;
        float sampleAt=t-dt;
        vec3 anchor=flying?launch(sampleAt,base,wing,s,j):base;
        vec3 along=normalize(wing);
        if(flying){
          vec3 velocity=launch(sampleAt+.016,base,wing,s,j)-launch(sampleAt-.016,base,wing,s,j);
          along=normalize(mix(wing,normalize(velocity+vec3(.0001)),smoothstep(-.02,.24,sampleAt))+.0001);
        }
        vec3 n=normalize(cross(along,vec3(.11,0.,1.)));
        vec3 b=cross(along,n);
        float profile=style==1.?.63:style==3.?1.34:style==4.?1.77:style==5.?.69:1.;
        vec3 p=anchor;
        if(!trail){
          float bend=(style==2.?.23:style==3.?.131:.038)*s*sin(position.y*3.14159);
          float lengthK=1.11-.123*j+(style==1.?.27:style==4.?-.32:0.);
          p+=scale*(along*(position.y-.62*sweep)*lengthK+n*(position.x*profile+bend)+b*position.z);
        }else{
          float wide=layer>2.5?.06:.21;
          p+=wide*n*position.x*(1.-position.y*.93)+b*.026;
          alpha*=flying?smoothstep(0.,.16,sampleAt):0.;
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        alpha*=smoothstep(.95,2.56,-view.z);
        vec3 gold=style==5.?vec3(.31,1.29,1.56):vec3(1.52,.79,.214);
        float edge=step(1.1,meta.w);
        vec3 col=mix(tone,gold,layer==1.?.62:edge*.81)*meta.w;
        if(layer==1.&&meta.w<1.)col*=.31+.49*position.y;
        if(layer==0.)col*=.35+1.23*abs(sin(position.y*4.+beat*.43));
        float glint=pow(.5+.5*sin(beat-6.*position.y+age*17.),12.);
        col+=.33*glint*vec3(.76,.98,1.)+edge*.25;
        paint=vec4(col,alpha*strength);
        line=vec3(position.xy,layer);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:/*glsl*/`
      varying vec4 paint;
      varying vec3 line;
      void main(){
        vec4 col=paint;
        if(line.z>1.5){
          float filaments=pow(.5+.5*cos(14.*line.x+8.*line.y),5.);
          col.a*=(1.-line.y)*(1.-abs(line.x))*(.55+.41*filaments);
          if(line.z>2.5)col.rgb+=vec3(.72,.61,.4);
          else col.rgb*=1.5;
        }
        if(col.a<.013)discard;
        gl_FragColor=col;
      }`});
  m.forceSinglePass=true;
  return m;
}

function dress(m,u,fx,own){
  const v=m.material.uniforms;
  v.style.value=style[u.hero]??0;
  v.tone.value.set(own?colors[u.hero]:'#ee4120');
  v.strength.value=(own?1:.66)*(fx.flash===false?.63:1);
  return v;
}
export class ChimeWing{
  constructor(stage){
    this.fx=stage.vfx;
    const m=this.mesh=new T.Mesh(feathers(),enamel());
    m.frustumCulled=false;m.visible=false;m.renderOrder=6;
    stage.scene.add(m);
  }
  warm(){
    this.mesh.position.y=-85;this.mesh.visible=true;
    this.fx.mesh('ringing-blade',feathers(),enamel,.01,(_,m)=>{m.position.y=-80});
  }
  frame(a,dt,time){
    const m=this.mesh;
    if(!a||a.u.dead||!a.root.visible){m.visible=false;return}
    const {u}=a,v=m.material.uniforms,q=v.charge.value;
    if(!u.notes&&q.x+q.y<.008){m.visible=false;return}
    const k=1-Math.exp(-dt*28);
    const amount=Math.max(0,Math.min(1,(u.noteEnd-time)*4.8));
    const active=!u.hook&&!u.diving&&!u.aim;
    q.x+=((active&&u.notes>0?amount:0)-q.x)*k;
    q.y+=((active&&u.notes>1?amount:0)-q.y)*k;
    m.visible=true;
    dress(m,u,this.fx,true);
    v.clock.value=time;
    m.position.copy(a.m.group.position);m.rotation.y=a.dir;
  }
  fire(sim,e){
    const {u,x,y,z}=e,fx=this.fx,own=u===sim.me;
    if(!own&&e.target!==sim.me)return;
    if(own)this.mesh.material.uniforms.charge.value.set(0,0);
    const angle=Math.atan2(x-u.x,z-u.z),range=Math.hypot(x-u.x,z-u.z);
    // A distant bow shot opens the fan near its landing instead of drawing
    // six long ribbons all the way back through a distant wall.
    const l=Math.min(5.7,range),py=range>6?y-1.1:u.y;
    const cx=x-l*Math.sin(angle),cz=z-l*Math.cos(angle),time=sim.time;
    fx.mesh('ringing-blade',feathers(),enamel,.77,(k,m,t)=>{
      const v=m.material.uniforms;
      if(!k){
        dress(m,u,fx,own);m.position.set(cx,py,cz);m.rotation.y=angle;
        v.goal.value.set(0,y-py,l);v.flight.value=1;v.charge.value.set(1,1);
      }
      v.age.value=t;v.clock.value=time+t;
    },{order:8});
    const c=own?edgeTint[u.hero]:'#ff5a28';
    // Place the signature only when the leading pair reaches the target.
    // A ranged hit uses its original contact point even if the target runs.
    if(own)mark(fx,u.hero,x,y,z,angle,1.29,.21,.34,.345);
    if(fx.flash!==false)fx.light(cx,py+1.14,cz,c,own?17:11,.21);
  }
  dispose(){this.mesh.removeFromParent();this.mesh.material.dispose()}
}
