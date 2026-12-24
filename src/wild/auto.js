/** The pilot swaps only its command producer. No second simulation, teleport,
 * health bonus, input replays or writes to the character/camera transform. */
import {findPath,lineClear} from '../sim/nav.js';
import {goal} from './trials.js';
import {nearestPrey} from './hunt.js';
import {descend} from './angles.js';
import {canReply,canPursue} from './exchange.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

const taps=['dash','jump','ult','hook','use','heal','arts','attack'];
export function bufferTaps(s,queue,pending){
  for(const k of taps)if(queue.has(k))pending[k]=s.time+.27;
}

export function takeTap(s,pending,k){
  const u=s.me;
  if(pending[k]>=s.time&&!u.hook&&!u.dash&&!u.stun&&!u.diving&&!u.flow&&
     (k!=='arts'||u.artsCD<=1/60||u.linkTime>0&&!u.air&&u.stamina>=12)&&
     (k==='dash'?u.dashCD<=1/60&&u.stamina>=22:u.windup<=0&&u.casting<=1/60)&&
     (k!=='attack'||u.attackCD<=1/60||canReply(s,u,u.yaw)||
       u.attackCD<=.13&&canPursue(s,u,u.openTarget,u.yaw))){
    delete pending[k];return true;
  }
  return false;
}

export class AutoPilot {
  constructor(sim,lock,prior){
    const m=sim.me;
    this.s=sim;this.enemy=m.followTarget||m.cutTarget||lock;
    this.preferred=this.enemy;
    this.prior=prior;
    this.settle=sim.time+.095;
    this.route=[];this.refresh=0;this.check=0;this.sparAt=0;
    this.rest=false;this.command={};
  }
  release(){this.s.bot.release()}
  /** Keep the free-exploration objective selected by the player. A nearby
   * attacker takes precedence. After completing a route move to the next. */
  objective(){
    const s=this.s,m=s.me;
    if(s.alive>1)return s.units.find(v=>v!==m&&!v.dead);
    if(s.boss&&!s.boss.dead)return s.boss;
    if(s.winds.active)return s.winds.gates[s.winds.index];
    let threat=null,score=Infinity;
    for(const v of s.beasts){
      if(v.dead)continue;
      const d=dist(v,m),locked=v===this.enemy;
      const cost=d-(locked?2.6:0)-(v.cast?1.6:0);
      if((v.cast||v.mode==='chase'||locked&&d<12)&&cost<score){threat=v;score=cost}
    }
    return threat||goal(s);
  }
  walk(m,to,key){
    const s=this.s,d=dist(m,to);
    if(descend(s,m,to,key))return;
    const high=to.y>m.y+2.2&&!m.air;
    const deck=high&&s.peaks.find(p=>dist(to,p)<p.r&&Math.abs(to.y-p.y)<1.5);
    if(deck&&d<22){
      const yaw=face(m,deck);
      if(dist(m,deck)<=deck.r*.7+.15){
        // A hook cannot latch onto a deck directly overhead.
        key.yaw=yaw+Math.PI;
        key.dx=Math.sin(key.yaw);key.dz=Math.cos(key.yaw);
        return;
      }
      const aim=s.hookPoint(m,yaw);
      if(aim?.peak&&dist(aim,deck)<.1){
        key.yaw=yaw;key.hook=!m.hookCD;
        if(!key.hook && dist(m,deck)>deck.r+1.4){
          key.dx=Math.sin(yaw);key.dz=Math.cos(yaw);
        }
        return;
      }
    }
    if(this.destination!==to||s.time>=this.refresh||!this.route.length){
      this.route=findPath(m.x,m.z,to.x,to.z);
      this.refresh=s.time+(to.beast||to.hero?.4:1.2);this.destination=to;
    }
    while(this.route.length>1&&dist(this.route[0],m)<.84)this.route.shift();
    let p=this.route[0]||to;
    if(this.route.length>1&&s.time>=this.check){
      this.check=s.time+.18;
      const q=this.route[1];
      if(lineClear(m.x,m.z,q.x,q.z)){this.route.shift();p=q}
    }
    key.yaw=face(m,p);
    const rate=Math.min(1,d/1.25);
    key.dx=rate*Math.sin(key.yaw);key.dz=rate*Math.cos(key.yaw);
    if(m.stamina<25)this.rest=true;
    if(m.stamina>65)this.rest=false;
    key.sprint=!this.rest&&d>3&&!m.air;
    key.glide=m.air&&m.vy<0&&d>6;
    if(!deck&&!m.hookCD&&!m.air&&dist(p,m)>13&&Math.abs(m.y-s.floor(m.x,m.z))<.5){
      const aim=s.hookPoint(m,key.yaw);
      if(aim&&!aim.peak&&dist(aim,p)<dist(m,p)-7&&s.clear(m,aim))key.hook=true;
    }
  }
  // A tap buffered just before O keeps its original expiry, direction and
  // target. Never duplicate it, extend it, or swallow the current animation.
  pendingAction(){
    const s=this.s,m=s.me,p=this.prior;
    if(!p)return null;
    const v=this.enemy;
    for(const k of taps){
      if(!takeTap(s,p.pending,k))continue;
      const a={dx:p.dx,dz:p.dz,yaw:p.yaw,pitch:p.pitch,[k]:true,
        aim:k==='attack'&&p.aim,locked:!!v&&!v.dead,target:v&&!v.dead?v:null};
      if(a.target && k==='attack' && !a.aim)a.yaw=face(m,v);
      return a;
    }
    if(taps.some(k=>p.pending[k]>=s.time)){
      return {dx:p.dx,dz:p.dz,yaw:m.yaw,pitch:m.pitch,aim:m.aim,guard:m.guard,
        locked:true,glide:m.glide,sprint:m.sprinting,target:v&&!v.dead?v:null};
    }
    this.prior=null;
    return null;
  }
  next(view){
    const buffered=this.pendingAction();
    if(buffered)return buffered;
    const s=this.s,m=s.me;
    const a=this.decide(view);
    if(s.time<this.settle && !m.hook && !m.diving && !m.dash && !m.stun &&
       !a.attack&&!a.ult&&!a.arts&&!a.dash&&!a.hook&&!a.jump&&!a.heal&&(!a.guard||m.guard)){
      const n=Math.max(6.1,m.speed),blend=Math.min(1,Math.max(0,(this.settle-s.time)/.095));
      return {...a,dx:a.dx*(1-blend)+blend*m.runX/n,dz:a.dz*(1-blend)+blend*m.runZ/n,
        locked:true,yaw:m.yaw,pitch:m.pitch,guard:m.guard,aim:m.aim,sprint:m.sprinting,glide:m.glide||a.glide};
    }
    return a;
  }
  decide(view){
    const s=this.s,m=s.me,w=s.winds;
    if(!s.free){
      const key=s.bot.survive(this.preferred,view);
      this.preferred=null;
      return key;
    }
    const key=this.command;
    key.dx=key.dz=0;key.yaw=m.yaw;
    key.sprint=key.guide=key.use=key.jump=key.glide=key.heal=key.hook=key.spar=false;
    if(w.active){key.glide=true;return key}
    const to=this.objective();
    let foe=null;
    if(to&&(to.boss||to.beast||to.hero)){
      const d=dist(m,to);
      // Close on prey before drawing a bow so a retreating beast doesn't
      // permanently leash and regenerate beyond the edge of its camp.
      if(d<(to.beast?12.2:23)&&(!to.beast||dist(m,to.home)<12.6)&&s.clear(m,to))foe=to;
    }
    if(foe){
      this.enemy=foe;this.destination=null;this.sparAt=0;
      return s.bot.assist(foe);
    }
    if(this.enemy){this.enemy=null;s.bot.release()}
    if(m.hook||m.stun||m.dash||m.diving)return key;
    if(!to){
      if(!s.souls||nearestPrey(s)||!w.complete)key.guide=true;
      else if(!this.sparAt){
        this.sparAt=s.time+3;
        this.reposition=face(m,s.altar)+(dist(m,s.altar)>10?.31:1.26);
      }
      else if(s.time>=this.sparAt&&!m.air&&m.hp>=m.maxHp*.88){
        key.spar=true;this.sparAt=s.time+5;
      }
      // Recover on the way to a new viewing angle for the next spar.
      if(this.sparAt && !key.spar && !m.air){
        key.heal=m.hp<m.maxHp*.56 && m.flasks>0 && !m.healCD;
        const yaw=this.reposition??m.yaw;
        if(lineClear(m.x,m.z,m.x+Math.sin(yaw)*2,m.z+Math.cos(yaw)*2)){
          key.dx=Math.sin(yaw)*.45;key.dz=Math.cos(yaw)*.45;key.yaw=yaw;
        }
      }
      return key;
    }
    if(to===s.altar&&dist(m,to)<6.3&&!m.air){key.use=true;return key}
    if(to===w.launch&&dist(m,to)<1.45&&!m.air){
      key.jump=!m.windCD;key.glide=true;return key;
    }
    this.walk(m,to,key);
    if(!m.air&&!key.hook&&s.nearest(m)&&(!s.altar.ready||dist(m,s.altar)>7.6))key.use=true;
    key.heal=m.hp<m.maxHp*.46&&m.flasks>0&&!m.healCD;
    return key;
  }
}
