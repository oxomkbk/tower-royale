import * as T from 'three';
import {edgeTint,cutSlope} from './contact.js';
import {weapon} from './footwork.js';

// Two surfaces in one draw. The cutting edge is broad at contact, the
// much thinner second sheet peels away from it in the follow-through.
let surface;
const styles={jianchen:0,lingxiao:1,yueying:2,zhuguang:3,zhenyue:4,leisun:5};
function geometry(){
  if(surface)return surface;
  const pos=[],uv=[],idx=[];
  const steps=72,rows=6;
  for(let side=0;side<2;side++)for(let j=0;j<=rows;j++){
    for(let i=0;i<=steps;i++){
      const n=pos.length/3;
      pos.push(i/steps,j/rows,side);uv.push(i/steps,j/rows);
      if(i&&j)idx.push(n-steps-2,n-1,n,n-steps-2,n,n-steps-1);
    }
  }
  surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  surface.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  surface.setIndex(idx);
  return surface;
}
function lacquer(){
  const mat=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false,
    uniforms:{phase:{value:0},power:{value:1},tint:{value:new T.Color()},
      span:{value:3},style:{value:0},salt:{value:0},gain:{value:1},weapon:{value:0}},
    vertexShader:`
      uniform float phase,span,style,power,salt,weapon;
      varying vec3 st;
      void main(){
        float t=uv.x,w=uv.y-.74,echo=position.z;
        float body=max(.0,sin(t*3.141593));
        float a=(t-.5)*span;
        float fling=smoothstep(.25,.97,phase);
        float advance=smoothstep(0.,.36,phase);
        float width=(1.-.64*echo)*body*(.83+.17*sin(8.*t+salt));
        vec3 p;
        if(style==3.){
          // Guard compresses at the weapon, then flicks out at both ends.
          float signX=1.-2.*echo;
          float r=(.18+.82*advance+.26*fling)*(.76+w*.34);
          p=vec3(signX*(.07+sin(t*3.14159)*r), (t-.5)*2.63*r,
            -.62*(1.-body)*r+fling*.99+w*.49);
        }else if(style==4.){
          // Two tapered jets run up the sides of the airborne target.
          float angle=t*3.65+echo*3.14159+phase*3.;
          float r=(.44+.46*body+w*.52)*(.36+.64*advance);
          p=vec3(cos(angle)*r,t*3.41,sin(angle)*r);
        }else if(style==1.){
          // Straight lunge. The two cutting ribbons corkscrew around the point.
          float r=(.16+w*.14)*body*(1.+fling);
          float whirl=(weapon==5.?15.6:7.8)*t-6.*phase+echo*3.14159;
          p=vec3(cos(whirl)*r,sin(whirl)*r,(.12+t*(.94+.32*fling))*advance);
        }else{
          float r=.64+.37*advance+.21*fling + w*width*.62*power;
          r-=echo*(.19+.07*sin(t*9.+phase*4.));
          float lift=(w*width*.245+.044*sin(a*2.6+phase*3.));
          lift+=echo*(.055+.11*sin(4.2*t+phase*6.));
          if(weapon==1.)lift+=.077*body*echo*cos(7.*a-8.*phase);
          if(weapon==2.)lift+=.13*body*sin(4.*a-1.87*phase);
          if(weapon==3.)lift+=.13*echo*body*sin(.95*a+1.);
          if(weapon==4.)r+=.061*body*abs(sin(9.*a+salt));
          if(weapon==5.)lift+=.11*body*(fract(sin(t*49.+salt)*313.51)-.5);
          p=vec3(sin(a)*r,lift,cos(a)*r);
          if(style==2. && echo>.5){
            // Twin blades or a riposte: scissor through the primary arc.
            p.xy=mat2(.15,-.99,.99,.15)*p.xy;
          }
        }
        st=vec3(uv,echo);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float phase,salt,gain,style,weapon;
      varying vec3 st;
      void main(){
        float x=st.x,y=st.y,b=st.z;
        float k=phase-.045*b;
        float head=k*(style==1.||style==3.?3.42:1.93);
        float visible=(1.-smoothstep(head-.06,head+.055,x))
          *smoothstep(k*1.9-.93,k*1.9-.52,x)
          *smoothstep(.0,.11,min(x,1.-x))*(1.-smoothstep(.54,1.,phase));
        float flow=x*21.-k*22.+salt;
        float fray=.043*sin(flow*.72+y*13.)+.017*cos(flow*2.1-y*17.);
        float serration=fray*(1.-y);
        float d=abs(y-.74+serration*.46);
        float line=exp(-d*59.)+.36*exp(-d*13.);
        float hairs=pow(.5+.5*cos((y+serration)*63.+flow*.72),6.);
        float body=smoothstep(.0,.6,y+serration*3.)*(1.-smoothstep(.71,.99,y));
        float split=exp(-abs(y-.36+fray*1.46)*92.)*smoothstep(-.4,.6,sin(flow*.6));
        vec3 pearl=vec3(1.22,1.06,.76);
        if(style<3.){
          // The second edge is interrupted by gold facets on a hammer,
          // feather barbs on a sabre and violet forks on a bayonet.
          if(weapon==0.)split+=exp(-74.*abs(y-.57+.04*sin(4.*flow)));
          if(weapon==1.){
            float scale=fract(x*16.-k*1.75);
            split+=exp(-48.*abs(y-.19-.35*abs(scale-.5)));
          }
          if(weapon==4.)body*=.24+.9*smoothstep(.17,.24,fract(x*12.));
          if(weapon==3.)body*=.72+.41*sin(7.*flow+18.*y);
          if(weapon==2.)pearl=vec3(1.28,.54,.91);
          if(weapon==5.)pearl=vec3(.21,1.21,1.32);
        }
        vec3 c=tint*tint*(body*(.45+.61*hairs))+tint*(1.24*line+split)
          +pearl*(.63*line+.56*split+body*.024);
        gl_FragColor=vec4(c,visible*gain*(1.-b*.35));
      }`
  });
  mat.forceSinglePass=true;
  return mat;
}
export function prepareWave(f){
  if(!f.pool['wild-wave']?.length)
    f.mesh('wild-wave',geometry(),lacquer,.01,(_,m)=>{m.position.y=-80;m.scale.setScalar(.001)});
}
export function deflect(f,e,own){
  const {u,target:v}=e,parry=e.type==='parry';
  const dir=Math.atan2(v.x-u.x,v.z-u.z);
  const x=u.x+.82*Math.sin(dir),z=u.z+.82*Math.cos(dir),y=u.y+1.18;
  const scale=parry?1.56:1.03;
  f.mesh('wild-wave',geometry(),lacquer,parry?.38:.23,(k,m)=>{
    const p=m.material.uniforms;
    p.phase.value=k;
    if(!k){
      p.style.value=3;p.salt.value=dir;p.span.value=1;p.power.value=1;
      p.tint.value.set(own?parry?'#ffbc37':'#67daff':'#ff603a');
      p.gain.value=(f.flash?1:.63)*(parry?1.29:.87);
      m.scale.set(scale,scale,parry?1:.32);
      m.rotation.set(0,dir,-.29,'YXZ');
      m.position.set(x,y,z);
    }
  },{order:8});
}
// The launcher leaves a rising spiral at the point of impact. Starting
// pursuit reverses the jet, following the player's actual vertical speed.
export function rising(f,u,colour,pursuit=false){
  const {x,y,z}=u;
  f.mesh('wild-wave',geometry(),lacquer,pursuit?.65:.39,(k,m)=>{
    const p=m.material.uniforms;
    if(!k){
      p.style.value=4;p.salt.value=x;p.span.value=1;p.power.value=1;
      p.tint.value.set(colour);p.gain.value=f.flash?1.18:.69;
    }
    p.phase.value=k;
    if(!pursuit){m.position.set(x,y+.24,z);return}
    if(!u.diving||u.dead){m.visible=false;return}
    m.scale.set(1.31,-1.29,1.31);
    m.position.set(u.x,u.y+4.39,u.z);
  },{order:8});
}
export function weaponSweep(f,a,e,own){
  const {u,motion}=a,{hero}=u,cut=e.combo,seq=a.swing;
  const answer=e.counter||e.riposte,strong=cut>=3||answer;
  const point=!answer&&((cut===1&&(hero==='lingxiao'||hero==='zhuguang'||hero==='leisun'))||(cut===3&&hero==='yueying'));
  const crossed=answer||hero==='yueying'&&cut===4||hero==='leisun'&&cut===3;
  const tint=own?edgeTint[hero]||'#57eaff':'#ff572d';
  const bank=cutSlope(hero,cut,answer);
  const radius=weapon(hero).reach[cut-1],reverse=cut===2||e.riposte?-1:1;
  const wind=strong?.121:.093,tail=(strong?.298:.218)*(hero==='zhenyue'?1.15:hero==='leisun'?.87:1);
  const impact=motion.hit;
  if(a.wake)a.wake.flash=f.flash;
  let locked=false;
  return f.mesh('wild-wave',geometry(),lacquer,impact+tail+.09,(k,m)=>{
    const p=m.material.uniforms;
    if(!k){
      p.tint.value.set(tint);
      p.gain.value=(own?1.14:.52)*(.63+.37*(f.crowd??1))*(f.flash===false?.53:1);
      p.weapon.value=styles[hero]??0;
      p.style.value=point?1:crossed?2:0;
      p.power.value=strong?1.16:1;
      p.span.value=strong?3.37:hero==='lingxiao'?2.24:hero==='zhenyue'?2.84:2.62;
      p.salt.value=seq*1.527;
      m.scale.set(reverse*radius,radius,radius);
    }
    const t=motion.age-impact;
    // Use the same clock as the wrist, including hit stop. Let the edge
    // leave the hand at contact so it cannot be dragged around by a dodge.
    if(seq!==a.swing||!motion.cut||u.dead||t< -wind||t>=tail){m.visible=false;return}
    if(!locked){
      m.position.set(u.x,u.y+1.11,u.z);
      m.rotation.set(0,u.slashYaw??u.yaw,bank,'YXZ');
      locked=t>=0;
    }
    p.phase.value=.32+t*(t<0?.32/wind:.68/tail);
  },{order:7});
}
