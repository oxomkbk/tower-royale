/** A single batch for a tower's light well, ribbon streamers, luminous
 * motes and floor inlay. All distances refer to the local tower pedestal. */
import * as T from 'three';
import {shared} from './terrain.js';

const vs=/* glsl */`
 uniform float time, hot, royal, scale, seed;
 varying vec2 uv0;
 varying vec3 data;
 const float TAU=6.2831853;
 void main(){
   float u=position.x,v=position.y,id=position.z;
   float t=time*.81+seed;
   float a=TAU*u;
   float k=fract(sin(id*187.31+3.)*381.228);
   float strength=1.;
   vec3 p;
   vec2 offset=vec2(0.);
   float mainRadius=mix(2.33,6.12,royal);
   float top=mix(6.,5.8,royal);
   if(id<.5){
     // Mosaic at the ground, inside the actual footprint.
     float r=mainRadius*(.86+.18*v);
     p=vec3(sin(a)*r,.105,cos(a)*r);
   }else if(id<1.5){
     float f=v*.5+.5;
     float r=(1.04-.83*f)*mix(.77,1.91,royal);
     p=vec3(sin(a)*r,mix(5.5,3.,royal)+f*mix(6.6,16.,royal),cos(a)*r);
   }else if(id<6.5){
     // Layered gold-lined crescents spiral toward the peak.
     float spin=id<4.?1.:-1.;
     a=u*3.64+id*2.52+t*spin*(.84+.2*k);
     float r=mainRadius*(.92-.55*u+.04*sin(6.28*u));
     float height=mix(.44+u*6.72,.68+u*9.,royal);
     float flutter=sin(8.*u+t*1.35+id)*.31;
     float width=mix(.34,.52,royal)*v*(.17+.83*sin(u*3.14));
     p=vec3(sin(a)*(r+width*.6),height+flutter+width,cos(a)*(r+width*.6));
     strength=.69+.31*cos(t*1.13+id);
   }else{
     // Tiny rising sparks and eight-pointed glints.
     float f=fract(k*67.+time*(.104+.13*k));
     a=k*76.+t*(.34+.25*k)+f*2.;
     float r=mainRadius*(.35+.65*fract(k*783.))*(1.-.43*f);
     p=vec3(sin(a)*r,.24+f*mix(9.,14.,royal),cos(a)*r);
     float size=(.04+.15*k)*(.8+.54*royal);
     offset=vec2(u*2.-1.,v)*size;
     strength=pow(max(0.,sin(f*3.14159)),.78)*(.69+.31*sin(time*6.+k*310.));
   }
   vec4 mv=modelViewMatrix*vec4(p*scale,1.);
   mv.xy+=offset;
   uv0=position.xy;
   // Keep the long plume clear of the top-down view.
   float side=length((cameraPosition-modelMatrix[3].xyz).xz)/max(1.,length(cameraPosition-modelMatrix[3].xyz));
   if(id>.5&&id<1.5)strength*=smoothstep(.25,.78,side);
   data=vec3(id,strength*smoothstep(1.,6.,-mv.z),k);
   gl_Position=projectionMatrix*mv;
 }`;
const fs=/* glsl */`
 uniform vec3 dye;
 uniform float hot,time,royal,seed;
 varying vec2 uv0;
 varying vec3 data;
 float fil(float d,float w){return 1./(1.+d*d/(w*w));}
 void main(){
   float id=data.x,u=uv0.x,v=uv0.y,x=abs(v);
   float t=time*.72+seed;
   vec3 gold=vec3(1.46,.74,.16);
   vec3 c;
   if(id<.5){
     float a=u*6.2831853;
     float steps=mix(8.,16.,royal);
     vec2 q=vec2(fract(u*steps+.022*t)-.5,v*.53);
     float diamond=fil(abs(q.x)+abs(q.y)-.27,.013);
     float pulse=pow(max(0.,cos(a*3.-time*2.)),8.);
     float arc=.23+fil(x-.7,.062)+.24*fil(x-.84,.04);
     c=gold*diamond*(.41+pulse)+dye*arc*(.41+.64*pulse);
     c*=1.-smoothstep(.84,1.,x);
   }else if(id<1.5){
     float f=.5+.5*v;
     float mote=sin(6.283185*u*12.+sin(6.*f-time)*1.27);
     float shaft=pow(1.-f,2.)*smoothstep(0.,.22,f);
     c=dye*shaft*(.25+.48*mote*mote+.72*hot);
   }else if(id<6.5){
     float silk=fil(v,.29)*.24+fil(v,.045)*1.28;
     float border=fil(x-.42,.041);
     float run=pow(max(0.,cos(u*6.-t*2.23+id)),12.);
     c=(dye*silk+gold*border*.62)*sin(u*3.14159)*(.52+run*1.53);
   }else{
     vec2 q=abs(vec2(2.*u-1.,v));
     float r=dot(q,q);
     float glint=exp(-12.*r)+exp(-2.8*r-83.*q.x*q.y);
     c=mix(gold,dye,step(.46,data.z))*glint*2.7*(1.-smoothstep(.54,1.,r));
   }
   gl_FragColor=vec4(c*data.y*(.83+.93*hot+.19*royal),1.);
 }`;

export function crown(entry){
  const u=entry.u,royal=u.tier===4;
  const pos=[],index=[];
  for(let layer=0;layer<(royal?105:51);layer++){
    const segments=layer<2?92:layer<7?46:1;
    for(let i=0;i<=segments;i++){
      const a=pos.length/3;
      pos.push(i/segments,-1,layer,i/segments,1,layer);
      if(i>0)index.push(a-2,a-1,a,a,a-1,a+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setIndex(index);
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,royal?8:6,0),royal?12:9);
  const mat=new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    uniforms:{time:shared.time,hot:(entry.hotU={value:0}),royal:{value:royal?1:0},
      seed:{value:u.x*.274+u.z*.081},scale:{value:royal?1:1+(u.tier-1)*.08},
      dye:{value:new T.Color(u.team?0xff4025:0x23d4ff)}}});
  mat.forceSinglePass=true;
  const mesh=new T.Mesh(geo,mat);
  mesh.renderOrder=5;
  entry.g.add(mesh);
  entry.beam=mesh;
}
