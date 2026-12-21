/** Shared close-combat decisions. All perception comes from rival poses or
 * attacks already in the world. No access to incoming keys or damage rolls. */
import { segDist } from '../sim/map.js';
import { isWalkable, lineClear } from '../sim/nav.js';
import { arts } from './arts.js';

const gap = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const limit = (v,s=1) => Math.min(s,Math.max(-s,v));
const angle = v => Math.atan2(Math.sin(v),Math.cos(v));
const line = (u,a,b,r) => segDist(u.x,u.z,a.x,a.z,b.x,b.z) < r;

function open(h,b,v,t) {
  const r=h.rand;
  return b.duel = {
    v, ready:t+(b.assist ? .07 : .43-.29*b.skill+r()*.17),
    next:0, backOff:0, shot:0, punish:0, guard:0, turn:0, read:0,
    last:-2, pattern:0, defend:0, held:false,
    reserve:t+(b.assist ? 0 : 1.8+(1-b.skill)*(2.8+1.2*r())),
    attack:null, reply:0, lead:0, vx:0, vz:0, side:b.side,
    press:0, finish:false, follow:false, retreat:false, bait:0, cover:0
  };
}

// Return the first visible tell. A held attack should get exactly one
// reaction roll regardless of the duration of its animation.
function danger(s,c,u,v,d,t) {
  let who=null, eta=Infinity, power=false;
  if (v.cast && v.windup) {
    const a=v.cast;
    const path=a.kind==='wolf'||a.kind==='breath';
    if (path ? segDist(u.x,u.z,a.fromX,a.fromZ,a.x,a.z)<a.r+.35 : gap(u,a)<a.r+.35) {
      who=a; eta=v.windup; power=true;
    }
  } else if (v.windup && d<5.15 && Math.abs(v.y-u.y)<2.3) {
    const bearing=Math.atan2(u.x-v.x,u.z-v.z);
    if (Math.cos(bearing-(v.slashYaw??v.yaw))>-.25) {
      who=v; eta=v.windup; power=v.combo>=3;
    }
  }
  for (const a of s.pending) {
    if (a.u!==v || a.at-t>eta) continue;
    if (a.fire || a.dash ? line(u,a.start,a.to,a.fire?2:2.3) : gap(u,a.to)<(a.thrust?5.75:3.55)) {
      who=a; eta=a.at-t; power=true;
    }
  }
  for (const a of s.volleys) {
    if (a.u!==v || a.at-t>eta) continue;
    if (a.hero==='yueying' ? line(u,a.start,a.to,a.radius+.25) : gap(u,a.to)<a.radius+.45) {
      who=a; eta=a.at-t; power=true;
    }
  }
  for (const a of s.arrows) {
    if (a.u!==v) continue;
    const x=u.x-a.x,z=u.z-a.z,l=x*a.dx+z*a.dz;
    if (l>0 && l<a.range && l/52<eta && Math.abs(x*a.dz-z*a.dx)<1.05) {
      who=a; eta=l/52; power=false;
    }
  }
  c.eta=eta; c.power=power;
  return who;
}

// Choose a short sidestep clear of geometry. Preserve an escape lane back
// into the ring; a reflex into a wall should not be the preferred defence.
function roll(s,c,u,k,retreat) {
  const face=k.yaw;
  const turn=retreat ? 2.48 : 1.36;
  let best=-Infinity;
  for (const side of [c.side,-c.side,0]) {
    const a=face+(side?turn*side:Math.PI);
    const x=Math.sin(a),z=Math.cos(a);
    const ex=u.x+4.1*x,ez=u.z+4.1*z;
    const safe=s.zone.r-Math.hypot(ex-s.zone.x,ez-s.zone.z);
    const score=(safe<0?-6:0)+(lineClear(u.x,u.z,ex,ez)?3:0)+(side?1:0);
    if (score>best) {
      best=score; k.dx=x; k.dz=z;
      if (side) c.side=side;
    }
  }
  k.dash=true;
}

function defend(h,b,c,u,k,t,d) {
  const s=h.sim,v=c.v,r=h.rand,skill=b.skill;
  const a=danger(s,c,u,v,d,t);
  if (a!==c.attack) {
    c.attack=a; c.reply=0;
    if (a && t>=c.defend) {
      // Familiar combinations get easier to read, interrupted attacks
      // reset the cadence. Fast opening cuts can beat a late guard.
      if (a===v) {
        c.pattern=t-c.last<.74 ? Math.min(3,c.pattern+1) : 0;
        c.last=t;
      }
      const react=b.assist ? .09+r()*.026 : .195-.101*skill+r()*.055;
      c.read=t+Math.max(.083,react-.014*c.pattern);
      const chance=b.assist ? .976 : .047+skill*.55+.033*c.pattern+(c.power?.045:0);
      if (r()<chance) c.reply=r()<(u.hero==='yueying'?.53:.31)?2:1;
    }
  }
  if (a && c.reply && t>=c.read && c.eta<.125 && u.immune<c.eta && !u.air) {
    const dodge=!u.dashCD && u.stamina>=22;
    const block=!u.windup && !u.guardBreak && !u.casting && u.stamina>4;
    const preferRoll=c.reply===2 || u.parryCD>0 && c.power || !block;
    if (dodge && preferRoll) {
      roll(s,c,u,k,b.archer || u.hp<u.maxHp*.3);
      c.guard=0; c.defend=t+.27+1.48*(1-skill); c.punish=t+.85;
      c.backOff=0; c.next=t+.22;
      return true;
    }
    if (block) {
      c.guard=t+Math.max(.04,c.eta)+.055+r()*.075;
      c.punish=c.guard+.57;
      c.next=c.guard; c.backOff=0;
      c.defend=t+.21+1.48*(1-skill);
      c.reply=0;
    }
  }
  if (t<c.guard && !u.windup && !u.guardBreak) {
    k.guard=true;
    // The wolf can already be behind the defender when its bite lands.
    if (v.cast?.kind==='wolf') k.yaw=Math.atan2(v.cast.fromX-u.x,v.cast.fromZ-u.z);
    return true;
  }
  return false;
}

function feet(h,b,c,u,k,t,d,ranged) {
  const v=c.v, s=h.sim;
  const x=(v.x-u.x)/Math.max(d,.01), z=(v.z-u.z)/Math.max(d,.01);
  if (t>=c.turn) {
    c.turn=t+.43+h.rand()*.69;
    if (h.rand()<.43) c.side*=-1;
    c.press=.16+h.rand()*.55;
    const roomX=u.x+z*c.side*2.1, roomZ=u.z-x*c.side*2.1;
    if (!isWalkable(roomX,roomZ)) c.side*=-1;
  }
  if (u.stamina<16) c.retreat=true;
  if (u.stamina>43 || v.stun || u.focusTime) c.retreat=false;
  const flank=b.flank && d>3.2 && !v.stun && !u.focusTime;
  const space=flank || c.retreat || c.backOff>t || c.bait>t;
  const ideal=v.boss?3.38:u.hero==='lingxiao'?2.8:2.22;
  const reach=space?4.58:ranged && b.archer?10.4:ideal;
  const push=limit((d-reach)*.85);
  const side=flank ? b.side*.87 : c.side*(Math.abs(push)>.9?.15:u.windup?.14:v.guard?.84:c.press);
  const n=Math.max(1,Math.hypot(push,side));
  k.dx=(x*push+z*side)/n; k.dz=(z*push-x*side)/n;
  k.sprint=push>.83 && d>6 && u.stamina>43;
  if (u.y>3 && !u.air && Math.abs(v.y-u.y)<2) {
    const deck=s.peaks.find(p=>gap(p,u)<p.r && Math.abs(p.y-u.y)<.2);
    if (deck && gap(u,deck)>deck.r*.64) {
      k.dx=(deck.x-u.x)/deck.r; k.dz=(deck.z-u.z)/deck.r;
    }
  }
}

function arrow(h,b,c,u,k,t,x,z,d) {
  // Sample target movement at human intervals; retain an aim round rather
  // than rapidly zooming the shoulder camera for individual arrows.
  k.aim=true;
  if (t<c.shot || u.attackCD || t<c.next || !h.sim.clear(u,c.v)) return;
  const v=c.v, r=h.rand;
  const flight=d/52*(.43+b.skill*.57);
  const dx=x+flight*c.vx,dz=z+flight*c.vz;
  const miss=(.11-.096*b.skill)*(r()+r()-1);
  k.yaw=Math.atan2(dx,dz)+miss;
  const height=v.boss?1.85:v.hitHeight??1.06;
  k.pitch=Math.atan2(v.y+height-u.y-1.24,Math.hypot(dx,dz))+(r()-.5)*(.068-.051*b.skill);
  k.attack=true;
  c.shot=t+(b.archer?1.02:1.33)-.42*b.skill+r()*(b.assist?.125:.52);
}

function techniques(h,b,c,u,k,t,d,high) {
  const v=c.v;
  if (u.air || u.attackCD || t<c.next || (v.immune && v.immune>.18)) return false;
  const moon=u.hero==='yueying', lance=u.hero==='lingxiao', flame=u.hero==='zhuguang';
  const inRange=flame?d<17:moon?!high && d<8.4:!high && d<(lance?6.3:5.7);
  const opening=v.stun || v.guardBreak || v.cast || u.focusTime || v.guardTime>.33;
  // Light up a finisher in an opening rather than dropping the whole kit
  // at the start of every encounter. Keep an active sword chain moving.
  const chain=u.chain && u.combo>=(b.assist?1:2) && u.combo<4 && d<4.1;
  if (u.energy>=100 && t>=c.reserve && inRange && (!chain || u.hp<u.maxHp*.3) &&
      (opening || t>c.ready+(b.assist?.44:.93)) && h.sim.clear(u,v)) {
    k.ult=true; c.next=t+.54;
    c.reserve=t+1.35+(1-b.skill)*6.4;
    c.backOff=c.next+(1-b.skill)*1.07;
    return true;
  }
  const canX=lance?!high && d<4.8:moon?!high && d>3.7 && d<7.9:
    flame?d>4 && d<18:d<15;
  if (arts[u.hero] && !u.artsCD && canX && !chain &&
      (opening || t>c.ready+.92-.68*b.skill) && h.sim.clear(u,v)) {
    k.arts=true; c.next=t+.44;
    c.backOff=c.next+(1-b.skill)*(.55+h.rand()*.82);
    return true;
  }
  return false;
}

export function engage(h,b,u,k,t) {
  const v=k.target;
  const c=b.duel?.v===v ? b.duel : open(h,b,v,t);
  const x=v.x-u.x,z=v.z-u.z,d=Math.hypot(x,z);
  const high=Math.abs(v.y-u.y)>2;
  const bearing=Math.atan2(x,z);
  const turn=angle(bearing-u.yaw);
  k.yaw=u.yaw+limit(turn,.12+.119*b.skill);
  k.locked=true;
  if (t<c.ready) {
    // Let the new pilot find the current stride, guard or nocked arrow.
    if (b.assist) {
      k.guard=u.guard; k.aim=u.aim; k.sprint=u.sprinting;
      const n=Math.max(6.1,u.speed);
      k.dx=u.runX/n; k.dz=u.runZ/n;
    }
    return;
  }
  if (t>=c.lead) {
    c.vx=limit(v.vx||0,10); c.vz=limit(v.vz||0,10);
    c.lead=t+.21-.13*b.skill;
  }

  // A held stance has a different answer than a fresh parry. Linger for
  // the opening or step out of the attack instead of feeding another cut.
  if (v.guard && !c.held && d<4.2 && !u.windup && h.rand()<.31+.53*b.skill)
    c.bait=t+.23+h.rand()*.14;
  c.held=!!v.guard;
  const punish=t<c.punish || u.focusTime || v.stun || v.guardBreak;
  if (punish) c.backOff=c.bait=0;

  const ranged=high || (!b.canClose && d>4.6) ||
    (b.archer ? d>(u.aim?4.9:6.25) : d>(u.aim?10.4:13.8));
  feet(h,b,c,u,k,t,d,ranged);
  if (defend(h,b,c,u,k,t,d) || u.windup || u.casting) return;
  if (Math.abs(turn)>.53) return;
  if (u.followTime && !c.follow && u.stamina>=16) {
    c.follow=true;
    c.finish=h.rand()<(b.assist?.97:.21+.56*b.skill);
    c.link=t+.075+h.rand()*.14;
  }
  if (!u.followTime) c.follow=false;
  if (c.follow && c.finish) {
    if (t>=c.link && u.stamina>=16) k.jump=true;
    return;
  }
  if (u.air && !high && d<3.9 && u.y-h.sim.floor(u.x,u.z)>2.65) {
    k.attack=true; return;
  }
  if ((t<c.bait || t<c.backOff) && !punish) {
    // A rival taking a breather can cover the disengage. Sustained
    // pressure eventually turns this guard into a normal stamina block.
    if (t<c.cover && !u.guardBreak && u.stamina>26) { k.guard=true; return; }
    k.aim=ranged && u.aim;
    return;
  }

  if (u.focusTime && !high && d<5.88 && !u.attackCD && !u.air) {
    k.attack=true; c.next=t+.4;
    return;
  }
  if (techniques(h,b,c,u,k,t,d,high)) return;
  if (d>6.5 && d<19 && !u.hookCD && !u.air && !b.archer && !b.flank && !u.attackCD && b.canClose &&
      t>=c.next && (b.assist || t>c.ready+.43 && d<13) && h.sim.clear(u,v)) {
    k.hook=true; c.next=t+.24;
    return;
  }
  if (ranged) {
    arrow(h,b,c,u,k,t,x,z,d); return;
  }
  const reach=v.boss?4.74:u.combo===3?4.19:u.hero==='lingxiao'?3.76:3.43;
  if (d>reach || u.air || u.attackCD || t<c.next || v.immune>.15) return;
  k.attack=true;
  const r=h.rand, hit=u.chain?u.combo%4+1:1;
  const wait=[0,.36,.4,.5,.7][hit];
  c.next=t+wait+(.29-.27*b.skill)*r();
  if (hit===4 || (!punish && hit<=2 && r()<.41-.37*b.skill)) {
    c.backOff=c.next+.19+(1-b.skill)*(.73+r()*1.09);
    if (hit<4 && !b.assist && r()<(u.hero==='lingxiao'?.65:.36)) c.cover=Math.min(c.backOff,c.next+.46);
    c.side*=-1;
  }
}
