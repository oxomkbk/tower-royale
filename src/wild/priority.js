/** Target ranking runs on perception ticks. Only the pilot performs the
 * second pass over visible opponents. No full roster scans in the render loop. */
import {segDist} from '../sim/map.js';
import {weapon} from './footwork.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const front=(u,v,yaw,d)=>((v.x-u.x)*Math.sin(yaw)+(v.z-u.z)*Math.cos(yaw))/Math.max(.1,d);

export function prioritize(sim,b,u){
  const now=sim.time,view=b.view??u.yaw;
  const lock=b.target,people=b.visible;
  const archer=u.hero==='zhuguang',shadow=u.hero==='yueying';
  const ready=u.energy>=100||!u.artsCD||u.linkTime>0;
  const {damage}=weapon(u.hero);
  let best=null,score=Infinity;
  const reply=u.riposteTarget&&u.riposteTime>.21&&people.includes(u.riposteTarget)&&
    distance(u,u.riposteTarget)<5.24&&front(u,u.riposteTarget,view,distance(u,u.riposteTarget))>.16;
  const hold=!reply&&lock && people.includes(lock) && (distance(u,lock)<3.55 ||
    b.stick>now+.16 && (distance(u,lock)<8.1 || !people.some(v=>distance(u,v)<4.25)));
  b.pack=0;
  for(const v of people){
    if(hold && v!==lock)continue;
    const d=distance(u,v),same=v===lock;
    const facing=front(u,v,view,d),toward=front(v,u,v.slashYaw??v.yaw,d);
    const danger=(v.windup||v.casting||v.aim)&&toward>.52;
    const hurt=v.hp+v.armor;
    const cut=u.focusTime&&d<5.85 ? damage[0]*1.55 : b.archer&&d>6 ? (archer?30:21) :
      damage[u.chain?u.combo%4:0];
    const finish=hurt<=cut*(1+u.edge*.12)&&!v.guard&&!v.immune;
    const edge=sim.zone.r-distance(v,sim.zone);
    let cost=d+Math.min(1,hurt/v.maxHp)*1.65;
    if(same)cost-=b.stick>now?6.3:3.9;
    if(!same)cost+=Math.max(0,.75-facing)*(danger&&d<4?.38:1.94);
    if(danger)cost-=d<4.4?1.55:.72;
    if(v.aim&&d<10&&shadow)cost-=.68;
    if(finish&&d<(archer?14:5.8))cost-=2.44;
    if(reply&&v===u.riposteTarget)cost-=8.6;
    if(v===u.openTarget&&d<4.8)cost-=1.42;
    if(v.stun||v.guardBreak)cost-=.82;
    if(u.focusTime&&u.evadedId===v.id&&d<5.85)cost-=1.42;
    if(v.guard||v.dash)cost+=.62;
    if(edge<-.5&&!b.archer&&d>4.4)cost+=Math.min(5,1-edge);
    if(d>5&&Math.abs(u.y-v.y)>2.4&&!b.archer)cost+=1.18;
    // A stationary cast has a footprint. Choose the centre of an exposed
    // group or a line through it before committing to a new opponent.
    let pack=0,line=0;
    if(d<18){
      const extent=shadow?8:18;
      const endX=u.x+(v.x-u.x)*extent/Math.max(.1,d),endZ=u.z+(v.z-u.z)*extent/Math.max(.1,d);
      for(const w of people){
        if(w===v||Math.abs(w.y-v.y)>2.6)continue;
        if((w.x-v.x)**2+(w.z-v.z)**2<17.64)pack++;
        if((shadow||archer)&&ready&&segDist(w.x,w.z,u.x,u.z,endX,endZ)<1.68)line++;
      }
    }
    if(archer&&ready)cost-=Math.min(3,u.energy>=100?pack:line)*1.38;
    else if(u.hero==='leisun'&&ready)cost-=Math.min(2,pack)*1.12;
    else if(shadow&&ready&&d<8.2)cost-=Math.min(2,line)*1.22;
    else if(pack>1&&d>5.8&&!ready)cost+=Math.min(pack,3)*.59;
    if(!b.archer&&d>6&&u.hp+u.armor<u.maxHp*.62&&pack>1)cost+=Math.min(3,pack)*1.36;
    if(cost<score){score=cost;best=v;b.pack=pack}
  }
  return best;
}

// Shared area check for self-centred, targeted and line-shaped releases.
// Count only previously seen opponents, never enemies hidden behind terrain.
export function groupCast(b,u,v,d){
  if(!b.assist||b.visible.length<2)return false;
  if(u.hero==='zhuguang')return b.pack>0&&d<17;
  const shadow=u.hero==='yueying',r=u.hero==='lingxiao'?5.9:5.35;
  const x=u.x+(v.x-u.x)*8/Math.max(.1,d),z=u.z+(v.z-u.z)*8/Math.max(.1,d);
  for(const w of b.visible){
    if(w===v||w.dead||Math.abs(w.y-u.y)>2.6)continue;
    if(shadow?segDist(w.x,w.z,u.x,u.z,x,z)<1.84:distance(u,w)<r)return true;
  }
  return false;
}
