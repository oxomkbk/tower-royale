/** One streaming buffer for every terrain pressure front, including the
 * threads climbing to lanterns and blossom branches. The CPU walks each
 * route once. Vertex time drives both the leading edge and its residue. */
import * as T from 'three';
import {WATER_Y} from '../render/terrain.js';
import {P} from '../render/vfx.js';
import {edgeTint} from './contact.js';
import {anchors,stirProp} from './afterglow.js';

const {sin,cos,hypot,atan2,PI}=Math;
const capacity=5,steps=18,lanes=8,rows=3;
const stride=lanes*(steps+1)*rows,indices=lanes*steps*12;
const key='wild-gust-traces';

function geometry(){
  const g=new T.BufferGeometry(),idx=[];
  for(const [name,size] of [['position',3],['flight',4],['pigment',4]]){
    const a=new T.BufferAttribute(new Float32Array(capacity*stride*size),size);
    g.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
  }
  for(let i=0;i<capacity*lanes;i++){
    const start=i*(steps+1)*rows;
    for(let j=0;j<steps;j++)for(let k=0;k<2;k++){
      const t=start+j*rows+k;
      idx.push(t,t+rows,t+1,t+1,t+rows,t+rows+1);
    }
  }
  g.setIndex(idx);
  return g;
}
function paint(){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    uniforms:{clock:{value:0},level:{value:1}},
    vertexShader:/*glsl*/`
      attribute vec4 flight,pigment;
      uniform float clock,level;
      varying vec4 ink;
      varying float side;
      void main(){
        float age=clock-flight.x;
        float t=clamp(age*flight.y,0.,1.);
        float push=sin(3.141593*smoothstep(0.,.58,t));
        float front=smoothstep(-.037,.041,age)*(1.-smoothstep(.09,.48,t));
        vec3 p=position;
        p.y+=flight.z*(.12+.88*push);
        vec4 view=viewMatrix*vec4(p,1.);
        float fade=smoothstep(-.035,.048,age)*(1.-smoothstep(.19,1.,t));
        float alpha=fade*pigment.a*level*smoothstep(.87,2.84,-view.z);
        ink=vec4(pigment.rgb*(.58+.98*front)+vec3(.42,.33,.19)*front,alpha);
        side=flight.w;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader:/*glsl*/`
      varying vec4 ink;
      varying float side;
      void main(){
        float k=abs(side);
        float core=1.-smoothstep(0.,.29,k);
        float edge=1.-smoothstep(.01,.12,abs(k-.78));
        float a=.24*(1.-k)+.59*core+.53*edge;
        gl_FragColor=vec4(ink.rgb*(.74+.45*core+.26*edge),ink.a*a);
      }`});
}

// Direction, cross section, crest height and speed carry the character of
// each weapon. Profiles share the same drawing path, even across a bank.
const imprint={
  jianchen:[.21,.68,.054,.82],
  lingxiao:[.34,.45,.065,.73],
  yueying:[.26,.54,.064,.82],
  zhuguang:[.37,.71,.05,.94],
  zhenyue:[.43,.49,.075,1.16],
  leisun:[.22,.32,.037,.71]
};
export class GustTraces{
  constructor(field){
    this.field=field;this.clock=0;this.slots=[];
    this.foeAt=this.sprayAt=this.windAt=0;
    this.tint=new T.Color();
  }
  warm(){
    if(this.e)return;
    const f=this.field.fx,g=f.pool[key]?.[0]?.geometry||geometry();
    this.e=f.mesh(key,g,paint,Infinity,()=>{},{order:3});
    const mesh=this.e.m;
    mesh.geometry.attributes.pigment.array.fill(0);
    mesh.geometry.attributes.pigment.needsUpdate=true;
    mesh.geometry.setDrawRange(0,indices);
    mesh.material.uniforms.clock.value=0;
  }
  cast(u,x,y,z,yaw,r,fan,deck,major){
    const {field,clock}=this,{sim,fx}=field,hero=u.hero;
    const own=u===sim.me,low=fx.q<.7;
    if(!imprint[hero]||hypot(x-sim.me.x,z-sim.me.z)>(own?21:10))return;
    if(!own){
      if(!major||this.foeAt>clock||fx.crowd<.64)return;
      this.foeAt=clock+(low?.48:.29);
    }
    if(deck)r=Math.min(r,deck);
    if(r<.83)return;
    this.warm();
    // At most two rival fronts. Never evict an active local for a rival.
    const limit=low?3:capacity;
    let pick=-1,old=Infinity;
    for(let i=0;i<(own?limit:low?1:2);i++){
      const p=this.slots[i];
      if(!p){pick=i;break}
      if(p.own&&!own)continue;
      const score=p.end+(p.own?2:0);
      if(score<old){old=score;pick=i}
    }
    if(pick<0)return;
    const c=edgeTint[hero],tint=this.tint.set(c);
    if(!own)tint.lerp(new T.Color(0xff5737),.55);
    const w=this.slots[pick]={x,y,z,own,hero,c,yaw,r,fan,deck,events:[],end:clock,
      power:own?(major?1:.81):.47};
    const count=own?(fan&&hero==='zhuguang'?5:low?4:6):3;
    for(let j=0;j<count;j++)this.path(w,pick,j,count);
    let n=count;
    if(own&&major&&!deck){
      for(const prop of anchors(field,x,y,z,r))this.path(w,pick,n++,count,prop);
    }
    const g=this.e.m.geometry;
    if(n<lanes)g.attributes.pigment.array.fill(0,
      (pick*stride+n*(steps+1)*rows)*4,(pick+1)*stride*4);
    for(const a of Object.values(g.attributes)){
      a.addUpdateRange(pick*stride*a.itemSize,stride*a.itemSize);
      a.needsUpdate=true;
    }
    g.setDrawRange(0,this.slots.length*indices);
  }
  path(w,slot,j,count,prop){
    const {field,tint}=this,{hero,x,y,z,r,fan,deck,yaw,power}=w;
    const {position,flight,pigment}=this.e.m.geometry.attributes;
    const [width,lift,pace,decay]=imprint[hero];
    const sign=j%2?1:-1,k=Math.floor(j/2);
    const spread=hero==='zhuguang'?.76:hero==='lingxiao'?.45:1.59;
    const angle=prop?atan2(prop.x-x,prop.z-z):yaw+(fan?
      (j/(count-1)-.5)*spread:j*(2*PI/count));
    const length=prop?hypot(prop.x-x,prop.z-z):r*(.85+.15*cos(j*4.2));
    const duration=decay*(prop?.62:power);
    let i=(slot*lanes+j)*(steps+1)*rows,cut=false,last=y;
    let wetPoint,wind;
    for(let s=0;s<=steps;s++){
      const t=s/steps,bow=sin(PI*t),zig=sin(s*4.741+j*7.22);
      let a=angle,h=1,d=0,b=1;
      if(prop){
        d=sign*.32*bow;h=.43;
      }else if(hero==='jianchen'){
        // Aligned crystal facets: sharp spearheads with a clear bevel.
        h=s%3===1?1.11:.15;b=s%3===1?1.31:.62;
      }else if(hero==='lingxiao'){
        a+=fan?.096*sign*bow:.79*t;b=.89+.25*cos(6*PI*t);
        h=.72+.59*sin(4*PI*t+k*2);
      }else if(hero==='yueying'){
        // Paired folds fan open and then cross back behind the target.
        a+=sign*(.79*bow-.21);h=.64+.47*cos(2*PI*t+sign);
      }else if(hero==='zhuguang'){
        d=.27*bow*sin(11*t+j*8);
        h=.31+.88*(.5+.5*zig);b=1.21-.65*t;
      }else if(hero==='zhenyue'){
        d=Math.floor(s/3)%2?.21*sign:0;
        h=s%3===0?.18:1;b=s%3===0?.48:1.15;
      }else{
        d=.46*zig*bow;h=.74+.56*zig;b=.57+.39*zig;
      }
      const sn=sin(a),cs=cos(a);
      const px=x+sn*length*t+cs*d,pz=z+cs*length*t-sn*d;
      const ground=deck?y:field.sim.floor(px,pz),wet=!deck&&ground<WATER_Y+.007;
      const floor=Math.max(WATER_Y,ground);
      if(Math.abs(floor-last)>.72||deck&&hypot(px-x,pz-z)>deck||
        !cut&&s>0&&field.sim.solid?.(px,floor+.26,pz))cut=true;
      last=floor;
      const at=this.clock+t*length*pace;
      const climb=prop?prop.lift*t*t*t:0;
      const size=(prop?.16:width)*(.37+.63*bow)*b*power;
      const rise=h*lift*power*bow*(wet?1.24:1);
      const alpha=cut?0:power*Math.min(1,t*6,(1-t)*5);
      for(let side=-1;side<=1;side++,i++){
        position.setXYZ(i,px+cs*side*size,floor+.077+climb,pz-sn*side*size);
        flight.setXYZW(i,at,1/duration,rise*(side===0?1:side===sign?.57:.04),side);
        pigment.setXYZW(i,tint.r*(wet?.68:1),tint.g+(wet?.31:0),tint.b+(wet?.46:0),alpha);
      }
      if(cut||!w.own)continue;
      if(!prop&&s>=8&&s<=15){
        if(wet&&!wetPoint)wetPoint={x:px,y:floor,z:pz,at,dx:sn,dz:cs,wet:true};
        if(s===13)wind={x:px,y:floor,z:pz,at,dx:sn,dz:cs};
      }
      if(prop&&s===steps)w.events.push({prop,at,dx:sn,dz:cs});
    }
    if(wetPoint)w.events.push(wetPoint);
    else if(wind&&j===(fan?Math.floor(count/2):0))w.events.push(wind);
    w.end=Math.max(w.end,this.clock+length*pace+duration);
  }
  arrive(w,p){
    const {clock,field}=this,{fx}=field,{x,y,z,dx,dz}=p;
    if(p.prop){stirProp(field,p.prop,w.c,dx,dz);return}
    if(p.wet&&clock>=this.sprayAt){
      this.sprayAt=clock+.15;
      field.water.ripple(x,z,Math.min(2,w.r*.33+.32));
      fx.burst(x,y+.04,z,{type:P.drop,c:w.c,c2:'#d3fbff',s:.21,s1:.01,r:.29,
        n:fx.q<.7||fx.flash===false?6:13,vx:dx*1.86,vz:dz*1.86,vy:3.24,
        sp:1.65,g:-12,life:.57,k:1.38});
    }else if(!p.wet&&clock>=this.windAt){
      this.windAt=clock+.31;
      field.petals.gust(x,y,z,Math.min(3.46,1.22+w.r*.42));
    }
  }
  frame(dt){
    if(!this.e)return;
    const time=this.clock+=dt,{slots}=this,{fx}=this.field;
    const mesh=this.e.m,v=mesh.material.uniforms;
    v.clock.value=time;
    v.level.value=(fx.flash===false?.42:1)*(.54+.46*(fx.crowd??1));
    let n=0;
    for(let i=0;i<slots.length;i++){
      const w=slots[i];
      if(!w)continue;
      if(time>=w.end){slots[i]=null;continue}
      n=i+1;
      for(let j=w.events.length-1;j>=0;j--){
        const p=w.events[j];
        if(time<p.at)continue;
        this.arrive(w,p);
        w.events.splice(j,1);
      }
    }
    slots.length=n;
    mesh.geometry.setDrawRange(0,n*indices);
  }
  dispose(){
    if(!this.e)return;
    this.slots.length=0;
    this.e.m.geometry.setDrawRange(0,0);
    this.field.fx.free(this.e);
    this.e=null;
  }
}
