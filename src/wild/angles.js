/** Tactical space for a single opponent. Look again at human intervals;
 * a dash is scored once, immediately before the input, never mid-flight. */
import {lineClear,isWalkable} from '../sim/nav.js';
import {segDist,walkSdf} from '../sim/map.js';
import {weapon,dodgeTime} from './footwork.js';

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const clamp=x=>Math.min(1,Math.max(-1,x));
// Local forward / right components. In particular include a true side
// step: even a small forward bias can run past a target at arm's length.
const angles=Array.from({length:24},(_,i)=>{
  const a=i*Math.PI/12;
  return {forward:Math.cos(a),side:Math.sin(a)};
});
const deckAt=(s,u)=>u.y>3&&s.peaks.find(a=>Math.abs(u.y-a.y)<.2&&dist(u,a)<a.r);
function lane(u,deck,x,z){
  if(Math.max(Math.abs(x),Math.abs(z))>67.6)return false;
  if(deck)return Math.hypot(x-deck.x,z-deck.z)<deck.r-.25;
  return lineClear(u.x,u.z,x,z)&&walkSdf(x,z)<-.52;
}

// A ground objective inside a one-way platform's footprint isn't reachable
// by walking straight to its XZ. Leave the deck, drop, then turn back.
export function descend(s,u,p,k){
  if(!p || !(u.y-p.y>2.3) || u.air)return false;
  const deck=s.peaks.find(a=>Math.abs(u.y-a.y)<.1 && dist(u,a)<a.r);
  if(!deck || dist(p,deck)>deck.r+.75)return false;
  const yaw=dist(p,deck)>.25?Math.atan2(p.x-deck.x,p.z-deck.z):u.yaw;
  k.dx=Math.sin(yaw);k.dz=Math.cos(yaw);k.yaw=yaw;
  return true;
}

export function survey(s,b,c,u,t){
  if(t<c.scan)return;
  c.scan=t+(b.assist?.104:.23);
  c.others.length=0;
  c.separateX=c.separateZ=0;
  c.shoulder=0;
  let safe=c.side,weight=0,pressure=0;
  const v=c.v,dx=v.x-u.x,dz=v.z-u.z,len=Math.max(.1,Math.hypot(dx,dz));
  const rx=dz/len,rz=-dx/len;
  if(!s.free){
    for(const w of s.units){
      if(w===v||w===u||w.dead||Math.abs(w.y-u.y)>3)continue;
      const d=dist(w,u);
      if(d>7||!s.clear(u,w))continue;
      c.others.push(w);
      // Leave room for the other weapon's next visible step. Two rivals
      // closing on the same flank should split before their bodies touch.
      const px=w.x-u.x+clamp((w.vx||0)*.16);
      const pz=w.z-u.z+clamp((w.vz||0)*.16);
      const across=px*rx+pz*rz,along=px*dx/len+pz*dz/len;
      const factor=(w.windup?1.7:1)*(7-d)/7;
      const near=Math.hypot(px,pz);
      if(near<3.12){
        const repulsion=(3.12-near)*.52/Math.max(.05,near);
        c.separateX-=px*repulsion;
        c.separateZ-=pz*repulsion;
      }
      pressure+=factor;
      weight-=factor*clamp(across*.64);
      // Two blades sharing an approach should arrive on different
      // shoulders. Check the route to the victim, not just body overlap.
      if(along>.45&&along<len-.64&&Math.abs(across)<1.58){
        const occupied=(1.58-Math.abs(across))/1.58;
        const leave=Math.abs(across)>.13?-Math.sign(across):u.id<w.id?-1:1;
        c.shoulder+=leave*occupied;
        weight+=leave*occupied;
      }
    }
    if(s.zone.r-dist(s.zone,u)<5)
      weight+=clamp(((s.zone.x-u.x)*rx+(s.zone.z-u.z)*rz)*.7);
  }
  c.pressure=pressure;
  if(Math.abs(weight)>.22)safe=Math.sign(weight);
  const scale=Math.max(1,Math.hypot(c.separateX,c.separateZ)/.81);
  c.separateX/=scale;c.separateZ/=scale;
  // Avoid stepping over a cliff edge or into the same wall repeatedly.
  const step=2.1;
  const deck=deckAt(s,u);
  const open=dir=>deck?Math.hypot(u.x+rx*step*dir-deck.x,u.z+rz*step*dir-deck.z)<deck.r-.23:
    isWalkable(u.x+rx*step*dir,u.z+rz*step*dir);
  if(!open(safe)&&open(-safe))safe=-safe;
  if(c.side!==safe && t>=c.holdSide){
    c.side=safe;c.holdSide=t+.36;
  }
  if(!s.free && t>=b.regroup && pressure>.32 && len<5.6 &&
      s.zone.r>4 && !u.air && !u.followTime && (b.assist || b.skill>.4)){
    // Don't flee a line of opponents within the same cleave. Look for
    // blades on opposite sides, or a second active attacker while hurt.
    for(const w of c.others){
      const d=dist(u,w);
      if(d>5.3)continue;
      const dot=((w.x-u.x)*dx+(w.z-u.z)*dz)/Math.max(.1,d*len);
      if(dot<-.04 || (w.windup||w.casting) && (v.windup||u.hp<u.maxHp*.43)){
        regroup(s,b,c,u,t);
        break;
      }
    }
  }
}

// Choose one escape lane, then stick with it through the next half second,
// including target changes. Keep enemies on one side and in the same view.
function regroup(s,b,c,u,t){
  const aim=Math.atan2(c.v.x-u.x,c.v.z-u.z);
  const deck=deckAt(s,u);
  // Sprint only starts when recovery allows it. Choose the escape by
  // the distance actually achievable before the opponent's follow-up.
  const fast=u.stamina>30?9.8:6.1;
  const debt=Math.min(.45,Math.max(u.beat,u.casting));
  const span=fast*(.45-debt)+6.1*weapon(u.hero).pace*debt;
  let best=-Infinity,ox=0,oz=0;
  for(let j=0;j<16;j++){
    const a=j*Math.PI/8,dx=Math.sin(a),dz=Math.cos(a);
    const x=u.x+dx*span,z=u.z+dz*span;
    if(!lane(u,deck,x,z))continue;
    const margin=s.zone.r-Math.hypot(x-s.zone.x,z-s.zone.z);
    const r=Math.hypot(c.v.x-x,c.v.z-z);
    let score=Math.min(0,margin-1)*4-inside(s,c,x,z,t,0)
      +clamp(Math.sin(a-aim))*c.side*.42-Math.abs(r-5.25)*.3;
    for(let i=-1;i<c.others.length;i++){
      const w=i<0?c.v:c.others[i];
      const ex=w.x+clamp((w.vx||0)*.16),ez=w.z+clamp((w.vz||0)*.16);
      const range=Math.hypot(ex-x,ez-z);
      const clearance=segDist(w.x,w.z,u.x,u.z,x+w.x-ex,z+w.z-ez);
      const follow=weapon(w.hero).reach[w.chain?w.combo%4:0];
      score-=Math.max(0,1.58-clearance)*4+Math.max(0,follow+.84-range)*1.18;
      score-=sweep(w,u,x,z,.45);
      if(i>=0)score+=((ex-x)*(c.v.x-x)+(ez-z)*(c.v.z-z))/Math.max(.1,range*r);
    }
    if(score>best){best=score;ox=dx;oz=dz}
  }
  b.regroup=t+1.12;
  // A wide cast can cover every route. Compare it to staying in the
  // pocket rather than allowing a shared penalty to block all escapes.
  if(best< -5-inside(s,c,u.x,u.z,t,0))return;
  b.exitX=ox;b.exitZ=oz;b.exitUntil=t+.49;
  c.bait=c.backOff=0;
  c.holdSide=t+.86;
}

// A blade already being raised has a finite reach and a visible facing.
// Sample where we will be at contact instead of scoring only the landing.
function sweep(w,u,x,z,travel){
  if(!w.windup||!w.hero||w.dead)return 0;
  const f=Math.min(1,w.windup/travel);
  const dx=u.x+(x-u.x)*f-w.x,dz=u.z+(z-u.z)*f-w.z;
  const r=Math.hypot(dx,dz);
  const reach=weapon(w.hero).reach[(w.combo||1)-1];
  if(r>reach+Math.min(.8,w.stepIn||0))return 0;
  const yaw=w.slashYaw??w.yaw;
  return dx*Math.sin(yaw)+dz*Math.cos(yaw)>r*(w.combo>2?-.13:.24)?2.15:0;
}

// Reuse only visible telegraphs. A roll is safe during its invulnerable
// frames, but the next pulse (or a crossing arrow) can catch the landing.
function inside(s,c,x,z,t,protectedFor){
  let cost=0;
  const u=c.owner;
  const duration=protectedFor?dodgeTime:.45;
  for(const a of s.volleys){
    const eta=a.at-t;
    if(eta<protectedFor||eta>.8||a.u===u||a.u.dead||Math.abs(a.to.y-u.y)>3.2)continue;
    const f=Math.min(1,eta/duration);
    const px=u.x+(x-u.x)*f,pz=u.z+(z-u.z)*f;
    const gap=a.hero==='yueying'?segDist(px,pz,a.start.x,a.start.z,a.to.x,a.to.z):Math.hypot(px-a.to.x,pz-a.to.z);
    if(gap<a.radius+.12)cost+=3.6+Math.min(1,a.radius+.12-gap)*.7;
  }
  for(const a of s.pending){
    const eta=a.at-t;
    if(eta<protectedFor||a.u===u||a.u.dead||!a.fire&&Math.abs(u.y-a.to.y)>4.4)continue;
    const f=Math.min(1,eta/duration);
    const px=u.x+(x-u.x)*f,pz=u.z+(z-u.z)*f;
    const gap=a.fire||a.dash?segDist(px,pz,a.start.x,a.start.z,a.to.x,a.to.z):Math.hypot(px-a.to.x,pz-a.to.z);
    if(gap<(a.thrust?5.75:a.hop?4.65:a.fire?2:a.dash?2.36:3.55))cost+=3.2;
  }
  for(const a of s.arrows){
    if(a.u===u)continue;
    const l=(x-a.x)*a.dx+(z-a.z)*a.dz+(u.y+1.06-a.y)*a.dy;
    if(l<52*protectedFor||l>a.range||l>30||Math.abs(u.y+1.06-a.y-l*a.dy)>1.16)continue;
    const f=Math.min(1,l/(52*duration));
    if(Math.hypot(u.x+(x-u.x)*f-a.x-l*a.dx,u.z+(z-u.z)*f-a.z-l*a.dz)<.86)cost+=2.1;
  }
  return cost;
}

export function roll(s,c,u,k,mode){
  const v=c.v,d=Math.max(.1,dist(u,v)),ax=(v.x-u.x)/d,az=(v.z-u.z)/d;
  // Backing away from a loaded bow only gives the shooter another
  // uncontested draw. Slip across its line within counter distance unless
  // a second blade or a height difference makes that landing unsafe.
  const pressure=mode==='kite'&&u.hero!=='zhuguang'&&u.hero!=='leisun'&&
    (v.aim||v.hero==='zhuguang'||v.hero==='leisun')&&!v.windup&&!c.exit&&
    Math.abs(v.y-u.y)<2&&!c.others.some(w=>w.windup&&dist(u,w)<4.8);
  const retreat=mode==='kite'&&!pressure,enter=mode==='enter';
  const reach=weapon(u.hero).reach[u.chain?u.combo%4:0];
  // Enter inside ordinary blade reach. A defensive slip instead wants
  // one step of air and a clean lane back into the earned counter.
  const ideal=retreat?(u.hero==='zhuguang'?9.1:7.1):v.boss?3.5:
    enter?reach-.68:pressure?reach-.18:reach+.73;
  const platform=deckAt(s,u);
  const leadX=1.6*clamp(c.vx*.12),leadZ=1.6*clamp(c.vz*.12);
  const vx=v.x+leadX,vz=v.z+leadZ;
  let best=-Infinity,ox=0,oz=0,side=c.side;
  for(const a of angles){
    const dx=ax*a.forward+az*a.side,dz=az*a.forward-ax*a.side;
    const x=u.x+4.1*dx,z=u.z+4.1*dz;
    if(!lane(u,platform,x,z))continue;
    const r=Math.max(.1,Math.hypot(x-vx,z-vz));
    const safe=s.zone.r-Math.hypot(x-s.zone.x,z-s.zone.z);
    const gap=Math.max(.1,Math.hypot(x-v.x,z-v.z));
    const view=Math.min((d-4.1*a.forward)/gap,((vx-x)*ax+(vz-z)*az)/r);
    // Keep the lock on the same side of the camera, even if the rival
    // brakes. Permit a worse angle only when the safer lanes are blocked.
    const clearance=segDist(v.x,v.z,u.x,u.z,x-leadX,z-leadZ);
    let score=.42*c.side*a.side-Math.abs(r-ideal)*.88+Math.min(0,safe-.6)*3;
    score-=Math.max(0,.39-view)*8+Math.max(0,1.45-clearance)*4.4;
    if(enter){
      score-=Math.max(0,r-reach)*1.6;
      if(v.guard)score-=1.54*((x-vx)*Math.sin(v.yaw)+(z-vz)*Math.cos(v.yaw))/r;
    }else if(!retreat)score-=Math.max(0,r-5.45)*1.68;
    if(c.exit)score+=3.4*(k.dx*dx+k.dz*dz);
    score-=inside(s,c,x,z,s.time,.26);
    for(const w of c.others){
      if(w.dead)continue;
      const ex=w.x+clamp((w.vx||0)*.17),ez=w.z+clamp((w.vz||0)*.17);
      const range=Math.hypot(x-ex,z-ez);
      const front=((ex-x)*(vx-x)+(ez-z)*(vz-z))/Math.max(.1,range*r);
      // Normal dodges cannot pass through another body. A clear landing
      // beyond a rival can still pin the two fighters together en route.
      const path=segDist(w.x,w.z,u.x,u.z,x+w.x-ex,z+w.z-ez);
      score-=Math.max(0,1.34-path)*6;
      score-=Math.max(0,4.3-range)*1.36+Math.max(0,.3-front)*1.7;
      if(w.windup>.26)score-=sweep(w,u,x,z,dodgeTime);
    }
    if(score>best&&!s.clear({x,y:platform?platform.y:s.floor(x,z),z},v))score-=1.65;
    if(score>best){
      best=score;ox=dx;oz=dz;
      side=Math.abs(a.side)>.1?Math.sign(a.side):c.side;
    }
  }
  if(best===-Infinity||enter&&best< -2.8)return false;
  k.dx=ox;k.dz=oz;k.sprint=k.aim=false;k.dash=true;
  c.side=side;c.holdSide=s.time+.46;
  c.turn=c.holdSide;
  return true;
}

// Spend a roll to cut an angle only when a closing step can actually
// reach the enemy. Always keep enough stamina for another defence.
export function cross(h,b,c,u,k,t,d){
  const v=c.v;
  if(!v.hero||c.exit||t<c.cross||u.dashCD||u.stamina<51||u.air||u.windup||
     v.windup||u.focusTime||v.stun||v.dash||u.attackCD>.28||c.bait>t||b.flank)return false;
  const guard=v.guard&&v.guardTime>.18&&d<4.2;
  const chase=d>4.75&&d<6.99&&(v.aim||v.beat||v.speed>4||u.hero==='yueying');
  const kite=b.archer&&d<4.1&&!u.chain&&(v.beat||v.speed>2.3||u.aim||u.artsCD<.2);
  if(!(guard||chase&&!b.archer||kite))return false;
  c.cross=t+1.22+(1-b.skill)*2.5;
  if(!b.assist&&h.rand()>.16+.57*b.skill)return false;
  if(!roll(h.sim,c,u,k,kite?'kite':'enter'))return false;
  c.backOff=c.bait=0;c.next=t+.205;
  return true;
}
