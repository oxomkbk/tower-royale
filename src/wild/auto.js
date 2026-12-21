/** The pilot swaps only its command producer. No second simulation, teleport,
 * health bonus, input replays or writes to the character/camera transform. */
import {findPath,lineClear} from '../sim/nav.js';
import {goal} from './trials.js';
import {nearestPrey} from './hunt.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const face=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);

export class AutoPilot {
  constructor(sim,lock){
    this.s=sim;this.enemy=lock;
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
      const d=dist(v,m);
      if((v.cast||v.mode==='chase'||v===this.enemy&&d<12)&&d<score){threat=v;score=d}
    }
    return threat||goal(s);
  }
  walk(m,to,key){
    const s=this.s,d=dist(m,to);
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
        key.yaw=yaw;key.hook=!m.hookCD;return;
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
  next(){
    const s=this.s,m=s.me,w=s.winds;
    if(!s.free)return s.bot.survive();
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
      else if(!this.sparAt)this.sparAt=s.time+3;
      else if(s.time>=this.sparAt&&!m.air&&m.hp>=m.maxHp*.88){
        key.spar=true;this.sparAt=s.time+5;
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
