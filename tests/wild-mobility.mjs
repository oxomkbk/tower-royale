/** Real 60 Hz combat controller drills. A stationary sparring partner
 * isolates input-driven footwork from knockback, air travel and dashes. */
import assert from 'node:assert/strict';
import {Arena,dist,STEP} from '../src/wild/arena.js';
import {feet,link} from '../src/wild/maneuvers.js';
import {roll} from '../src/wild/angles.js';
import {weapon,beginCut} from '../src/wild/footwork.js';
import {lineClear,isWalkable} from '../src/sim/nav.js';

const heroes=['jianchen','lingxiao','yueying','zhuguang','zhenyue','leisun'];

function drill(hero,auto,seed){
  let shots=0,swings=0;
  const s=new Arena({hero,seed,free:true,emit:e=>{
    if(e.u!==actor)return;
    if(e.type==='shot')shots++;
    if(e.type==='swing')swings++;
  }});
  const m=s.me;
  Object.assign(m,{x:0,y:0,z:0,yaw:0});
  const w=s.spawn(hero,0,4.8);
  const actor=auto?m:w,foe=auto?w:m;
  Object.assign(actor,{artsCD:60,dashCD:60,energy:0});
  foe.hp=foe.maxHp=1e5;
  s.gain=()=>{};
  if(auto)s.bot.think=()=>({});
  let samples=0,travel=0,arc=0,swingArc=0,contact=0,idle=0,turns=0,before=0;
  for(let n=0;n<360;n++){
    s.step(auto?s.bot.assist(w):{});
    const b=s.bot.minds.get(actor.id);
    assert.ok(Math.hypot(b.key.dx,b.key.dz)<=1.001);
    if(actor.air||actor.stun||actor.hook||actor.dash||actor.diving)continue;
    const d=dist(actor,foe);
    const lateral=(actor.runX*(foe.z-actor.z)-actor.runZ*(foe.x-actor.x))/Math.max(.01,d);
    if(Math.hypot(actor.runX,actor.runZ)<1.15)idle++;
    if(Math.abs(lateral)>1.4){
      if(lateral*before<0)turns++;
      before=Math.sign(lateral);
    }
    samples++;travel+=d;arc+=Math.abs(lateral);
    if(actor.beat){contact++;swingArc+=Math.abs(lateral)}
  }
  const who=hero+(auto?' assisted':' rival');
  assert.ok(samples>180&&idle<samples*.24,who+' keeps moving');
  assert.ok(arc/samples>1.25,who+' crosses the attack line');
  assert.ok(turns>=2&&turns<=12,who+' changes shoulder without twitching');
  if(hero==='zhuguang'||hero==='leisun'){
    assert.ok(shots>=3&&travel/samples>5.3,who+' creates bow range');
  }else{
    assert.ok(swings>=3&&travel/samples<4.5,who+' closes into blade reach');
    assert.ok(swingArc/contact>.91,who+' transfers weight while striking');
  }
  return travel/samples;
}

for(const auto of [true,false]){
  const range={};
  for(const hero of heroes)range[hero]=(drill(hero,auto,1)+drill(hero,auto,2))/2;
  assert.ok(range.zhuguang>range.leisun+1,'longbow holds a longer range than thunder');
}

// Test the second X decision without borrowing the animation or the
// player's cooldown. It must respect stamina, range and incoming guard.
for(const hero of heroes){
  const s=new Arena({hero,seed:7,free:true}),u=s.me;
  const v=s.spawn('lingxiao',0,4);
  Object.assign(u,{x:0,y:0,z:0,yaw:0,linkTime:1.8,linkTarget:v,linkOrigin:{x:0,y:0,z:7},artsCD:4});
  const b=s.bot.automatic(),c={v,pressure:0};
  b.canClose=true;
  const check=t=>{
    const k={target:v};
    const active=link(s.bot,b,c,u,k,t,dist(v,u));
    assert.equal(!!k.arts,active);
    return active;
  };
  assert.ok(!check(.2),'wait for confirmation');
  u.stamina=11;
  assert.ok(!check(.5),'do not spend missing stamina');
  u.stamina=30;v.guardTime=.13;
  assert.ok(!check(.6),'do not charge a fresh parry');
  v.guardTime=0;v.z=22;
  assert.ok(!check(.7),'unreachable victim');
  v.z=4;
  assert.ok(check(.8),hero+' can chain X');
}
// Replay the real event chain too. The spell must be aimed at a reachable
// foe, connect, open the second input, travel and resolve exactly once.
for(const hero of heroes){
  const sequence=[];
  const s=new Arena({hero,seed:7,free:true,emit:e=>{
    if(e.u===s.me&&['arts','artImpact','flow','flowHit'].includes(e.type))sequence.push(e.type);
  }});
  Object.assign(s.me,{x:0,y:0,z:0,yaw:0,energy:0,hookCD:25});
  const range=hero==='yueying'?6.9:hero==='zhuguang'||hero==='leisun'?7.8:5;
  const target=s.spawn(hero,0,range);
  target.hp=target.maxHp=1e5;
  s.bot.think=()=>({});
  s.gain=()=>{};
  for(let i=0;i<180;i++)s.step(s.bot.assist(target));
  assert.deepEqual(sequence,['arts','artImpact','flow','flowHit'],hero+' X → X');
}
// Inject a visible target crossing the centre road. Measure movement
// through the physics solver, without a dash or an attack displacing us.
const dir=Math.SQRT1_2;
function crossing(hero,d,auto,side,vx){
  const s=new Arena({hero,free:true,seed:5}),u=s.me;
  const v=s.spawn('lingxiao',dir*d,-dir*d);
  Object.assign(u,{x:0,y:0,z:0,yaw:Math.PI*.75,aim:hero==='zhuguang'||hero==='leisun'});
  const b=s.bot.init(u,auto);
  b.canClose=true;
  const c={v,side,vx:vx*dir,vz:vx*dir,shot:0,bait:0,holdSide:0,backOff:0,
    pressure:0,turn:0,opening:1,approach:.2,separateX:0,separateZ:0,reserve:3};
  const k={target:v,dx:0,dz:0,locked:true};
  return {s,b,c,u,v,k};
}
let intercept=0,cases=0,net=0;
for(const hero of heroes)for(const auto of [true,false])for(const side of [-1,1])for(const vx of [-5,5]){
  const d=hero==='zhuguang'||hero==='leisun'?8:6.7;
  const {s,b,c,u,v,k}=crossing(hero,d,auto,side,vx);
  for(let i=0;i<23;i++){
    const t=i/60;
    v.x=(d+t*vx)*dir;v.z=(-d+t*vx)*dir;
    assert.ok(lineClear(u.x,u.z,v.x,v.z));
    feet(s.bot,b,c,u,k,t,dist(u,v),b.archer);
    s.move(u,k,1/60);
  }
  const lateral=(u.x+u.z)*dir*Math.sign(vx);
  cases++;net+=lateral;if(lateral>0)intercept++;
}
assert.equal(intercept,cases,'intercept either direction from both shoulders');
assert.ok(net/cases>.87,'cover a meaningful distance towards the crossing opponent');
for(const hero of ['zhuguang','leisun']){
  const range=hero==='zhuguang'?10.4:7.3;
  let pre=0,post=0,retreat=0,na=0,nb=0;
  for(const side of [-1,1]){
    const {s,b,c,u,v,k}=crossing(hero,range,true,side,0);
    for(let i=0;i<336;i++){
      const t=i/60,r=i%42;
      if(!r)c.shot=t+.7;
      const d=dist(u,v);
      feet(s.bot,b,c,u,k,t,d,true);
      const lateral=Math.abs((k.dx*(v.z-u.z)-k.dz*(v.x-u.x))/d);
      if(i>42&&r>35){pre+=lateral;na++}
      if(i>42&&r>3&&r<15){
        post+=lateral;nb++;
        retreat-=(k.dx*(v.x-u.x)+k.dz*(v.z-u.z))/d;
      }
      s.move(u,k,1/60);
    }
  }
  assert.ok(post/nb>pre/na+.13,hero+' changes firing lane after release');
  if(hero==='zhuguang')assert.ok(retreat/nb>.18,'create room after a longbow shot');
}

{
  const {s,b,c,u,v,k}=crossing('jianchen',4.6,true,1,0);
  c.bait=2;
  u.lastClash={at:0,target:v,result:'parry'};
  feet(s.bot,b,c,u,k,.3,dist(u,v),false);
  assert.ok(k.dx-k.dz<0,'give space to the rival who parried');
  u.riposteTime=.42;u.riposteTarget=v;
  for(let i=0;i<9;i++)feet(s.bot,b,c,u,k,.32+i/60,dist(u,v),false);
  assert.ok(k.dx-k.dz>.66,'close for the reply rather than continuing a feint');
}
// Circle the central plaza to exercise angled corners and curved banks.
// Count sharp reversals on consecutive frames and prolonged movement loss.
let sharp=0,frames=0;
for(const hero of heroes){
  const {s,b,c,u,v,k}=crossing(hero,5.8,true,1,0);
  const r=b.archer?2.7:6.3;
  const d=b.archer?(hero==='zhuguang'?10:7):2.72;
  for(let i=0;i<32;i++){
    const x=Math.sin(i*Math.PI/16),z=Math.cos(i*Math.PI/16);
    Object.assign(v,{x:x*r,z:z*r});
    Object.assign(u,{x:x*(r+d),z:z*(r+d),runX:0,runZ:0});
    if(!isWalkable(u.x,u.z)||!isWalkable(v.x,v.z)||!lineClear(u.x,u.z,v.x,v.z))continue;
    const turn={...c};
    let stalled=0;
    for(let tick=0;tick<300;tick++){
      const t=s.time=tick/60,px=u.x,pz=u.z,dx=k.dx,dz=k.dz;
      if(b.archer&&tick%42===0)turn.shot=t+.7;
      feet(s.bot,b,turn,u,k,t,dist(u,v),b.archer);
      s.move(u,k,1/60);
      if(tick&&dx*k.dx+dz*k.dz<-.52)sharp++;
      stalled=Math.hypot(u.x-px,u.z-pz)<.02?stalled+1:0;
      assert.ok(stalled<15,hero+' stuck near the plaza wall at angle '+i);
      frames++;
    }
  }
}
assert.ok(frames>30000&&sharp/frames<.0006,'slide before reversing against a wall');
// Play each normal dodge through the real motion curve and measure
// actual target bearing on landing, including lateral travel by the foe.
let rolls=0,turn=0;
for(const hero of heroes){
  const {s,c,u,v}=crossing(hero,4,true,1,0);
  const start={...u,x:0,z:0,yaw:0,aim:false},foe={...v};
  for(const side of [-1,1])for(const vx of [-5,0,5])for(const d of [1.55,2.25,3.1,4.7,5.6]){
    Object.assign(u,start);
    Object.assign(v,foe,{x:0,z:d,runX:vx,vx});
    const k={target:v,yaw:0,locked:true};
    assert.ok(roll(s,{...c,owner:u,others:[],vx,vz:0,side},u,k,'defend'));
    for(let i=0;i<13;i++){
      s.act(u,k,STEP);
      s.move(v,{dx:vx/6.1,dz:0},STEP);
    }
    const angle=Math.abs(Math.atan2(v.x-u.x,v.z-u.z))*180/Math.PI;
    assert.ok(angle<80&&dist(u,v)<=5.88,hero+' keeps the counter in view and reach');
    rolls++;turn+=angle;
  }
}

// At low life, give a blade space but close on a bow. The opposite
// shoulder is legal when a later arrow or a pulse covers our landing.
for(const side of [-1,1]){
  const {s,c,u,v,k}=crossing('jianchen',5,true,side,0);
  Object.assign(u,{yaw:0,hp:50});
  Object.assign(v,{x:0,z:5});
  Object.assign(c,{owner:u,others:[]});
  const landing=()=>Math.hypot(k.dx*4.1,v.z-k.dz*4.1);
  assert.ok(roll(s,c,u,k,'kite')&&landing()>6,'escape spear range');
  Object.assign(v,{hero:'zhuguang',aim:true});
  assert.ok(roll(s,c,u,k,'kite')&&landing()<4,'close across the firing line');
  v.z=3.4;
  assert.ok(roll(s,c,u,k,'defend'));
  const x=k.dx*4.1,z=k.dz*4.1;
  s.arrows.push({u:v,x,y:1.1,z:z-17,dx:0,dy:0,dz:1,range:24});
  assert.ok(roll(s,c,u,k,'defend')&&k.dx*x<0,'avoid the second shooter');
  s.arrows.length=0;c.side=side;
  s.volleys.push({u:v,start:v,to:{x,y:0,z},hero:'zhuguang',at:.37,radius:4.9});
  assert.ok(roll(s,c,u,k,'defend')&&k.dx*x<0,'avoid landing in the next pulse');
}

// A scheduled withdrawal is a recovery, not an instruction to leave
// mid-swing. Use all four beats and start 15 cm inside actual blade reach.
let caught=0;
for(const hero of heroes)for(const auto of [true,false]){
  const {s,b,c,u,v}=crossing(hero,4,auto,1,0);
  const start={...u,x:0,z:0,yaw:0,aim:false},foe={...v};
  for(const side of [-1,1])for(let combo=1;combo<=4;combo++){
    Object.assign(u,start,{chain:combo===1?0:1,combo:combo-1});
    Object.assign(v,foe,{x:0,z:weapon(hero).reach[combo-1]-.15,vz:5,runZ:5});
    const plan={...c,side,backOff:1,vx:0,vz:5};
    const k={target:v,dx:0,dz:0,yaw:0,locked:true};
    beginCut(s,u,k,0);
    for(let i=0;i<30&&u.windup;i++){
      const t=s.time=i*STEP;
      feet(s.bot,b,plan,u,k,t,dist(u,v),false);
      s.act(u,k,STEP);
      s.move(v,{dx:0,dz:5/6.1},STEP);
    }
    assert.ok(v.hp<v.maxHp,hero+' lands beat '+combo+' before pulling out');
    caught++;
  }
}

// Three moving blades with staggered impact times. Never bulldoze
// through a flank and drag the rival alongside the entire dodge.
for(const hero of heroes)for(const a of [-1,.5,0])for(const spread of [1.8,2.3,2.8]){
  const {s,u,v}=crossing(hero,2.7,true,1,0);
  s.free=false;
  Object.assign(u,{yaw:a,aim:false,attackCD:1,energy:0});
  const x=Math.sin(a),z=Math.cos(a);
  Object.assign(v,{x:x*2.7,z:z*2.7,runX:2*x,runZ:2*z,windup:.27,prep:.27,combo:4,slashYaw:a+Math.PI});
  const left=s.spawn('yueying',-z*spread-x,x*spread-z);
  const right=s.spawn('lingxiao',z*spread-.8*x,-x*spread-.8*z);
  Object.assign(left,{windup:.32,prep:.32,combo:4,slashYaw:a+Math.PI/2});
  Object.assign(right,{windup:.29,prep:.29,combo:3,slashYaw:a-Math.PI/2});
  s.bot.think=w=>{
    const yaw=Math.atan2(u.x-w.x,u.z-w.z);
    return {dx:Math.sin(yaw)*.31,dz:Math.cos(yaw)*.31};
  };
  for(let i=0;i<34;i++)s.step(s.bot.assist(v));
  for(const w of [left,right,v]){
    assert.ok(dist(u,w)>1.85,hero+' clears flank body');
    assert.ok((w.x-u.x)*Math.sin(u.yaw)+(w.z-u.z)*Math.cos(u.yaw)>0,'keep group in front');
  }
}
console.log('Mobility OK • six heroes, both pilots, '+rolls+' slips at '+(turn/rolls).toFixed(1)+'° mean, '+caught+' pursuit cuts, '+sharp+' sharp reversals / '+frames+' frames');
