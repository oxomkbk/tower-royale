/** Effects linked to real props and kill rewards. The paper birds are purely
 * visual. Collecting them never gates healing or awards the kill twice. */
import * as T from 'three';
import {P} from '../render/vfx.js';
import {edgeTint} from './contact.js';

let bird;
function crane(){
  if(bird)return bird;
  const xyz=[],panel=[];
  function fold(a,b,c,hue,light,wing=0){
    for(const p of [a,b,c]){xyz.push(...p);panel.push(hue,light,wing)}
  }
  const tail=[0,.29,-.73],breast=[0,.024,.29],back=[0,.18,.042],belly=[0,-.103,-.055];
  const head=[0,.4,.52],beak=[0,.34,.745];
  for(const s of [1,-1]){
    const hip=[s*.115,.031,-.06],neck=[s*.053,.122,.26],crown=[s*.04,.386,.43];
    fold(hip,belly,tail,.82,.65);fold(hip,back,tail,.29,1.35);
    fold(hip,back,neck,.18,.84);fold(hip,neck,belly,.32,.55);
    fold(neck,belly,breast,.95,.95);fold(neck,breast,head,.35,1.38);
    fold(neck,head,crown,.87,.87);fold(head,beak,crown,.72,2.35);
    const elbow=[s*.48,.126,.127],tip=[s*.965,.182,-.39],rear=[s*.267,.041,-.411];
    fold(hip,neck,elbow,.29,1.5,s);fold(hip,elbow,rear,.9,.75,s);
    fold(elbow,rear,tip,.24,1.77,s);
    // Narrow gold folds and inset vane line.
    fold(hip,[s*.25,.065,-.397],tip,.93,1.25,s);
    fold([s*.305,.073,-.355],[s*.49,.135,.085],tip,.78,1.12,s);
    fold(elbow,[s*.49,.14,.049],tip,.02,2.6,s);
  }
  bird=new T.BufferGeometry();
  bird.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  bird.setAttribute('facet',new T.Float32BufferAttribute(panel,3));
  return bird;
}
function paper(){
  return new T.ShaderMaterial({side:T.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false,
    uniforms:{clock:{value:0},tint:{value:new T.Color()},alpha:{value:0}},
    vertexShader:`
      attribute vec3 facet;
      uniform float clock;uniform vec3 tint;
      varying vec3 colorFold;
      void main(){
        vec3 p=position;
        if(abs(facet.z)>.5){
          float reach=max(abs(p.x)-.105,0.);
          float a=.27+.85*sin(17.*clock-reach*.65);
          p.x-=facet.z*reach*(1.-cos(a));p.y+=reach*sin(a);
        }
        vec3 ink=mix(vec3(1.75,1.27,.58),tint,facet.x);
        colorFold=ink*facet.y*(.89+.19*sin(clock*12.+p.z*5.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`varying vec3 colorFold;uniform float alpha;
      void main(){gl_FragColor=vec4(colorFold,alpha);}`});
}
const key='returning-crane';
export function warmCrane(f){
  if(!f.pool[key]?.length)f.mesh(key,crane(),paper,.01,(_,m)=>{m.position.y=-81});
}
export function returnFlight(f,foe,me){
  if(me.dead)return;
  const start=new T.Vector3(foe.x,foe.y+(foe.boss?1.61:.86),foe.z);
  const yaw=Math.atan2(me.x-foe.x,me.z-foe.z);
  const dx=Math.cos(yaw),dz=-Math.sin(yaw),c=edgeTint[me.hero]||'#34e2f6';
  const count=f.q<.7?1:3;
  for(let i=0;i<count;i++){
    const lane=i===0?0:i===1?1:-1,dir=new T.Vector3();
    const duration=.96+.114*i;
    const path=(p,k)=>{
      const arc=Math.sin(k*Math.PI),w=arc*(lane*(1.72+.36*arc)+Math.sin(2*Math.PI*k)*.57);
      const v=k*k*(3-2*k);
      p.set(start.x+dx*w+(me.x-start.x)*v,start.y+(me.y+1.11-start.y)*v+
        arc*(lane?1.16:1.94),start.z+dz*w+(me.z-start.z)*v);
    };
    const effect=f.mesh(key,crane(),paper,duration,(k,m,t)=>{
      const v=m.material.uniforms;
      if(k===0)v.tint.value.set(c);
      path(m.position,k);path(dir,k+.005);dir.sub(m.position);
      m.rotation.set(-Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),
        Math.atan2(dir.x,dir.z),lane*(.21+.48*Math.sin(k*6.28)),'YXZ');
      v.clock.value=t+i*1.1;
      v.alpha.value=me.dead?0:Math.min(.96,k*8,(1-k)*6);
      m.scale.setScalar((lane?.5:.66)*(.3+.7*Math.min(1,k*7,(1-k)*4)));
    },{order:8});
    f.ribbon(()=>effect.dead||effect.t>=duration||me.dead?null:effect.m.position,
      lane?.081:.124,lane?c:'#ffbe49','#fff2af',1.03);
  }
}

/** Select the closest visible prop of each kind at impact time. The wind
 * will actually travel to that prop before it sheds sparks or blossom. */
export function anchors(field,x,y,z,r){
  const {world,sim}=field;
  if(field.nextBloom>sim.time||Math.hypot(x-sim.me.x,z-sim.me.z)>12)return [];
  field.nextBloom=sim.time+.42;
  const reach=r+3.6,origin={x,y,z};
  let lamp,branch;
  for(const [px,pz] of world.lanternSites||[]){
    if(Math.abs(px-x)>reach||Math.abs(pz-z)>reach)continue;
    const d=Math.hypot(px-x,pz-z);
    if(d<.96||d>(lamp?.d??reach))continue;
    const root={x:px,y:sim.floor(px,pz),z:pz};
    if(Math.abs(root.y-y)>1.48||sim.clear&&!sim.clear(origin,root))continue;
    lamp={...root,d,lift:1.77};
  }
  for(const tree of world.foliage.boughs||[]){
    const dx=tree.x-x,dz=tree.z-z;
    if(Math.abs(dx)>reach||Math.abs(dz)>reach||Math.abs(tree.y-y)>1.48)continue;
    const d=Math.hypot(dx,dz);
    if(d<1.42||d>(branch?.d??reach))continue;
    const k=tree.s/Math.max(1,d)*.63;
    const root={x:tree.x-dx*k,y:tree.y,z:tree.z-dz*k};
    if(sim.clear&&!sim.clear(origin,root))continue;
    branch={...root,d,lift:3.38*tree.s*(tree.sy||1),branch:true};
  }
  return [lamp,branch].filter(Boolean);
}
export function stirProp(field,prop,c,dx,dz){
  const {fx,world}=field,{x,z}=prop,y=prop.y+prop.lift;
  const low=fx.q<.7||fx.flash===false;
  if(prop.branch){
    fx.burst(x,y,z,{type:P.petal,alpha:true,
      n:low?12:26,c:world.theme?.petals??'#ff8fab',c2:'#ffe2cc',s:.134,s1:.073,r:1.07,
      vx:dx*2.17,vz:dz*2.17,sp:1.94,vy:-.71,g:-2.51,life:1.78,drag:.41,k:1.16});
  }else if(!low){
    fx.one(x,y,z,{type:P.glow,c,s:1.46,s1:.25,life:.49,k:1.15});
  }
  fx.burst(x,y,z,{type:P.spark,c,c2:prop.branch?'#ffedd2':'#ffc13e',n:low?7:16,
    s:low?.114:.158,s1:0,r:.22,sp:1.42,vy:1.27,g:-1.36,life:.81});
}
