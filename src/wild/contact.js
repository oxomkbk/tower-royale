/** One world-space cut with splinters sharing a mesh and a clock.
 * The first two blades sit on the cutting plane. Shrapnel leaves it. */
import * as T from 'three';
import {P} from '../render/vfx.js';
import {mark,prepareMarks} from './impact-marks.js';
import {fracture} from '../render/fracture.js';
import {flight} from './weapon-flights.js';
import {strikeSite} from './weight-transfer.js';
import {prepareStreams,recordStrike} from './impact-streams.js';
import {intercept,prepareBinds,returnEdge} from './bind-effects.js';

export const edgeTint={jianchen:'#44e9ff',yueying:'#c688ff',lingxiao:'#ffb739',zhuguang:'#ff7139',
  zhenyue:'#ff8c24',leisun:'#8770ff'};
const profile={jianchen:0,yueying:1,lingxiao:2,zhuguang:3,zhenyue:4,leisun:5};
// Slopes of the actual wrist paths in forms.js. The second cut always
// travels in reverse, rising for the sword and falling for the left knife.
const slopes={
  jianchen:[0,-.21,-.32,-.98,1.18],
  yueying:[0,.28,.37,-.22,1.12],
  lingxiao:[0,.09,.12,-1.12,1.33],
  zhuguang:[0,-.12,-.47,-.52,1.18],
  zhenyue:[0,.32,.44,-1.36,1.13],
  leisun:[0,.02,.32,-.64,1.27]
};
// A pursuing jab runs along the direction of travel. The paired blades
// sweep up, while the heavier weapons finish low on the far side.
export const pursuitSlope={jianchen:-.41,lingxiao:-.09,yueying:.64,zhuguang:-.71,
  zhenyue:-.52,leisun:.13};
export const cutSlope=(hero,combo,counter)=>counter?.65:(slopes[hero]||slopes.jianchen)[combo];
const warm='#ffba60',frost='#c6fbff',pearl='#fff4cb';
let spray;
function fan(){
  const xyz=[],uv=[],index=[];
  for(let i=0;i<54;i++){
    const rows=i<4?18:3;
    for(let j=0;j<=rows;j++){
      const n=xyz.length/3;
      for(let h=-1;h<=1;h++){
        xyz.push(j/rows,h,i);
        uv.push(j/rows,h);
        if(j&&h>-1){
          const b=n+h+1;
          index.push(b-4,b-3,b,b-4,b,b-1);
        }
      }
    }
  }
  spray=new T.BufferGeometry();
  spray.setIndex(index);
  spray.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  spray.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return spray;
}
function flare(){
  const m=new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{age:{value:0},tint:{value:new T.Color()},bank:{value:0},salt:{value:0},
      gain:{value:1},style:{value:0},sense:{value:1},weapon:{value:0}},
    vertexShader:`
      uniform float age,style,bank,salt,sense,weapon;
      varying vec3 v;
      varying float fade;
      float rand(float x){return fract(sin(x*45.831+salt)*3712.293);}
      void main(){
        v=position;
        float i=position.z,t=uv.x,h=uv.y;
        vec3 p;
        if(i<4.){
          float d=1.-smoothstep(.03,.49,age);
          float s=1.-2.*mod(i,2.);
          float lengthScale=(i<2.?2.7:style==1.?2.52:1.12);
          float extent=.38+.62*smoothstep(.0,.2,age);
          float x=t*lengthScale*extent;
          float ridge=(sin(t*13.+i)*.028+sin(t*41.+i)*.016)*t;
          float y=h*(1.-t)*(.128+.12*sin(3.14159*t))*d+ridge;
          float a=i<2.?0.:style==1.?1.57:1.19;
          if(style<.5){
            // Open the two knife cuts in opposite directions, align the
            // lance with the shaft, and give the hammer a blunt low edge.
            if(weapon==1.){
              a=i<2.?.31:-.31;
              x*=i<2.?.94:1.95;
              y+=s*.33*t*t;
            }else if(weapon==2.){
              x*=.73;
              a=i<2.?.76:2.36;
            }else if(weapon==3.){
              y+=.3*sin(t*3.14159);
            }else if(weapon==4.){
              y=y*1.61-.51*t*t;
            }else if(weapon==5.){
              y+=.124*sin(173.2*floor(t*17.))*sin(t*3.14159);
            }
          }
          p=vec3(x*cos(a)*s-y*sin(a),x*sin(a)*s+y*cos(a),-.09*sin(4.*t));
          if(weapon==2.&&style<.5)p.z+=t*1.95;
          if(style==3.){
            // Twin chevrons close around the cut, then split behind it.
            float hand=i<2.?1.:-1.;
            float offset=.54*(1.-extent);
            p=vec3(s*x*.67,hand*(y+offset+.42*t),t*1.48+age*1.36-.56);
          }
        }else{
          float spread=rand(i+4.3),speed=rand(i),spin=rand(i+7.7);
          float a=i<19.?(spread-.5)*1.07:spread*6.28318;
          float drag=1.-pow(1.-age,4.);
          float travel=(.66+1.92*speed)*drag;
          float blade=(i<19.?1.35:.58)*(.25+.75*spin)*(1.-age);
          float width=(i<19.?.041:.068)*(.38+.62*speed)*(1.-age);
          vec3 dir=vec3(cos(a)*sense,sin(a),spin*1.15-.48);
          vec3 right=vec3(-sin(a)*sense,cos(a),spin-.5);
          // Faster chips from a thrust fly past the target. Heavy splinters
          // drift out more slowly and fall back with a steeper trajectory.
          if(weapon==2.)dir.z+=1.21*speed;
          if(weapon==4.){width*=1.69;blade*=.62;travel*=.8;}
          if(weapon==1.&&i<12.)dir.x*=-1.;
          float start=max(.0,travel-blade);
          p=dir*mix(start,travel+.13,t)+right*h*width*sin(t*3.141593);
          p+=vec3(sin(bank),cos(bank),0.)*(.42*drag-(weapon==4.?2.4:1.31)*age*age);
          if(style==3.)p.z+=drag*(.85+speed*1.47);
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        fade=smoothstep(.6,2.53,-view.z);
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:`
      varying vec3 v;
      varying float fade;
      uniform vec3 tint;
      uniform float age,gain;
      void main(){
        float core=1.-step(3.5,v.z);
        float life=1.-smoothstep(.055,mix(.81+.17*sin(v.z*11.),.48,core),age);
        float beam=(exp(-abs(v.y)*11.)+.36*exp(-abs(v.y)*2.9))
          *(1.-smoothstep(.18,1.,v.x))*smoothstep(age*.82-.09,age*.82+.06,v.x);
        float chip=(.29+.85*v.x)*(1.-.57*abs(v.y));
        vec3 gold=vec3(1.6,1.13,.54);
        vec3 c=mix(gold,tint*1.55,step(.32,fract(v.z*.317+.42)));
        // A dark shard with a single glowing bevel survives over bloom.
        float heat=smoothstep(.1,.79,v.x+.5*v.y-age*.73);
        c=c*(.13+1.19*heat)+gold*.57*smoothstep(.67,.98,v.x);
        c=mix(c,tint*1.76+vec3(1.23,1.03,.82)*(1.-v.x),core);
        float a=life*mix(chip,beam,core)*gain*fade;
        gl_FragColor=vec4(c,min(.97,a));
      }`
  });
  m.forceSinglePass=true;
  return m;
}
function sparks(f,x,y,z,dir,bank,size,color,style=0,sense=1,weapon=0){
  f.mesh('wild-contact',spray||fan(),flare,style?.43:.355,(k,m)=>{
    const p=m.material.uniforms;
    p.age.value=k;
    if(k===0){
      p.tint.value.set(color);
      p.weapon.value=weapon;
      p.style.value=style;p.bank.value=bank;p.sense.value=sense;
      p.salt.value=((f.time||0)%17)*9;
      p.gain.value=(.44+.56*(f.crowd??1))*(f.flash===false?.44:1);
      m.position.set(x,y,z);m.rotation.set(0,dir,bank,'YXZ');m.scale.setScalar(size);
    }
  },{order:9});
}
export function prepareContact(f){
  prepareBinds(f);
  prepareStreams(f);
  sparks(f,0,-50,0,0,0,.001,warm);
  prepareMarks(f);
}
export function clash(f,e,own){
  const site=intercept(f,e,own);
  if(!site||!own||e.type==='guard')return;
  const {x,y,z,yaw,side}=site,parry=e.type==='parry';
  const limited=f.crowd<.72||f.q<.7||f.flash===false;
  mark(f,e.type,x,y,z,yaw,parry?.94:.82,side*(parry?-.21:.13),.15,.032);
  if(!limited)fracture(f,e.u.hero,x,y,z,yaw,parry?.92:.78,parry?2:3);
}
// Only the resolved hit is allowed to release a solid blade. A cleave or
// shotgun volley shares one silhouette and keeps sparks at the other hits.
const lastFlight=new WeakMap();
export function weaponContact(f,e,site){
  const {u,target:v,combo,counter,riposte,broke,projectile}=e;
  const art=e.heavy&&!combo&&!projectile&&!e.volley;
  if(!v||e.blocked||!(combo||broke||counter||riposte||projectile||art))return;
  if(combo&&(f.crowd<.72||f.q<.7)&&!broke)return;
  const age=f.time-(lastFlight.get(f)??-1);
  if(age>=0&&age<.065)return;
  lastFlight.set(f,f.time);
  const {x,y,z,yaw}=site||strikeSite(e);
  const kind=riposte?'riposte':broke?'break':counter?'counter':projectile?'shot':art?'art':combo;
  const bank=e.pursuit?pursuitSlope[u.hero]:combo<3&&!counter&&!riposte?cutSlope(u.hero,combo,false):0;
  return flight(f,u.hero,kind,x,y,z,yaw,
    v.boss?1.38:v.beast?.8:1,bank);
}
// Frame time belongs to the shared effect pool. One cleave or a mob
// attacking at the same time gets one full spray in each direction.
const batches=new WeakMap();
// A skill can report several contacts in a single physics tick. Keep the
// first arrival, with small coloured sparks at the remaining contacts.
const arrivals=new WeakMap();
export function skillContact(f,e,site=strikeSite(e)){
  const {u,heavy,combo}=e;
  if(e.blocked)return;
  const {x,y,z,yaw}=site;
  const hue=edgeTint[u.hero]||warm, arrow=e.arrow&&!heavy;
  const turn=e.riposte||e.counter;
  const bank=combo?cutSlope(u.hero,combo,turn):e.arrow?.22:-.14;
  recordStrike(f,e,site,bank);
  // The pulse owns the big area effect. A single target only needs a
  // short spark where a hit actually registered, not a second eruption.
  if(e.volley){
    f.burst(x,y,z,{type:P.spark,n:heavy?6:3,c:hue,c2:pearl,s:heavy?.17:.12,
      sp:3.3,vy:1.81,g:-9,life:.24,vx:Math.sin(yaw)*3.7,vz:Math.cos(yaw)*3.7});
    return;
  }
  // The cutting plane and its afterstroke now replace the circular
  // explosion that used to overlap a heavy weapon and the victim.
  if(combo&&(heavy||turn))return;
  if(!combo){
    const speed=arrow?6.9:heavy?10.7:5;
    f.burst(x,y,z,{type:P.spark,n:heavy?13:7,c:hue,c2:pearl,
      s:heavy?.22:.153,sp:3.8,vy:1.88,g:-13,life:.33,
      vx:Math.sin(yaw)*speed,vz:Math.cos(yaw)*speed});
    f.one(x,y,z,{type:P.star,c:pearl,c2:hue,s:(heavy?1.04:.57)*(f.flash===false?.42:1),life:.146});
  }
  const delta=f.time-(arrivals.get(f)??-1);
  if(delta>=0&&delta<.091)return;
  arrivals.set(f,f.time);
  const scale=e.riposte||e.counter?1.32:combo===4?1.21:heavy?1.06:arrow?.69:.79;
  fracture(f,u.hero,x,y,z,yaw,scale,0,bank);
  if(heavy&&!combo&&f.flash!==false)f.light(x,y,z,hue,14,.17);
}
export function contact(f,e,own,site=strikeSite(e)){
  const {u,target:v,combo,heavy,counter,pursuit}=e;
  const {x,y,z,yaw:angle}=site,s=Math.sin(angle),c=Math.cos(angle);
  // A block already emitted its own event. A hit past the raised guard
  // from behind is still an ordinary hit.
  // Recorded strikes from before the hit metadata only carry the poses.
  if(e.blocked??(v.guard&&Math.cos(v.yaw-angle)<-.12))return;
  const turn=counter||e.riposte;
  const hue=own?turn?'#74ffdd':edgeTint[u.hero]||warm:'#ff632c';
  if(turn) returnEdge(f,e,own,site,own&&e.riposte?'#ffd664':hue);
  let last=batches.get(f);
  if(!last){last={deal:-1,take:-1};batches.set(f,last)}
  const key=own?'deal':'take',age=(f.time??0)-last[key];
  if(age>=0&&age<(own?.04:.095)){
    if(age>0||f.crowd>.72)f.burst(x,y,z,{n:3,type:P.spark,c:hue,c2:pearl,s:.12,life:.22,sp:3.8});
    return;
  }
  last[key]=f.time??0;
  const strength=(turn?1.19:combo===4?1.14:pursuit?1.09:heavy?1.03:combo===2?.83:.7)*
    (own?1:.67)*(e.armored&&!e.broke?.72:1);
  const bank=pursuit?pursuitSlope[u.hero]??0:cutSlope(u.hero,combo,turn),sense=combo===2?-1:1;
  const cut=own&&(heavy||turn);
  sparks(f,x,y,z,angle,bank,strength*(cut?.74:1),hue,turn?1:pursuit?3:0,sense,profile[u.hero]);
  // Keep one bright contact and one dynamic light. The terrain owns the
  // wider impulse of a launcher or a return, even on a multi-target hit.
  const packed=f.crowd<.72||f.q<.7;
  if(own&&f.flash!==false&&combo!==4&&!turn&&(!packed||heavy))
    f.light(x,y,z,hue,heavy?19:11,.136);
  f.one(x,y,z,{type:P.star,c:pearl,c2:hue,s:(f.flash===false?.34:packed?.53:.81)*strength,life:.11});
  if(packed||cut)return;
  const speed=5.8*sense*Math.cos(bank);
  f.burst(x,y,z,{type:P.spark,c:hue,c2:pearl,n:own?8:6,s:.186,sp:3.8,
    vx:c*speed,vz:-s*speed,vy:2.34+5.8*sense*Math.sin(bank),life:.38,g:-12});
}
export function slipstream(f,u,local){
  const {x,y,z,dashX:dx,dashZ:dz}=u;
  const color=local?edgeTint[u.hero]:'#ff8e54';
  f.burst(x,y+.13,z,{type:P.spark,c:color,c2:frost,n:local?15:5,s:.17,sp:2.25,life:.35,
    g:-6,vx:-dx*6,vz:-dz*6,vy:1.3,drag:4});
  if(!local)return;
  flight(f,u.hero,'dash',x,y,z,Math.atan2(dx,dz),1,0,u);
  for(const sign of [-1,1]){
    const tail=new T.Vector3(),height=sign===1?.22:.89;
    f.ribbon(()=>!u.dash||u.dead||u.shadowStep?null:
      tail.set(u.x+sign*dz*.25,u.y+height+Math.sin(u.dash*14)*.16,u.z-sign*dx*.25),
      sign===1?.11:.16,color,pearl,1.14);
  }
  f.one(x,y+.18,z,{type:P.star,c:color,c2:frost,s:.66,life:.14});
}
