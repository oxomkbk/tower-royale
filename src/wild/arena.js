/** Fixed-step, single-player survival. No shared MOBA units or command log. */
import { TOWERS, CAMPS } from '../sim/map.js';
import { prepare, supply, explore, summon, takeDelivery, damageBoss } from './trials.js';
import { castArt, finishArts, plunge, crash } from './arts.js';
import {chargeEdge} from './chime.js';
import {canReply,canPursue,offerOpening,clash,replyTime,rewardReply} from './exchange.js';
import {starts as spawns,deploy,fieldSupplies} from './deployment.js';
import { unleash, resolveVolleys } from './ultimates.js';
import { resetNav, resolveWalls, solids, clampWalkable } from '../sim/nav.js';
import { Hunters } from './bots.js';
import { prepareHunt, wilderness, hurtBeast, cycleRoute, resetAir } from './hunt.js';

import {beginCut,cutStep,dodgeSpeed,startEvade,fallingStar,pursue,weapon} from './footwork.js';
import {advanceStep,clearLink,followArt} from './links.js';
export const STEP = 1 / 60;
export const dist = (a,b) => Math.hypot(b.x-a.x,b.z-a.z);
export const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
const face = (u,v) => Math.atan2(v.x-u.x,v.z-u.z);
const ahead = (u,v,yaw=u.yaw) => Math.cos(face(u,v)-yaw);
const ramp = (v,k) => Math.max(0,v-k);
const kinds = ['armor','edge','heal','charge'];
export const supplies = {armor:'灵甲',edge:'砺锋石',heal:'金疮药',charge:'聚气丹'};
export const styles = {
  jianchen: ['剑尘','飞剑','剑气积攒加快 40%'],
  yueying: ['月影','双刃','闪避冷却缩短 40%'],
  lingxiao: ['凌霄','龙枪','初始生命增加 50'],
  zhuguang: ['逐光','长弓','箭伤提高 25%'],
  zhenyue: ['镇岳','重锤','振刀成功回复 25 护盾'],
  leisun: ['雷隼','刃弩','射击间隔缩短 25%'],
};
const roster = ['yueying','lingxiao','zhenyue','zhuguang','jianchen','leisun','yueying','lingxiao','zhuguang','jianchen','zhenyue'];
const timers = ['stun','attackCD','dashCD','hookCD','healCD','dash','immune','chain','parryCD','guardBreak','regenCD','combat','artsCD','windCD','focusTime'];
const radii = [99,60,37,20,9,3,0];
const ends = [0,57,103,145,181,207,225];
const playerHealth = {novice:660, normal:580, hard:510};
const rivalHealth=330;
const bonusHp=hero=>hero==='lingxiao'?50:0;
export function playerMaxHp(hero,difficulty='normal'){
  return (playerHealth[difficulty]||playerHealth.normal)+bonusHp(hero);
}

export class Arena {
  constructor({hero='jianchen', free=false, difficulty='normal', seed=Date.now(), floor=()=>0, perches=[], emit=()=>{}}={}){
    resetNav();
    this.free=free;
    this.difficulty=difficulty;
    this.floor=floor;this.peaks=perches;this.send=emit;
    this.time=0;this.tick=0;
    this.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
    this.zone={x:0,z:0,r:free?200:99,next:60,wait:27,phase:1};
    this.centers=[[0,0],[6,-6],[-4,4],[1,-1],[0,0],[0,0],[0,0]];
    if(this.random()>.5)this.centers=this.centers.map(([x,z])=>[-x,-z]);
    this.units=[];this.loot=[];this.arrows=[];this.pending=[];this.volleys=[];this.bot=new Hunters(this);
    prepare(this);
    this.me=this.spawn(hero,...spawns[0]);
    // Player survivability is independent of the rival roster and the 5v5 rules.
    this.me.hp=this.me.maxHp=playerMaxHp(hero,difficulty);
    this.pressure=[];
    prepareHunt(this);
    this.me.yaw=Math.PI*.75;
    this.me.energy=free?100:55;
    if(!free)deploy(this,roster);
    this.entrants=this.units.length;
    this.drop(-16.7,18.75,'armor');
    this.drop(-5.6,10.9,'charge');
    this.drop(-25,24,'edge');
    CAMPS.forEach((c,i)=>this.drop(c.x+1.85,c.z-1.7,kinds[i%4]));
    TOWERS.forEach((t,i)=>this.drop(t.x+Math.sign(-t.x)*3.6,t.z+Math.sign(-t.z)*2.6,kinds[(i+1)%4]));
    perches.forEach((p,i)=>this.drop(p.x+(free&&i===0?1.85:0),p.z,i%2?'charge':'edge',p.y));
    if(!free)fieldSupplies(this);
    this.initialLoot=this.loot.length;
  }

  spawn(hero,x,z,revive=null){
    const p=clampWalkable(x,z),maxHp=rivalHealth+bonusHp(hero);
    const u={id:this.units.length,hero,skin:0,...p,y:this.floor(p.x,p.z),yaw:Math.atan2(-x,-z),pitch:0,
      maxHp,hp:maxHp,armor:0,edge:0,energy:20,flasks:2,kills:0,damage:0,looted:0,
      dead:false,deadTime:0,guard:false,guardTime:0,stamina:100,speed:0,vy:0,air:false,glide:false,
      hook:null,combo:0,windup:0,sprinting:false,aim:false,knockX:0,knockZ:0,
      runX:0,runZ:0,locked:false,stepIn:0,beat:0,extraJump:false,
      cutTarget:null,followTarget:null,counter:false,evadedId:null,followTime:0,vault:0,
      riposteTime:0,riposteTarget:null,replyCut:null,lastClash:null,
      openTime:0,opened:-1,openTarget:null,pursuitCut:null,
      flow:null,linkOrigin:null,linkTarget:null,linkTime:0,linkChain:0,bridge:null,lastSide:0,artHeld:false,
      resonantUntil:0,linkTuned:false,
      brace:0,braceCD:0,recovering:false,casting:0,notes:0,noteEnd:0,noteTick:-1,ringReady:0};
    for(const k of timers)u[k]=0;
    if(revive){
      const {id,maxHp,armor,flasks,damage,looted,kills,edge}=revive;
      Object.assign(revive,u,{id,maxHp,hp:maxHp,armor,flasks,damage,looted,kills,edge,
        immune:2,diving:false,vx:0,vz:0,shadowStep:false,energy:100});
      return revive;
    }
    this.units.push(u);return u;
  }
  returnToCamp(){
    if(!this.over?.field||!this.free)return false;
    this.over=null;this.arrows.length=0;this.pending.length=0;this.volleys.length=0;this.pressure.length=0;
    this.spawn(this.me.hero,...spawns[0],this.me);
    for(const b of this.beasts)if(!b.dead){
      b.mode='return';b.windup=b.stun=b.combat=0;b.cast=null;
    }
    return true;
  }
  spar(yaw=this.me.yaw){
    const m=this.me;
    if(!this.free||this.alive>1||m.dead||this.boss&&!this.boss.dead)return false;
    const spots=spawns.map(([x,z])=>({x,z})).filter(p=>dist(p,m)>5);
    for(let i=0;i<14;i++){
      const a=yaw+i*2.4,p=clampWalkable(m.x+9*Math.sin(a),m.z+9*Math.cos(a));
      if(dist(m,p)>4&&this.clear(m,{...p,y:this.floor(p.x,p.z)})){spots.unshift(p);break}
    }
    this.spawn(roster[m.kills%roster.length],spots[0].x,spots[0].z);return true;
  }
  drop(x,z,kind,y){
    const p=y==null?clampWalkable(x,z):{x,z};
    this.loot.push({id:this.loot.length,...p,y:y??this.floor(p.x,p.z),kind,taken:false});
  }
  emit(type,u,extras={}){
    if(type==='hit'&&extras.combo&&u.counter)extras.counter=true;
    this.send({type,u,x:u.x,y:u.y,z:u.z,...extras});
    if(type==='parry'||type==='perfect')chargeEdge(this,u,extras.target,true);
    if(type==='hit'&&extras.combo)chargeEdge(this,u,extras.target);
  }
  get alive(){let n=0;for(const u of this.units)if(!u.dead)n++;return n}
  get targets(){
    if(!this.free)return this.units;
    if(this.boss&&!this.boss.dead)return [...this.units,this.boss];
    return this.alive>1?this.units:[...this.units,...this.beasts];
  }
  wind(u){return this.updrafts.find(p=>dist(p,u)<p.r&&Math.abs(u.y-p.y)<1.65)}
  nearest(u){
    let near=null,r=2.55;
    for(const c of this.loot){
      if(c.taken||Math.abs(u.y-c.y)>1.7)continue;
      const d=dist(c,u);
      if(d<r){r=d;near=c}
    }
    return near;
  }
  pickup(u){
    if(!this.free&&takeDelivery(this,u))return;
    if(this.free&&u===this.me&&summon(this))return;
    const l=this.nearest(u);
    if(!l)return;
    l.taken=true;u.looted++;
    let msg=supplies[l.kind];
    if(l.kind==='armor'&&u.armor<100){u.armor=Math.min(100,u.armor+60);msg+=' · 护盾 '+u.armor}
    else if(l.kind==='edge'&&u.edge<3){u.edge++;msg+=' · 伤害 +'+(u.edge*12)+'%'}
    else if(l.kind==='charge'&&u.energy<100){u.energy=Math.min(100,u.energy+55);msg+=' · 剑气 '+Math.floor(u.energy)}
    else {u.flasks++;msg='金疮药 +1'}
    this.emit('loot',u,{...l,msg});
  }

  // Shared cover test for camera, projectiles and AI sight lines.
  solid(x,y,z,pad=0,checkDecks=true){
    if(y<this.floor(x,z)+pad)return true;
    for(const o of solids){
      if((o.x-x)**2+(o.z-z)**2<(o.r+pad)**2&&y<(o.tower?7.3:4.8)+pad)return true;
    }
    if(checkDecks)for(const p of this.peaks){
      if(y<p.y+pad&&y>p.y-1.05-pad&&(p.x-x)**2+(p.z-z)**2<(p.r+pad)**2)return true;
    }
    return false;
  }
  clear(a,b){
    const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)/.5);
    for(let i=1;i<n;i++){
      const s=i/n;
      if(this.solid(a.x+(b.x-a.x)*s,a.y+1.15+(b.y-a.y)*s,a.z+(b.z-a.z)*s))return false;
    }
    return true;
  }
  hookPoint(u,yaw){
    let pick=null,best=.75;
    for(const p of this.peaks){
      const d=dist(p,u),s=ahead(u,p,yaw)-.006*d;
      if(d>p.r*.7&&d<23&&s>best){pick=p;best=s}
    }
    if(pick)return {x:pick.x,z:pick.z,y:pick.y,peak:true};
    for(let d=12;d>=3;d-=1.4){
      const x=u.x+Math.sin(yaw)*d,z=u.z+Math.cos(yaw)*d,p=clampWalkable(x,z);
      if(Math.hypot(x-p.x,z-p.z)<1.7&&dist(p,u)>2.3)return {...p,y:this.floor(p.x,p.z)};
    }
    return null;
  }
  pull(u,yaw,target){
    let p;
    if(target&&!target.dead&&this.clear(u,target)){
      const d=dist(u,target);
      if(d>2.5&&d<=22){
        const v=clampWalkable(target.x+(u.x-target.x)*1.75/d,target.z+(u.z-target.z)*1.75/d);
        const deck=this.peaks.find(o=>dist(v,o)<o.r&&Math.abs(o.y-target.y)<.6);
        p={...v,y:deck?.y??this.floor(v.x,v.z),chase:true};
      }
    }
    p??=this.hookPoint(u,yaw);if(!p)return;
    const length=dist(p,u);
    u.hook={...p,ax:u.x,ay:u.y,az:u.z,elapsed:0,total:p.chase?.17+length*.02:.28+length*.027};
    u.hookCD=this.free?(this.seals[1].lit?.8:1.6):5;u.vy=0;u.glide=false;u.air=true;
    this.emit('hook',u,{to:p});
  }
  move(u,a,dt){
    if(u.flow&&advanceStep(this,u,dt))return;
    let dx=a.dx||0,dz=a.dz||0;
    const len=Math.hypot(dx,dz),w=this.winds;
    u.sprinting=!!(len&&a.sprint&&!u.aim&&!u.guard&&u.stamina>1&&!u.stun&&!u.glide&&!u.dash&&!u.diving&&!u.hook&&!u.beat);
    if(u.sprinting)this.spend(u,11*dt);
    if(u.hook){
      const h=u.hook,t=Math.min(1,(h.elapsed+=dt)/h.total),s=t*t*(3-2*t);
      u.x=h.ax+(h.x-h.ax)*s;u.z=h.az+(h.z-h.az)*s;
      u.y=h.ay+(h.y-h.ay)*s+Math.sin(Math.PI*t)*(h.chase?.82:h.peak?3.9:5.3);
      u.speed=u.runX=u.runZ=u.stepIn=0;
      if(t===1){u.hook=null;u.air=false;this.emit('land',u)}
      return;
    }
    const sailing=u===this.me&&w.active&&a.glide&&!u.diving;
    if(sailing){
      const p=w.gates[w.index],d=Math.max(.02,dist(p,u));
      dx=(p.x-u.x)/d;dz=(p.z-u.z)/d;
      u.yaw=Math.atan2(dx,dz);
    }
    const speed=u.dash?dodgeSpeed(u,dt):u.vault||u.stun?0:u.diving?3:u.guard?2.45:u.aim?3.55:sailing?10.4:u.glide?8.7:u.sprinting?9.8:6.1;
    // Accelerate into a stride in about 0.1 s. Side steps can steer a cut
    // while its measured forward impulse stops short of the target.
    const blend=1-Math.exp(-(u.stun?50:sailing?23:!len?32:u.air?12:21)*dt);
    const pace=weapon(u.hero).pace;
    const drive=u.casting?pace*.73:u.beat>0&&!u.aim?pace*(u.windup&&u.combo>=3?.78:1):1;
    if(u.beat&&a.locked&&a.target&&!a.target.dead&&dist(u,a.target)<(a.target.boss?3.24:u.hero==='lingxiao'?2.68:2.12)){
      const toward=face(u,a.target),x=Math.sin(toward),z=Math.cos(toward);
      const forward=Math.max(0,dx*x+dz*z);
      dx-=forward*x;dz-=forward*z;
    }
    u.runX+=(dx*speed*drive-u.runX)*blend;u.runZ+=(dz*speed*drive-u.runZ)*blend;
    if(u.dash){u.runX=u.runZ=u.stepIn=0}
    u.speed=u.dash?speed:Math.hypot(u.runX,u.runZ);
    const thrust=cutStep(this,u,dt);
    if(u.vault)pursue(u,dt);
    u.x+=((u.dash?u.dashX*speed:u.runX+Math.sin(u.yaw)*thrust)+u.knockX)*dt;
    u.z+=((u.dash?u.dashZ*speed:u.runZ+Math.cos(u.yaw)*thrust)+u.knockZ)*dt;
    u.knockX*=.81;u.knockZ*=.81;
    u.x=clamp(u.x,-67.7,67.7);u.z=clamp(u.z,-67.7,67.7);
    // High decks are one-way floors. Walk off any edge to drop into a glide.
    if(u.y<2.65||this.floor(u.x,u.z)>u.y-.35)resolveWalls(u,.46);
    let floor=this.floor(u.x,u.z);
    for(const p of this.peaks)if(u.y>=p.y-.06&&dist(u,p)<p.r)floor=Math.max(floor,p.y);
    if(a.jump&&!u.stun&&!u.air&&!u.dash){
      const wind=!u.windCD&&this.wind(u);
      u.vy=wind?22.6:9.6;u.air=true;this.emit('jump',u);
      if(wind&&u===this.me&&this.guide===2&&dist(u,w.launch)<2){
        resetAir(this);w.active=true;this.emit('startWind',u);
      }
      if(wind){u.stamina=100;u.windCD=2;this.emit('lift',u)}
    }else if(a.jump&&u.air&&!u.stun&&!u.dash&&!u.diving&&!u.extraJump&&u===this.me&&this.boons.has('bird')){
      u.vy=10.8;u.extraJump=true;this.emit('lift',u);
    }
    u.glide=!!(a.glide&&u.vy<-.5&&u.stamina>0&&u.y>floor+.2&&!u.stun&&!u.diving);
    if(u.glide&&!w.complete)this.spend(u,7*dt);
    u.vy=Math.max(u.glide?-2.15:-27,u.vy-dt*26);
    u.y+=u.vy*dt;
    if(u.y<=floor+.02){
      if(u.air&&!u.diving&&u.vy<-6)this.emit('land',u);
      u.y=floor;u.vy=0;u.air=u.glide=u.extraJump=false;
      if(u.diving)crash(this,u);
    }else if(u.y>floor+.15)u.air=true;
  }
  spend(u,n){u.stamina=ramp(u.stamina,n);u.regenCD=.52}
  gain(u,n){u.energy=Math.min(100,u.energy+n*(u.hero==='jianchen'?1.4:1))}
  strike(u){
    const heavy=u.combo>=3;
    const kit=weapon(u.hero),reach=kit.reach[u.combo-1],damage=kit.damage[u.combo-1];
    const cone=u.hero==='lingxiao'?.44:u.hero==='zhenyue'?.15:.27;
    let hit=null,contact=false;
    for(const v of this.targets){
      if(v===u||v.dead||Math.abs(u.y-v.y)>2.2||dist(u,v)>(v.boss?4.85:reach)||ahead(u,v,u.slashYaw)<(heavy?-.13:cone)||!this.clear(u,v))continue;
      const hp=v.hp+v.armor;
      contact=true;
      this.hurt(u,v,damage,heavy,false,u.combo);
      if(v.hp+v.armor<hp&&!v.guard)hit=v;
      if(u.stun)break;
    }
    if(!contact){
      offerOpening(this,u,u.cutTarget);
      clash(this,u,u.cutTarget,'miss',u.combo);
      this.emit('cutAir',u,{combo:u.combo,yaw:u.slashYaw});
    }
    u.replyCut=u.pursuitCut=null;
    u.cutTarget=null;u.stepIn=0;
    if(u.combo===4&&!u.stun&&!u.air){
      u.air=true;u.vy=5.4;
      if(hit){
        u.followTime=.396;u.followTarget=hit;
        if(u===this.me&&this.boons.has('wolf'))u.artsCD=ramp(u.artsCD,2);
        this.emit('finisher',u,{target:hit});
      }
    }
  }
  shoot(u,yaw=u.yaw,pitch=u.pitch,fan=null){
    const cp=Math.cos(pitch),dx=Math.sin(yaw)*cp,dz=Math.cos(yaw)*cp,dy=Math.sin(pitch);
    const x=u.x,y=u.y+1.24,z=u.z;
    let range=0;
    while(range<47&&!this.solid(x+dx*range,y+dy*range,z+dz*range))range+=.38;
    const to={x:x+range*dx,y:y+range*dy,z:z+range*dz};
    this.arrows.push({u,x,y,z,dx,dy,dz,range,fan});
    if(!fan||yaw===u.yaw)this.emit('shot',u,{x,y,z,to,duration:range/52});
  }
  fly(dt){
    for(let i=this.arrows.length-1;i>=0;i--){
      const a=this.arrows[i],step=Math.min(a.range,dt*52);
      let hit=null,t=step;
      for(const v of this.targets){
        if(v.dead||a.u===v)continue;
        const x=v.x-a.x,y=v.y+(v.boss?1.85:v.hitHeight??1.06)-a.y,z=v.z-a.z;
        const q=clamp(x*a.dx+y*a.dy+z*a.dz,0,step);
        if(q<=t&&(x-q*a.dx)**2+(z-q*a.dz)**2<(v.boss?1.75:v.size??.62)**2&&Math.abs(y-q*a.dy)<(v.boss?1.68:1.02)){hit=v;t=q}
      }
      a.x+=t*a.dx;a.y+=t*a.dy;a.z+=t*a.dz;a.range-=t;
      if(hit&&!a.fan?.has(hit)){
        a.fan?.add(hit);
        const head=a.y>hit.y+(hit.boss?2.76:1.63);
        const before=hit.hp+(hit.armor||0);
        this.hurt(a.u,hit,(a.fan?36:a.u.hero==='zhuguang'?30:a.u.hero==='leisun'?21:24)*(head?1.6:1),head,true,0,a.u,1,a.fan?null:'shot');
        if(!a.fan&&hit.hp+(hit.armor||0)<before)chargeEdge(this,a.u,hit);
      }
      if(hit||a.range<.001)this.arrows.splice(i,1);
    }
  }
  // A short burst of consecutive hits gives the player a chance to get out.
  // Evades and parries never enter this window, and the storm bypasses it.
  braceDamage(amount){
    const m=this.me,hits=this.pressure;
    if(!m.braceCD){
      while(hits.length&&this.time-hits[0].time>1)hits.shift();
      let burst=amount;
      for(const hit of hits)burst+=hit.amount;
      // More HP must not delay the escape window when several rivals
      // attack together. One isolated hit never grants burst protection.
      if(hits.length&&burst>=Math.min(100,m.maxHp*.25)){
        m.brace=1.25;m.braceCD=9;
        if(!m.guardBreak)m.stun=0;
        hits.length=0;
        this.emit('brace',m);
      }else hits.push({time:this.time,amount});
    }
    return m.brace?Math.round(amount*.55):amount;
  }
  recoverPlayer(dt){
    const m=this.me,cap=this.free?m.maxHp:Math.round(m.maxHp*.7);
    m.recovering=!m.dead&&!m.combat&&m.hp<cap&&(!this.boss||this.boss.dead);
    if(m.recovering)m.hp=Math.min(cap,m.hp+m.maxHp*(this.free?.09:.04)*dt);
  }
  hurt(u,v,amount,heavy=false,arrow=false,combo=0,origin=u,charge=1,source=null){
    if(v.dead)return;
    const weaponHit=combo||source==='shot';
    if(u&&v.immune>0){
      if(weaponHit)clash(this,u,v,'dodge',combo);
      if(v.dash>.04&&!v.shadowStep&&!v.evaded){
        v.evaded=true;v.evadedId=u.id;v.focusTime=2.4;v.artsCD=ramp(v.artsCD,2.5);this.gain(v,22);
        this.emit('perfect',v,{target:u});
      }
      return;
    }
    if(u?.focusTime>0){amount*=1.55;u.focusTime=0;heavy=true}
    const blocked=u&&v.guard&&ahead(v,origin)>.12&&v.stamina>0;
    const riposte=!!combo&&!blocked&&u.replyCut===v;
    const pursuit=!!combo&&!blocked&&u.pursuitCut===v;
    if(pursuit){
      this.gain(u,10);
      u.artsCD=ramp(u.artsCD,.65);
    }
    const weave=!blocked&&source?.weave===v;
    if(weave){source.weave=null;source.connected=v}
    if(riposte){
      heavy=true;amount+=10;
      rewardReply(this,u,v);
    }
    if(weaponHit&&!blocked)clash(this,u,v,'hit',combo);
    const volley=!!source?.volley,projectile=source==='shot';
    if(v.boss)return damageBoss(this,u,v,amount,heavy,arrow,combo,charge,{riposte,weave,volley,projectile});
    if(v.beast)return hurtBeast(this,u,v,amount,heavy,arrow,combo,charge,{riposte,weave,volley,projectile});
    if(blocked){
      if(v.guardTime<=.29&&v.parryCD<=0){
        v.parryCD=1.35;this.gain(v,28);
        if(v.hero==='zhenyue')v.armor=Math.min(100,v.armor+25);
        if(!arrow){u.stun=.78;u.windup=0;u.guard=false;u.knockX=Math.sin(v.yaw)*10;u.knockZ=Math.cos(v.yaw)*10}
        if(weaponHit)clash(this,u,v,'parry',combo);
        if(!arrow&&!u.dead){v.riposteTime=replyTime;v.riposteTarget=u}
        this.emit('parry',v,{target:u,arrow});return;
      }
      if(weaponHit)clash(this,u,v,'guard',combo);
      this.spend(v,heavy?33:17);amount*=.21;
      if(!v.stamina){v.guardBreak=1.35;v.stun=.42}
      if(combo>=3)offerOpening(this,u,v);
      this.emit('guard',v,{target:u,heavy,combo,arrow});
    }
    if(u){
      amount=Math.round(amount*(1+u.edge*.12));
      if(v===this.me)amount=this.braceDamage(amount);
      u.damage+=Math.min(amount,v.hp+v.armor);this.gain(u,amount*.45*charge);
      const absorb=Math.min(amount,v.armor);v.armor-=absorb;v.hp-=amount-absorb;
      this.gain(v,amount*.25);
      v.combat=!this.free&&v===this.me?5:4;
      u.combat=!this.free&&u===this.me?5:4;
      if(!arrow&&!v.guard&&!v.brace){
        const a=face(u,v),power=riposte?(u.hero==='zhenyue'?18:8):combo===3?6:combo&&u.counter?8:heavy?15:combo===2?4:3;
        v.knockX=Math.sin(a)*power;v.knockZ=Math.cos(a)*power;
        if(heavy){v.stun=Math.max(v.stun,combo===4?.5:.32);v.windup=v.stepIn=v.followTime=0;v.cutTarget=v.replyCut=v.pursuitCut=null}
        if(combo===4&&!v.hook){v.air=true;v.vy=7.4}
      }
      this.emit('hit',u,{target:v,x:v.x,y:v.y+1.16,z:v.z,damage:amount,heavy,arrow,combo,riposte,weave,pursuit,
        blocked:!!blocked,armored:absorb>0,broke:absorb>0&&!v.armor,projectile,volley});
    }else{
      v.hp-=amount;
      if(v===this.me)v.combat=5;
    }
    if(v.hp<=0){
      v.hp=0;v.dead=true;v.guard=false;v.hook=null;v.glide=false;
      v.flow=null;clearLink(v);
      if(u&&!u.boss&&!u.beast){
        u.kills++;
        if(!u.dead)u.hp=Math.min(u.hp+Math.round(u.maxHp*(u===this.me?.18:.15)),u.maxHp);
      }
      if(!this.free)this.drop(v.x,v.z,kinds[v.id%4],v.y);
      this.emit('death',v,{killer:u});
      if(v===this.me){
        this.rank=this.alive+1;
        if(u?.beast)this.over={win:false,field:u.name,rank:1};
      }
    }
  }
  act(u,a,dt){
    if(u.dead){u.deadTime+=dt;return}
    const tapped=a.arts&&!u.artHeld;
    u.artHeld=!!a.arts;
    if(u.notes&&this.time>=u.noteEnd)u.notes=0;
    if(u.openTime){
      u.openTime=u.openTarget.dead||u.stun?0:ramp(u.openTime,dt);
      if(!u.openTime)u.openTarget=null;
    }
    if(u.riposteTime){
      u.riposteTime=u.riposteTarget.dead?0:ramp(u.riposteTime,dt);
      if(!u.riposteTime)u.riposteTarget=null;
    }
    if(u.linkTime>0&&(u.linkTime=ramp(u.linkTime,dt))===0)clearLink(u);
    for(const k of timers)u[k]=ramp(u[k],dt);
    if(u.bridge&&(!u.chain||u.stun||u.bridge.dead)){u.chain=0;u.bridge=null}
    if(!u.regenCD&&!u.guard)u.stamina=Math.min(100,u.stamina+26*dt);
    if(u===this.me){u.brace=ramp(u.brace,dt);u.braceCD=ramp(u.braceCD,dt)}
    if(!u.combat&&this.free&&(!this.boss||this.boss.dead)){
      if(u!==this.me)u.hp=Math.min(u.maxHp,u.hp+18*dt);
      this.gain(u,10*dt);
    }
    const yaw=a.yaw??u.yaw;
    u.beat=ramp(u.beat,dt);
    u.casting=ramp(u.casting,dt);
    u.locked=!!a.locked||u.beat>0;
    if(u.followTime)u.followTime=u.air?ramp(u.followTime,dt):0;
    if(!u.followTime)u.followTarget=null;
    if(!u.hook&&!u.dash&&!u.diving&&!u.stun&&!u.flow){
      // An intentional evade can abandon a windup before damage is dealt.
      if(a.dash&&u.stamina>=22&&!u.dashCD){
        startEvade(this,u,a,yaw);
      }else if(u.followTime&&a.jump&&u.stamina>=16&&!a.hook&&!a.arts&&!a.ult){
        fallingStar(this,u);
      }
    }
    if(u.windup>0&&(u.windup-=dt)<=0){u.windup=0;this.strike(u)}
    const ready=!u.stun&&!u.hook&&!u.windup&&!u.dash&&!u.diving&&!u.casting&&!u.flow;
    const reply=ready&&a.attack&&!a.aim&&canReply(this,u,yaw);
    const pursue=ready&&a.attack&&!a.aim&&u.attackCD<=.13&&canPursue(this,u,a.target||u.openTarget,yaw);
    u.guard=!!(ready&&!reply&&!pursue&&a.guard&&!u.guardBreak&&u.stamina>1);
    u.guardTime=u.guard?u.guardTime+dt:0;
    u.aim=!!(ready&&a.aim&&!u.guard);
    if(ready){
      const travel=a.dx||a.dz?Math.atan2(a.dx||0,a.dz||0):yaw;
      const look=u.guard||u.aim||a.attack||a.ult||a.arts||a.locked?yaw:u.beat?u.slashYaw:(a.dx||a.dz?travel:u.yaw);
      u.yaw=look;u.pitch=a.pitch||0;
      if(a.use)this.pickup(u);
      if(a.heal&&u.hp<u.maxHp&&u.flasks>0&&!u.healCD){
        const restore=Math.round(u.maxHp*(u===this.me?.45:.36));
        u.hp=Math.min(u.maxHp,u.hp+restore);u.flasks--;u.healCD=u===this.me?3:4;this.emit('heal',u)
      }
      if(tapped&&u.linkTime>0){
        followArt(this,u,a);
      }else if(a.arts&&!u.artsCD){
        u.followTime=0;
        castArt(this,u,a);
      }else if(a.hook&&!u.hookCD){
        this.pull(u,yaw,a.target);if(u.hook)u.followTime=0;
      }else if(a.ult&&u.energy>=100){
        unleash(this,u,a);
      }else if(a.attack&&!u.guard&&(!u.attackCD||reply||pursue)){
        if(u.air&&!u.aim&&u.y-this.floor(u.x,u.z)>2.6)plunge(this,u);
        else if(u.aim){this.shoot(u);u.attackCD=u.hero==='leisun'?.4125:.55;}
        else beginCut(this,u,a,yaw,reply,pursue);
      }
    }
    this.move(u,a,dt);
  }
  ring(){
    const t=this.time,z=this.zone;
    let k=1;
    while(k<ends.length-1&&t>ends[k])k++;
    const start=ends[k-1]+(k===1?27:Math.min(14,(ends[k]-ends[k-1])*.35));
    const s=clamp((t-start)/(ends[k]-start),0,1);
    z.phase=k;z.wait=Math.max(0,start-t);z.left=Math.max(0,ends[k]-t);z.next=radii[k];
    z.r=radii[k-1]+(z.next-radii[k-1])*s;
    [z.nx,z.nz]=this.centers[k];
    z.x=this.centers[k-1][0]*(1-s)+z.nx*s;z.z=this.centers[k-1][1]*(1-s)+z.nz*s;
  }
  step(input={}){
    if(this.over)return;
    this.time=++this.tick*STEP;
    if(input.guide)cycleRoute(this);
    if(!this.free){this.ring();supply(this)}
    for(const u of this.units){
      const a=u===this.me?input:(u.dead?{}:this.bot.think(u,STEP));
      const ox=u.x,oz=u.z;
      this.act(u,a,STEP);
      u.vx=(u.vx||0)*.65+clamp((u.x-ox)/STEP,-10,10)*.35;
      u.vz=(u.vz||0)*.65+clamp((u.z-oz)/STEP,-10,10)*.35;
      if(!this.free&&!u.dead&&(dist(u,this.zone)>this.zone.r||!this.zone.r)){
        // Keep early crossings forgiving. Once the last zone vanishes,
        // every health tier loses at least 14% of its maximum per second.
        const burn=this.zone.r?3+2.2*this.zone.phase:Math.max(52,u.maxHp*.14);
        this.hurt(null,u,burn*STEP);
      }
    }
    this.fly(STEP);finishArts(this);resolveVolleys(this);
    if(this.free){explore(this,STEP);wilderness(this,STEP)}
    this.recoverPlayer(STEP);
    for(let i=0;i<this.units.length;i++){
      const a=this.units[i];if(a.dead||a.hook||a.flow||a.dash&&a.shadowStep)continue;
      for(let j=0;j<i;j++){
        const b=this.units[j];if(b.dead||b.hook||b.flow||b.dash&&b.shadowStep||Math.abs(a.y-b.y)>1.6)continue;
        const d=dist(a,b);
        if(d<1.13){
          const k=(1.13-d)*.5/(d||1),x=d?(a.x-b.x)*k:.55,z=(a.z-b.z)*k;
          a.x+=x;a.z+=z;b.x-=x;b.z-=z;
        }
      }
    }
    if(!this.over&&(this.me.dead||(!this.free&&this.alive===1)))this.over={win:!this.me.dead,rank:this.rank||1};
  }
}
